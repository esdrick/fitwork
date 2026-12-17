'use client'

import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Flame, Activity, TrendingUp } from 'lucide-react'
import { SPRING_APPLE_UI, SPRING_PRESS } from '@/lib/motion'
import { useHaptic } from '@/hooks/useHaptic'
import { DEFAULT_WEIGHT_KG, getWorkoutCalories } from '@/lib/calories'

const SHORT_DAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const WEEK_MON_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

function toLocalDayKey(dateInput) {
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Computes real Apple Salud trend datasets from FitWork workout history:
 * 1. Trailing 7 days active energy (kcal/day) + 7-day average
 * 2. Current week cumulative active minutes vs 4-week rolling average cumulative pace
 * 3. Current month vs previous month daily average active energy (kcal/day)
 */
export function computeHealthTrends(workouts = [], userWeightKg = DEFAULT_WEIGHT_KG) {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const dailyKcal = new Map()
  const dailyMins = new Map()

  for (const w of Array.isArray(workouts) ? workouts : []) {
    if (!w?.date) continue
    const key = toLocalDayKey(w.date)
    if (!key) continue
    const kcal = Math.max(0, Math.round(getWorkoutCalories(w, userWeightKg) || 0))
    const mins = Math.max(0, Math.round(Number(w.duration_minutes) || 0))
    dailyKcal.set(key, (dailyKcal.get(key) || 0) + kcal)
    dailyMins.set(key, (dailyMins.get(key) || 0) + mins)
  }

  // 1. Trailing 7 days (ending today)
  const last7Days = []
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(todayStart)
    d.setDate(todayStart.getDate() - offset)
    const key = toLocalDayKey(d)
    last7Days.push({
      key,
      label: SHORT_DAY_LETTERS[d.getDay()],
      fullLabel: offset === 0 ? 'Hoy' : new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric' }).format(d),
      value: dailyKcal.get(key) || 0,
      isToday: offset === 0,
    })
  }
  const total7Kcal = last7Days.reduce((s, d) => s + d.value, 0)
  const avg7Kcal = Math.round(total7Kcal / 7)

  // 2. Cumulative minutes: current week (Mon..Sun) vs prior 4 weeks average
  const jsDay = todayStart.getDay() // 0=Sun..6=Sat
  const todayMonIdx = jsDay === 0 ? 6 : jsDay - 1 // 0=Mon..6=Sun
  const mondayThisWeek = new Date(todayStart)
  mondayThisWeek.setDate(todayStart.getDate() - todayMonIdx)

  const currentWeekCum = []
  let runningCur = 0
  for (let i = 0; i <= todayMonIdx; i++) {
    const d = new Date(mondayThisWeek)
    d.setDate(mondayThisWeek.getDate() + i)
    const key = toLocalDayKey(d)
    runningCur += dailyMins.get(key) || 0
    currentWeekCum.push(runningCur)
  }

  // Average cumulative curve across the previous 4 completed weeks
  const avgDaySums = [0, 0, 0, 0, 0, 0, 0]
  let weeksWithAnyData = 0
  for (let wk = 1; wk <= 4; wk++) {
    let weekTotal = 0
    const wkVals = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(mondayThisWeek)
      d.setDate(mondayThisWeek.getDate() - wk * 7 + i)
      const val = dailyMins.get(toLocalDayKey(d)) || 0
      wkVals.push(val)
      weekTotal += val
    }
    if (weekTotal > 0) weeksWithAnyData++
    for (let i = 0; i < 7; i++) avgDaySums[i] += wkVals[i]
  }
  const denomWeeks = Math.max(1, weeksWithAnyData)
  const avgWeekCum = []
  let runningAvg = 0
  for (let i = 0; i < 7; i++) {
    runningAvg += avgDaySums[i] / denomWeeks
    avgWeekCum.push(Math.round(runningAvg))
  }

  // 3. Long-term month-over-month (current month elapsed days vs previous month full days)
  const curYear = todayStart.getFullYear()
  const curMonth = todayStart.getMonth()
  const daysElapsedCurMonth = Math.max(1, todayStart.getDate())

  const prevMonthDate = new Date(curYear, curMonth - 1, 1)
  const prevYear = prevMonthDate.getFullYear()
  const prevMonth = prevMonthDate.getMonth()
  const daysInPrevMonth = new Date(curYear, curMonth, 0).getDate()

  let curMonthTotalKcal = 0
  let prevMonthTotalKcal = 0
  for (const [key, val] of dailyKcal.entries()) {
    const [yStr, mStr] = key.split('-')
    const y = Number(yStr)
    const m = Number(mStr) - 1
    if (y === curYear && m === curMonth) curMonthTotalKcal += val
    if (y === prevYear && m === prevMonth) prevMonthTotalKcal += val
  }

  const curMonthDailyAvg = Math.round(curMonthTotalKcal / daysElapsedCurMonth)
  const prevMonthDailyAvg = Math.round(prevMonthTotalKcal / Math.max(1, daysInPrevMonth))

  return {
    last7Days,
    avg7Kcal,
    cumulativeMinutes: {
      todayIdx: todayMonIdx,
      currentPoints: currentWeekCum,
      averagePoints: avgWeekCum,
      currentTotal: currentWeekCum[todayMonIdx] || 0,
      averageAtToday: avgWeekCum[todayMonIdx] || 0,
    },
    longTerm: {
      currentLabel: MONTH_NAMES_ES[curMonth],
      previousLabel: MONTH_NAMES_ES[prevMonth],
      currentValue: curMonthDailyAvg,
      previousValue: prevMonthDailyAvg,
    },
  }
}

/**
 * 1. Apple Salud 7-day bar chart with bold orange horizontal average reference line.
 */
export function HealthWeeklyAvgBarCard({
  category = 'Energía en actividad',
  days = [],
  average = 0,
  unit = 'kcal',
  avgLabelTop = 'Media de',
  avgLabelBottom = 'Kilocalorías',
  onClick,
}) {
  const { vibrateTap } = useHaptic()
  const [selectedIdx, setSelectedIdx] = useState(null)

  const maxVal = useMemo(() => {
    const peak = Math.max(average, ...days.map((d) => d.value || 0), 10)
    return peak * 1.12
  }, [days, average])

  const avgLineBottomPct = Math.max(4, Math.min(92, (average / maxVal) * 100))
  const activeDay = selectedIdx != null ? days[selectedIdx] : null

  const headline = average > 0
    ? `En los últimos siete días, has quemado una media de ${average.toLocaleString('es-ES')} kilocalorías al día.`
    : 'Completa tus sesiones para ver tu media diaria de energía en actividad.'

  return (
    <div className="health-trend-card">
      <button
        type="button"
        className="health-trend-header"
        onClick={() => { vibrateTap?.(); onClick?.() }}
        disabled={!onClick}
      >
        <span className="health-trend-cat">
          <Flame size={15} fill="var(--health-orange)" color="var(--health-orange)" />
          <span>{category}</span>
        </span>
        {onClick && <ChevronRight size={17} strokeWidth={2.2} className="health-trend-chevron" />}
      </button>

      <p className="health-trend-headline">{headline}</p>

      <div className="health-trend-divider" />

      <div className="health-weekly-bar-layout">
        <div className="health-weekly-bar-metric">
          <span className="health-weekly-bar-caption">
            {activeDay ? activeDay.fullLabel : (
              <>
                {avgLabelTop}<br />{avgLabelBottom}
              </>
            )}
          </span>
          <div className="health-weekly-bar-value-row">
            <span className="health-weekly-bar-number apple-tabular">
              {(activeDay ? activeDay.value : average).toLocaleString('es-ES')}
            </span>
            <span className="health-weekly-bar-unit">{unit}</span>
          </div>
        </div>

        <div className="health-weekly-bars-stage" aria-label="Gráfica de los últimos 7 días">
          {/* Bold orange horizontal average reference line */}
          {average > 0 && (
            <motion.div
              className="health-weekly-avg-line"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={SPRING_APPLE_UI}
              style={{ bottom: `calc(17px + (100% - 21px) * ${avgLineBottomPct / 100})` }}
              aria-hidden="true"
            />
          )}

          <div className="health-weekly-bars-grid">
            {days.map((d, idx) => {
              const pct = d.value > 0 ? Math.max(8, (d.value / maxVal) * 100) : 4
              const isSelected = selectedIdx === idx
              return (
                <motion.button
                  key={d.key || idx}
                  type="button"
                  className={`health-weekly-bar-col${isSelected ? ' is-selected' : ''}${d.isToday ? ' is-today' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    vibrateTap?.()
                    setSelectedIdx((cur) => (cur === idx ? null : idx))
                  }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_PRESS}
                  aria-label={`${d.fullLabel}: ${d.value} ${unit}`}
                >
                  <span className="health-weekly-bar-track">
                    <motion.span
                      className={`health-weekly-bar-fill${d.value === 0 ? ' is-empty' : ''}`}
                      initial={{ height: '0%' }}
                      animate={{ height: `${pct}%` }}
                      transition={{ ...SPRING_APPLE_UI, delay: idx * 0.03 }}
                    />
                  </span>
                  <span className="health-weekly-bar-day">{d.label}</span>
                </motion.button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * 2. Apple Salud Cumulative Comparison Card ("Esta semana" vs "Promedio").
 */
export function HealthCumulativeComparisonCard({
  category = 'Minutos de ejercicio',
  todayIdx = 0,
  currentPoints = [],
  averagePoints = [],
  currentTotal = 0,
  averageAtToday = 0,
  unit = 'min',
  onClick,
}) {
  const { vibrateTap } = useHaptic()

  const headline = currentTotal > averageAtToday
    ? 'Llevas más minutos de ejercicio que en una semana normal.'
    : currentTotal < averageAtToday && averageAtToday > 0
      ? 'Llevas menos minutos de ejercicio que en una semana normal.'
      : currentTotal > 0
        ? 'Vas al mismo ritmo que tu promedio semanal.'
        : 'Empieza tu primera sesión para comparar tu ritmo semanal.'

  // Build SVG coordinates
  const W = 320
  const H = 114
  const padX = 12
  const padTop = 12
  const padBottom = 14
  const plotW = W - padX * 2
  const plotH = H - padTop - padBottom

  const maxY = Math.max(
    10,
    ...averagePoints,
    ...currentPoints,
  ) * 1.15

  const toX = (idx) => padX + (idx / 6) * plotW
  const toY = (val) => padTop + plotH - (Math.max(0, val) / maxY) * plotH

  const avgPath = averagePoints
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(' ')

  const curPath = currentPoints
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
    .join(' ')

  const markerX = toX(todayIdx)
  const curDotY = toY(currentPoints[todayIdx] || 0)
  const avgDotY = toY(averagePoints[todayIdx] || 0)

  return (
    <div className="health-trend-card">
      <button
        type="button"
        className="health-trend-header"
        onClick={() => { vibrateTap?.(); onClick?.() }}
        disabled={!onClick}
      >
        <span className="health-trend-cat">
          <Activity size={15} strokeWidth={2.4} color="var(--health-orange)" />
          <span>{category}</span>
        </span>
        {onClick && <ChevronRight size={17} strokeWidth={2.2} className="health-trend-chevron" />}
      </button>

      <p className="health-trend-headline">{headline}</p>

      <div className="health-trend-divider" />

      {/* 2-column legend (Esta semana vs Promedio) */}
      <div className="health-cum-legend">
        <div className="health-cum-legend-col">
          <span className="health-cum-legend-label is-current">
            <span className="health-cum-dot is-current" aria-hidden="true" />
            Esta semana
          </span>
          <div className="health-cum-legend-val is-current apple-tabular">
            {currentTotal.toLocaleString('es-ES')}
            <span className="health-cum-legend-unit"> {unit}</span>
          </div>
        </div>

        <div className="health-cum-legend-col">
          <span className="health-cum-legend-label is-avg">
            <span className="health-cum-dot is-avg" aria-hidden="true" />
            Promedio
          </span>
          <div className="health-cum-legend-val is-avg apple-tabular">
            {averageAtToday.toLocaleString('es-ES')}
            <span className="health-cum-legend-unit"> {unit}</span>
          </div>
        </div>
      </div>

      {/* Cumulative curve SVG */}
      <div className="health-cum-svg-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="health-cum-svg" role="img" aria-label="Curva acumulada semanal">
          {/* Baseline dots */}
          {Array.from({ length: 19 }).map((_, idx) => {
            const x = padX + (idx / 18) * plotW
            return (
              <circle
                key={idx}
                cx={x}
                cy={H - 5}
                r={idx === 0 || idx === 18 ? 1.6 : 1.1}
                fill="var(--gray-500)"
                opacity="0.38"
              />
            )
          })}

          {/* Vertical marker line at current day */}
          <line
            x1={markerX}
            y1={padTop - 4}
            x2={markerX}
            y2={H - 8}
            stroke="var(--gray-500)"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />

          {/* Average projection line (full 7 days) */}
          {avgPath && (
            <path
              d={avgPath}
              fill="none"
              stroke="var(--gray-500)"
              strokeOpacity="0.34"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Current week cumulative line up to today */}
          {curPath && (
            <motion.path
              d={curPath}
              fill="none"
              stroke="var(--health-orange)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={SPRING_APPLE_UI}
            />
          )}

          {/* Average dot at today */}
          <circle
            cx={markerX}
            cy={avgDotY}
            r="4.2"
            fill="var(--gray-500)"
            stroke="var(--card-bg)"
            strokeWidth="2"
          />

          {/* Current week active dot at today */}
          <motion.circle
            cx={markerX}
            cy={curDotY}
            r="5"
            fill="var(--health-orange)"
            stroke="var(--card-bg)"
            strokeWidth="2.4"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ ...SPRING_APPLE_UI, delay: 0.14 }}
          />
        </svg>

        <div className="health-cum-axis">
          <span>{WEEK_MON_LETTERS[0]}</span>
          <span>Hoy ({WEEK_MON_LETTERS[todayIdx]})</span>
          <span>{WEEK_MON_LETTERS[6]}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * 3. Apple Salud Long-Term Horizontal Bar Comparison Card ("A largo plazo").
 */
export function HealthLongTermBarCard({
  category = 'Energía en actividad',
  currentLabel = 'Este mes',
  previousLabel = 'Mes pasado',
  currentValue = 0,
  previousValue = 0,
  unit = 'kcal/día',
  onClick,
}) {
  const { vibrateTap } = useHaptic()

  const headline = currentValue > previousValue
    ? `De media, este mes estás quemando más kilocalorías que en ${previousLabel.toLowerCase()}.`
    : currentValue < previousValue && previousValue > 0
      ? `De media, este mes llevas menos kilocalorías diarias que en ${previousLabel.toLowerCase()}.`
      : currentValue > 0
        ? `Mantienes la misma media diaria que en ${previousLabel.toLowerCase()}.`
        : 'A medida que entrenes este mes verás aquí tu comparativa mensual.'

  const peak = Math.max(currentValue, previousValue, 1)
  const curWidthPct = currentValue > 0 ? Math.max(30, Math.round((currentValue / peak) * 100)) : 26
  const prevWidthPct = previousValue > 0 ? Math.max(30, Math.round((previousValue / peak) * 100)) : 26

  return (
    <div className="health-trend-card">
      <button
        type="button"
        className="health-trend-header"
        onClick={() => { vibrateTap?.(); onClick?.() }}
        disabled={!onClick}
      >
        <span className="health-trend-cat">
          <TrendingUp size={15} strokeWidth={2.4} color="var(--health-orange)" />
          <span>{category}</span>
        </span>
        {onClick && <ChevronRight size={17} strokeWidth={2.2} className="health-trend-chevron" />}
      </button>

      <p className="health-trend-headline">{headline}</p>

      <div className="health-trend-divider" />

      <div className="health-longterm-rows">
        <div className="health-longterm-row">
          <div className="health-longterm-val-line">
            <span className="health-longterm-number apple-tabular">{currentValue.toLocaleString('es-ES')}</span>
            <span className="health-longterm-unit">{unit}</span>
          </div>
          <div className="health-longterm-bar-track">
            <motion.div
              className="health-longterm-bar is-current"
              initial={{ width: '0%' }}
              animate={{ width: `${curWidthPct}%` }}
              transition={SPRING_APPLE_UI}
            >
              <span>{currentLabel}</span>
            </motion.div>
          </div>
        </div>

        <div className="health-longterm-row">
          <div className="health-longterm-val-line">
            <span className="health-longterm-number apple-tabular">{previousValue.toLocaleString('es-ES')}</span>
            <span className="health-longterm-unit">{unit}</span>
          </div>
          <div className="health-longterm-bar-track">
            <motion.div
              className="health-longterm-bar is-previous"
              initial={{ width: '0%' }}
              animate={{ width: `${prevWidthPct}%` }}
              transition={{ ...SPRING_APPLE_UI, delay: 0.06 }}
            >
              <span>{previousLabel}</span>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}
