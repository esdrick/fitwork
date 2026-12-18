'use client'

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { wellnessLogService, MOOD_OPTIONS } from '@/services/wellness'
import { workoutService } from '@/services/workouts'
import {
  Moon, Sun, Loader2, CheckCircle2, ArrowLeft, Flame, Calendar, CalendarCheck,
  TrendingUp, TrendingDown, ChevronRight, ChevronLeft, Minus, Plus, X,
  Frown, Meh, Smile, Laugh, Sparkles
} from 'lucide-react'
import PullToRefresh from '@/components/PullToRefresh'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import HealthCategoryBar from '@/components/HealthCategoryBar'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import HealthSleepHeroRing from '@/components/HealthSleepHeroRing'
import WellnessDaySheet from '@/components/WellnessDaySheet'
import BottomSheet from '@/components/BottomSheet'
import { cacheSet, cacheGet } from '@/services/dataCache'

const SLEEP_GOAL_HOURS = 8
const HISTORY_DAYS = 30

// Un único acento azul en toda la pantalla: el ánimo nunca se codifica por
// color (nada de semáforo rojo/ámbar/verde), solo por icono + etiqueta.
const MOOD_META = {
  1: { label: 'Bajo' },
  2: { label: 'Bajo' },
  3: { label: 'Estable' },
  4: { label: 'Bien' },
  5: { label: 'A tope' },
}
const moodMeta = (m) => (m != null && m !== '' ? MOOD_META[Number(m)] || null : null)

// Iconos de trazo fino (sin emojis) para el selector de ánimo: una sola
// familia de "caras" de lucide, de más baja a más alta energía.
const MOOD_ICONS = { 1: Frown, 2: Frown, 3: Meh, 4: Smile, 5: Laugh }

function todayISO() {
  return new Date().toISOString().split('T')[0]
}

function lastNDays(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return d.toISOString().split('T')[0]
  })
}

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)

function mode(arr) {
  const counts = {}
  let best = null, bestCount = 0
  for (const v of arr) {
    counts[v] = (counts[v] || 0) + 1
    if (counts[v] > bestCount) { bestCount = counts[v]; best = v }
  }
  return best
}

function formatSleepDelta(delta) {
  if (delta === null) return null
  const abs = Math.abs(delta)
  const hours = Math.floor(abs)
  const mins = Math.round((abs - hours) * 60)
  const sign = delta >= 0 ? '+' : '-'
  const text = hours > 0 ? `${sign}${hours}h${mins ? ` ${mins}m` : ''}` : `${sign}${mins}m`
  return { text, positive: delta >= 0 }
}

// Agrupa los workouts (ya en rango) por fecha UTC, igual que daily_logs.date,
// para poder cruzarlos día a día sin desfases de huso horario.
function buildWorkoutsByDate(workouts) {
  const byDate = {}
  for (const w of (workouts || [])) {
    const key = new Date(w.date).toISOString().split('T')[0]
    if (!byDate[key]) {
      byDate[key] = { count: 0, durationMin: 0, exerciseCount: 0, title: null, rpes: [] }
    }
    const entry = byDate[key]
    entry.count += 1
    entry.durationMin += (w.duration_minutes || 0)
    entry.exerciseCount += (w.exercise_count ?? (w.exercises || []).length ?? 0)
    entry.title = entry.title || w.title || null
    for (const ex of (w.exercises || [])) {
      for (const s of (ex.sets || [])) {
        if (s.rpe) entry.rpes.push(s.rpe)
      }
    }
  }
  for (const key of Object.keys(byDate)) {
    const entry = byDate[key]
    entry.avgRpe = entry.rpes.length ? avg(entry.rpes) : null
    delete entry.rpes
  }
  return byDate
}

// Interrelación real sueño + ánimo + entreno: solo se asoma cuando hay
// muestra suficiente (umbrales abajo) Y el patrón resultante es real, nunca
// forzado — si la diferencia es insignificante, la métrica se omite en vez
// de inventar una lectura.
function buildInterrelationInsights(fullHistory, workoutsByDate) {
  const insights = []

  // 1) ¿Entrenas más los días que duermes 7h+?
  let goodN = 0, goodTrained = 0, lowN = 0, lowTrained = 0
  for (const day of fullHistory) {
    if (day.hours == null) continue
    const trained = !!workoutsByDate[day.date]
    if (day.hours >= 7) { goodN++; if (trained) goodTrained++ }
    else { lowN++; if (trained) lowTrained++ }
  }
  if (goodN >= 4 && lowN >= 2) {
    const pctGood = Math.round((goodTrained / goodN) * 100)
    const pctLow = Math.round((lowTrained / lowN) * 100)
    if (pctGood - pctLow >= 10) {
      insights.push(`Entrenaste el ${pctGood}% de los días que dormiste 7h o más, frente al ${pctLow}% con menos de 7h.`)
    }
  }

  // 2) RPE medio según el sueño de esa misma noche
  const goodRpe = [], lowRpe = []
  for (const day of fullHistory) {
    const w = workoutsByDate[day.date]
    if (!w || w.avgRpe == null || day.hours == null) continue
    if (day.hours >= 7) goodRpe.push(w.avgRpe)
    else lowRpe.push(w.avgRpe)
  }
  if (goodRpe.length >= 3 && lowRpe.length >= 3) {
    const a = avg(goodRpe), b = avg(lowRpe)
    if (a - b >= 0.3) {
      insights.push(`Tu RPE medio en sesiones tras dormir 7h+ es ${a.toFixed(1)}, frente a ${b.toFixed(1)} con menos sueño.`)
    }
  }

  // 3) Caída de ánimo tras 2 días seguidos por debajo de la meta
  const afterLowStreak = [], allMoods = []
  for (let i = 2; i < fullHistory.length; i++) {
    const d1 = fullHistory[i - 2], d2 = fullHistory[i - 1], d3 = fullHistory[i]
    const streak = d1.hours != null && d2.hours != null && d1.hours < SLEEP_GOAL_HOURS && d2.hours < SLEEP_GOAL_HOURS
    if (streak && d3.mood != null) afterLowStreak.push(d3.mood)
  }
  for (const d of fullHistory) if (d.mood != null) allMoods.push(d.mood)
  if (afterLowStreak.length >= 2 && allMoods.length >= 5) {
    const afterLow = avg(afterLowStreak)
    const overall = avg(allMoods)
    if (overall - afterLow >= 0.4) {
      insights.push(`Tu ánimo baja a ${afterLow.toFixed(1)}/5 tras 2 días seguidos por debajo de tu meta de sueño, frente a ${overall.toFixed(1)}/5 de media.`)
    }
  }

  return insights
}

function buildAnalysisText(tier, { fullHistory, avgSleep7 }) {
  if (tier === 0) {
    return 'Registra tu check-in un par de días más para empezar a ver aquí tu promedio de sueño y ánimo.'
  }
  if (tier === 1) {
    return avgSleep7 !== null
      ? `Llevas pocos días registrados: tu promedio de sueño por ahora es de ${avgSleep7.toFixed(1)}h. Sigue registrando para ver tu tendencia semanal.`
      : 'Sigue registrando tu check-in para ver tu tendencia semanal.'
  }
  const last5 = fullHistory.slice(-5)
  const goodSleepDays = last5.filter(d => d.hours && d.hours >= 7).length
  const sleepPart = goodSleepDays > 0
    ? `Dormiste 7h o más en ${goodSleepDays} de los últimos ${last5.length} días.`
    : avgSleep7 !== null
      ? `Tu promedio de sueño esta semana es de ${avgSleep7.toFixed(1)}h.`
      : ''
  const verdict = avgSleep7 === null
    ? ''
    : avgSleep7 >= 7
      ? ' Tu nivel de recuperación es óptimo para entrenar hoy.'
      : avgSleep7 >= 6
        ? ' Tu recuperación es estable: mantén la intensidad habitual.'
        : ' Dormir algo más esta semana aceleraría tu recuperación.'
  return `${sleepPart}${verdict}`.trim()
}

function Sparkline({ data, color = 'var(--gold)', height = 56 }) {
  const points = []
  let last = null
  for (const v of data) {
    const val = v !== null && v !== undefined ? v : last
    if (val !== null) last = val
    points.push(val ?? 0)
  }
  if (points.every(p => p === 0)) return null

  const max = Math.max(...points, 1)
  const min = Math.min(...points, 0)
  const range = max - min || 1
  const coords = points.map((v, i) => {
    const x = points.length > 1 ? (i / (points.length - 1)) * 100 : 50
    const y = 92 - ((v - min) / range) * 84
    return `${x},${y}`
  }).join(' ')

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: '100%', height, display: 'block', overflow: 'visible' }}>
      <polyline
        points={coords}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

// Anillos concéntricos del bloque "Progreso de hoy": cada métrica con su
// propio acento (sueño/ánimo/constancia), de fuera hacia dentro.
function ProgressRings({ rings, size = 140 }) {
  const gap = 7
  return (
    <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}>
      {rings.map((ring, i) => {
        const strokeW = ring.strokeWidth || 10
        const r = (size - strokeW) / 2 - i * (strokeW + gap)
        const circ = 2 * Math.PI * r
        const pct = Math.min(100, Math.max(0, ring.pct))
        const offset = circ - (pct / 100) * circ
        return (
          <g key={i}>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--card-border)" strokeWidth={strokeW} />
            <circle
              cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={ring.color} strokeWidth={strokeW}
              strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.6s ease' }}
            />
          </g>
        )
      })}
    </svg>
  )
}

const SLEEP_META_REGEX = /\s*<!--SLEEP_META:(.*?)-->\s*$/

function parseSleepNotes(raw) {
  if (!raw || typeof raw !== 'string') return { cleanNotes: '', bedtime: '', wakeTime: '' }
  const match = raw.match(SLEEP_META_REGEX)
  if (!match) return { cleanNotes: raw, bedtime: '', wakeTime: '' }
  let bedtime = ''
  let wakeTime = ''
  try {
    const parsed = JSON.parse(match[1])
    bedtime = typeof parsed?.bedtime === 'string' ? parsed.bedtime : ''
    wakeTime = typeof parsed?.wakeTime === 'string' ? parsed.wakeTime : ''
  } catch {}
  return {
    cleanNotes: raw.replace(SLEEP_META_REGEX, '').trim(),
    bedtime,
    wakeTime,
  }
}

function encodeSleepNotes(cleanNotes, bedtime, wakeTime) {
  const trimmed = (cleanNotes || '').trim()
  if (!bedtime && !wakeTime) return trimmed || null
  const meta = `<!--SLEEP_META:${JSON.stringify({ bedtime: bedtime || '', wakeTime: wakeTime || '' })}-->`
  return trimmed ? `${trimmed}\n${meta}` : meta
}

function computeSleepHoursFromTimes(bedtime, wakeTime) {
  if (!bedtime || !wakeTime) return null
  const [bh, bm] = bedtime.split(':').map(Number)
  const [wh, wm] = wakeTime.split(':').map(Number)
  if ([bh, bm, wh, wm].some(Number.isNaN)) return null
  let diffMins = (wh * 60 + wm) - (bh * 60 + bm)
  if (diffMins <= 0) diffMins += 24 * 60
  const hrs = Math.round((diffMins / 60) * 10) / 10
  return Math.max(0.5, Math.min(16, hrs))
}

export default function Wellness({ navigateTo }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [sleepHours, setSleepHours] = useState('')
  const [bedtime, setBedtime] = useState('')
  const [wakeTime, setWakeTime] = useState('')
  const [mood, setMood] = useState(null)
  const [notes, setNotes] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [editing, setEditing] = useState(false)
  const [todayLog, setTodayLog] = useState(() => cacheGet('wellness_today') || null)
  const [fullHistory, setFullHistory] = useState(() => cacheGet('wellness_history_30') || [])
  const [workoutsByDate, setWorkoutsByDate] = useState(() => cacheGet('wellness_workouts_30') || {})
  const [loading, setLoading] = useState(() => !cacheGet('wellness_today'))
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [sheetDate, setSheetDate] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.scrollTo(0, 0)
  }, [])

  // iOS-style large title: "Bienestar" starts big in the scrollable content;
  // past this threshold it's replaced by a small centered title in the
  // sticky top bar, same behavior as Dashboard/Entrenamientos/Perfil.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const loadAll = async () => {
    const cToday = cacheGet('wellness_today')
    const cHist = cacheGet('wellness_history_30')
    const cWorkouts = cacheGet('wellness_workouts_30')
    if (cToday) applyTodayLog(cToday)
    if (cHist) setFullHistory(cHist)
    if (cWorkouts) setWorkoutsByDate(cWorkouts)
    if (!cToday) setLoading(true)

    try {
      const days = lastNDays(HISTORY_DAYS)
      const start = days[0]
      const endOfToday = new Date()
      endOfToday.setHours(23, 59, 59, 999)

      const [logData, logsRange, workouts] = await Promise.all([
        wellnessLogService.getToday(),
        wellnessLogService.getRange(start, days[days.length - 1]),
        workoutService.getByDateRange(start, endOfToday.toISOString()),
      ])

      if (logData) {
        applyTodayLog(logData)
        cacheSet('wellness_today', logData)
      }

      const logByDate = Object.fromEntries((logsRange || []).map(l => [l.date, l]))
      const formattedHistory = days.map(date => {
        const item = logByDate[date]
        const dObj = new Date(date + 'T12:00:00')
        return {
          date,
          dayNumber: dObj.getDate(),
          formattedDate: dObj.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' }),
          hours: item?.sleep_hours ?? null,
          sleep_start: item?.sleep_start ?? null,
          sleep_end: item?.sleep_end ?? null,
          mood: item?.mood ?? null,
          notes: item?.notes ?? null,
          soreness_level: item?.soreness_level ?? null,
          pain_areas: item?.pain_areas ?? null,
        }
      })
      setFullHistory(formattedHistory)
      cacheSet('wellness_history_30', formattedHistory)

      const byDate = buildWorkoutsByDate(workouts)
      setWorkoutsByDate(byDate)
      cacheSet('wellness_workouts_30', byDate)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  const applyTodayLog = (log) => {
    setSleepHours(log.sleep_hours != null ? String(log.sleep_hours) : '')
    setMood(log.mood ?? null)
    const parsedMeta = parseSleepNotes(log.notes)
    setBedtime(parsedMeta.bedtime)
    setWakeTime(parsedMeta.wakeTime)
    setNotes(parsedMeta.cleanNotes)
    setTodayLog(log)
    if (parsedMeta.cleanNotes) setShowNotes(true)
  }

  useEffect(() => { loadAll() }, [])

  const adjustSleep = (delta) => {
    setSleepHours(prev => {
      const current = prev === '' ? 0 : parseFloat(prev)
      const next = Math.min(12, Math.max(0, Math.round((current + delta) * 2) / 2))
      return String(next)
    })
  }

  const handleSave = async () => {
    setSaveError('')
    if (sleepHours === '' && !mood) {
      setSaveError('Indica tus horas de sueño o cómo te sientes hoy.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        date: todayISO(),
        sleep_hours: sleepHours !== '' ? parseFloat(sleepHours) : null,
        mood: mood ?? null,
        notes: encodeSleepNotes(notes, bedtime, wakeTime),
      }
      const log = await wellnessLogService.upsert(payload)
      applyTodayLog(log)
      cacheSet('wellness_today', log)
      setEditing(false)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      await loadAll()
    } catch (e) {
      console.error(e)
      setSaveError(e.response?.data?.detail || e.message || 'Error al guardar el check-in')
    } finally {
      setSaving(false)
    }
  }

  const cancelEdit = () => {
    if (todayLog) applyTodayLog(todayLog)
    setSaveError('')
    setEditing(false)
  }

  // ─── Racha activa (días consecutivos con check-in, hasta hoy) ──────────
  const streak = useMemo(() => {
    let count = 0
    const rev = fullHistory.slice().reverse()
    for (let i = 0; i < rev.length; i++) {
      const hasEntry = rev[i].mood !== null || (rev[i].hours !== null && rev[i].hours > 0)
      if (hasEntry) count++
      else if (i === 0) continue
      else break
    }
    return count
  }, [fullHistory])

  // ─── Constancia de los últimos 7 días (para el anillo interno) ─────────
  const constancy7 = useMemo(() => {
    const last7 = fullHistory.slice(-7)
    const loggedCount = last7.filter(d => d.hours != null || d.mood != null).length
    return { loggedCount, pct: (loggedCount / 7) * 100 }
  }, [fullHistory])

  // ─── Check-ins del mes en curso (tarjeta "Resumen") ─────────────────────
  const monthlyCheckins = useMemo(() => {
    const yearMonth = todayISO().slice(0, 7)
    return fullHistory.filter(d => d.date.startsWith(yearMonth) && (d.mood != null || d.hours != null)).length
  }, [fullHistory])

  // ─── Análisis progresivo (0-2 / 3-6 / 7-13 / 14+ días) + interrelación ──
  const analysis = useMemo(() => {
    const last14 = fullHistory.slice(-14)
    const loggedCount14 = last14.filter(d => d.hours != null || d.mood != null).length
    const tier = loggedCount14 >= 14 ? 3 : loggedCount14 >= 7 ? 2 : loggedCount14 >= 3 ? 1 : 0

    const last7 = fullHistory.slice(-7)
    const prev7 = fullHistory.slice(-14, -7)
    const avgSleep7 = avg(last7.filter(d => d.hours).map(d => d.hours))
    const avgSleepPrev7 = avg(prev7.filter(d => d.hours).map(d => d.hours))
    const sleepDelta = (avgSleep7 !== null && avgSleepPrev7 !== null) ? formatSleepDelta(avgSleep7 - avgSleepPrev7) : null

    const moodVals7 = last7.filter(d => d.mood != null).map(d => d.mood)
    const dominantMoodVal = moodVals7.length ? mode(moodVals7) : null
    const dominantMood = dominantMoodVal ? moodMeta(dominantMoodVal) : null

    const goalDays = last7.filter(d => d.hours != null && d.hours >= SLEEP_GOAL_HOURS).length

    return {
      tier,
      avgSleep7,
      sleepDelta,
      dominantMood,
      goalDays,
      text: buildAnalysisText(tier, { fullHistory, avgSleep7 }),
      interrelation: tier === 3 ? buildInterrelationInsights(fullHistory, workoutsByDate) : [],
      sparklineData: fullHistory.slice(-14).map(d => d.hours),
    }
  }, [fullHistory, workoutsByDate])

  // ─── "vs ayer" para el check-in rápido ──────────────────────────────────
  const yesterdaySleepText = useMemo(() => {
    const yesterday = fullHistory[fullHistory.length - 2]
    if (!yesterday?.hours || sleepHours === '') return null
    const delta = formatSleepDelta(parseFloat(sleepHours) - yesterday.hours)
    return delta ? `${delta.text} vs ayer` : null
  }, [fullHistory, sleepHours])

  // ─── Calendario mensual ─────────────────────────────────────────────────
  const logsMap = useMemo(() => Object.fromEntries(fullHistory.map(d => [d.date, d])), [fullHistory])

  // ─── Tira semanal (L-D de la semana que contiene hoy) ───────────────────
  const weekStrip = useMemo(() => {
    const todayIso = todayISO()
    const todayDate = new Date()
    const dow = (todayDate.getDay() + 6) % 7 // Lunes = 0 ... Domingo = 6
    const monday = new Date(todayDate)
    monday.setDate(todayDate.getDate() - dow)
    const letters = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      const iso = d.toISOString().split('T')[0]
      const log = logsMap[iso]
      return {
        iso,
        dayNum: d.getDate(),
        weekday: letters[i],
        isToday: iso === todayIso,
        isFuture: iso > todayIso,
        hasLog: !!(log && (log.mood != null || log.hours != null)) || !!workoutsByDate[iso],
      }
    })
  }, [logsMap, workoutsByDate])
  const year = calendarMonth.getFullYear()
  const month = calendarMonth.getMonth()
  const monthName = calendarMonth.toLocaleDateString('es', { month: 'long', year: 'numeric' })
  const firstDayOfMonth = new Date(year, month, 1)
  const startWeekday = (firstDayOfMonth.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const calendarCells = []
  for (let b = 0; b < startWeekday; b++) calendarCells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    calendarCells.push({ day: d, iso, log: logsMap[iso] || null })
  }
  const nowDate = new Date()
  const isCurrentOrFutureMonth = year > nowDate.getFullYear() || (year === nowDate.getFullYear() && month >= nowDate.getMonth())

  const rawSheetLog = sheetDate ? (logsMap[sheetDate] || { date: sheetDate, formattedDate: new Date(sheetDate + 'T12:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' }) }) : null
  const sheetLog = rawSheetLog ? (() => {
    const parsed = parseSleepNotes(rawSheetLog.notes)
    const timeSummary = (parsed.bedtime && parsed.wakeTime) ? `Dormiste ${parsed.bedtime} – ${parsed.wakeTime}` : ''
    const displayNote = [timeSummary, parsed.cleanNotes].filter(Boolean).join(' · ')
    return { ...rawSheetLog, notes: displayNote || null }
  })() : null
  const sheetWorkout = sheetDate ? (workoutsByDate[sheetDate] || null) : null

  const showForm = !todayLog || editing
  const todaySleepPct = todayLog?.sleep_hours ? Math.min(100, (todayLog.sleep_hours / SLEEP_GOAL_HOURS) * 100) : 0
  const todayMoodPct = todayLog?.mood ? (todayLog.mood / 5) * 100 : 0
  const todayMood = todayLog?.mood ? moodMeta(todayLog.mood) : null

  if (loading && !todayLog) {
    return (
      <div className="app-container">
        <div className="nrc-top-bar">
          <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
            {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
          </button>
          <span className="nrc-sticky-title">Bienestar</span>
          <div style={{ width: 36 }} />
        </div>
        <main className="main-container">
          <ScreenSkeleton variant="wellness" />
        </main>
      </div>
    )
  }

  return (
    <div className="app-container">
      <div
        className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}
      >
        <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
          {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
        </button>
        <span className="nrc-sticky-title">Bienestar</span>
        <div className="nrc-top-bar-actions">
          <HeaderSyncIndicator />
          <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      <HealthCategoryBar
        activeId="wellness"
        recoveryScore={todayLog ? Math.round((todaySleepPct * 0.6) + (todayMoodPct * 0.4)) : null}
        onSelect={(targetPage) => {
          if (targetPage !== 'wellness') navigateTo(targetPage)
        }}
      />

      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Bienestar</h1>
            <p className="nrc-page-subtitle">Tu recuperación y estado diario</p>
          </div>
          {streak > 0 && (
            <span className="wellness-streak-badge">
              <Flame size={13} strokeWidth={1.75} /> Racha {streak}d
            </span>
          )}
        </div>
      </div>

      <PullToRefresh onRefresh={loadAll}>
      <main className="main-container">
      {(() => {
        const todayMeta = parseSleepNotes(todayLog?.notes)
        return (
          <HealthSleepHeroRing
            sleepHours={todayLog?.sleep_hours ?? null}
            sleepGoal={SLEEP_GOAL_HOURS}
            bedtime={todayMeta.bedtime}
            wakeTime={todayMeta.wakeTime}
            moodLabel={todayMood?.label || null}
            onEdit={() => setEditing(true)}
          />
        )
      })()}
      <div className="bento-hero-grid">
      <div>

        {/* Nota del día si existe (sin metadata interna) */}
        {(() => {
          const clean = parseSleepNotes(todayLog?.notes).cleanNotes
          if (!clean) return null
          return (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="wellness-today-note" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
                «{clean}»
              </div>
            </div>
          )
        })()}

        {/* ─── TIRA SEMANAL: vistazo rápido de L a D en card iOS 26 ── */}
        <div className="wellness-eyebrow">Esta semana</div>
        <div className="card wellness-week-card" style={{ marginBottom: 20 }}>
          <div className="wellness-week-strip">
            {weekStrip.map(cell => (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.isFuture}
                onClick={() => !cell.isFuture && setSheetDate(cell.iso)}
                className={`wellness-week-cell${cell.isToday ? ' today' : ''}${cell.isFuture ? ' future' : ''}`}
              >
                <span className="wellness-week-weekday">{cell.weekday}</span>
                <span className="wellness-week-daynum">{cell.dayNum}</span>
                <span className={`wellness-week-dot${cell.hasLog && !cell.isFuture ? '' : ' empty'}`} />
              </button>
            ))}
          </div>
        </div>

        {/* ─── RESUMEN: 3 cards KPI individuales (sin texto amontonado) ───────── */}
        <div className="wellness-eyebrow">Resumen</div>
        <div className="nrc-metric-strip" style={{ marginBottom: 20 }}>
          <div className="nrc-metric-strip-item is-kpi-card">
            <div className="nrc-metric-strip-head">
              <span className="nrc-metric-strip-label">Racha</span>
              <Flame size={15} strokeWidth={1.75} className="nrc-metric-strip-icon" />
            </div>
            <div className="nrc-metric-strip-value">{streak}d</div>
          </div>
          <div className="nrc-metric-strip-item is-kpi-card">
            <div className="nrc-metric-strip-head">
              <span className="nrc-metric-strip-label">Sueño 7d</span>
              <Moon size={15} strokeWidth={1.75} className="nrc-metric-strip-icon" />
            </div>
            <div className="nrc-metric-strip-value">
              {analysis.avgSleep7 !== null ? `${analysis.avgSleep7.toFixed(1)}h` : '—'}
            </div>
          </div>
          <div className="nrc-metric-strip-item is-kpi-card">
            <div className="nrc-metric-strip-head">
              <span className="nrc-metric-strip-label">Check-ins</span>
              <CalendarCheck size={15} strokeWidth={1.75} className="nrc-metric-strip-icon" />
            </div>
            <div className="nrc-metric-strip-value">{monthlyCheckins}</div>
          </div>
        </div>

      </div>
      <div>

        {/* ─── ANÁLISIS PROGRESIVO + INTERRELACIÓN REAL ───────────────── */}
        <div className="wellness-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={13} strokeWidth={1.75} />
          Análisis de recuperación
        </div>
        <div className="card" style={{ marginBottom: 28 }}>
          {analysis.tier === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--gray-300)', lineHeight: 1.5, margin: 0 }}>
              {analysis.text}
            </p>
          ) : (
            <>
              <div className="wellness-trend-grid">
                <div className="wellness-trend-item">
                  <div className="wellness-trend-label">Sueño 7d</div>
                  <div className="wellness-trend-value">
                    {analysis.avgSleep7 !== null ? `${analysis.avgSleep7.toFixed(1)}h` : '—'}
                  </div>
                  {analysis.tier >= 2 && analysis.sleepDelta && (
                    <div className="wellness-trend-delta" style={{ color: analysis.sleepDelta.positive ? 'var(--gold)' : 'var(--gray-400)' }}>
                      {analysis.sleepDelta.positive ? <TrendingUp size={12} strokeWidth={1.75} /> : <TrendingDown size={12} strokeWidth={1.75} />}
                      {analysis.sleepDelta.text}
                    </div>
                  )}
                </div>
                <div className="wellness-trend-item">
                  <div className="wellness-trend-label">Ánimo</div>
                  <div className="wellness-trend-value">
                    {analysis.dominantMood?.label || '—'}
                  </div>
                </div>
                <div className="wellness-trend-item">
                  <div className="wellness-trend-label">Meta</div>
                  <div className="wellness-trend-value">
                    {analysis.goalDays}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--gray-400)' }}>/7</span>
                  </div>
                </div>
              </div>

              <p style={{ fontSize: 14, color: 'var(--gray-300)', lineHeight: 1.5, margin: 0 }}>
                {analysis.text}
              </p>

              <Sparkline data={analysis.sparklineData} />

              {analysis.interrelation.length > 0 && (
                <div className="wellness-interrelation">
                  {analysis.interrelation.map((line, i) => <p key={i}>{line}</p>)}
                </div>
              )}
            </>
          )}
        </div>

        {/* ─── HISTORIAL MENSUAL + BOTTOM SHEET ───────────────────────── */}
        <div className="wellness-eyebrow">Historial mensual</div>
        <div className="card" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
            <div className="card-title" style={{ margin: 0, textTransform: 'capitalize' }}>
              <Calendar size={18} strokeWidth={1.75} style={{ color: 'var(--gold)', flexShrink: 0 }} />
              <span>{monthName}</span>
            </div>
            <div className="week-nav">
              <button type="button" onClick={() => setCalendarMonth(new Date(year, month - 1, 1))} title="Mes anterior">
                <ChevronLeft size={16} strokeWidth={1.75} />
              </button>
              <button
                type="button"
                disabled={isCurrentOrFutureMonth}
                style={{ opacity: isCurrentOrFutureMonth ? 0.3 : 1, cursor: isCurrentOrFutureMonth ? 'default' : 'pointer' }}
                onClick={() => !isCurrentOrFutureMonth && setCalendarMonth(new Date(year, month + 1, 1))}
                title="Mes siguiente"
              >
                <ChevronRight size={16} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, marginBottom: 6, textAlign: 'center' }}>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((wd) => (
              <div key={wd} style={{ fontSize: 11, fontWeight: 500, color: 'var(--gray-400)' }}>{wd}</div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} style={{ height: 44 }} />
              const todayIso = todayISO()
              const isFuture = cell.iso > todayIso
              const isToday = cell.iso === todayIso
              const hasLog = !!(cell.log && (cell.log.mood != null || cell.log.hours != null)) || !!workoutsByDate[cell.iso]
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => !isFuture && setSheetDate(cell.iso)}
                  className={`wellness-calendar-cell${isToday ? ' today' : ''}`}
                >
                  <span className="wellness-calendar-day-num">{cell.day}</span>
                  {!isFuture && hasLog && <span className="wellness-calendar-dot" />}
                </button>
              )
            })}
          </div>
        </div>

      </div>
      </div>
      </main>
      </PullToRefresh>

      <BottomSheet
        isOpen={editing}
        onClose={cancelEdit}
        title="Bienestar de hoy"
        subtitle="Registra tu sueño y estado de ánimo"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sheet-inner-card">
            <p className="sheet-section-label" style={{ marginLeft: 0, marginBottom: 10 }}>¿Cómo te sientes hoy?</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {MOOD_OPTIONS.map(opt => {
                const MoodIcon = MOOD_ICONS[opt.value] || Meh
                const isSel = Number(mood) === Number(opt.value)
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMood(isSel ? null : opt.value)}
                    className={`sheet-meal-type-btn${isSel ? ' active' : ''}`}
                    style={!isSel ? { background: 'var(--surface-subtle)' } : undefined}
                  >
                    <MoodIcon size={16} strokeWidth={2} />
                    <span>{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="sheet-inner-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--gray-400)', marginBottom: 4 }}>
                  Sueño de anoche
                </div>
                <div style={{ fontFamily: 'var(--font)', fontWeight: 600, fontSize: 30, color: 'var(--white)', lineHeight: 1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                  {sleepHours !== '' ? parseFloat(sleepHours).toFixed(1) : '0.0'}
                  <span style={{ fontSize: 15, fontWeight: 400, color: 'var(--gray-400)', marginLeft: 3 }}>h</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 6 }}>
                  Meta: {SLEEP_GOAL_HOURS.toFixed(1)}h{yesterdaySleepText ? ` · ${yesterdaySleepText}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button type="button" className="wellness-stepper-btn" onClick={() => adjustSleep(-0.5)} disabled={sleepHours !== '' && parseFloat(sleepHours) <= 0} aria-label="Restar media hora">
                  <Minus size={18} strokeWidth={1.75} />
                </button>
                <button type="button" className="wellness-stepper-btn" onClick={() => adjustSleep(0.5)} disabled={parseFloat(sleepHours || 0) >= 12} aria-label="Sumar media hora">
                  <Plus size={18} strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Hora de acostarse y despertar (calcula horas automáticamente) */}
            <div className="wellness-sleep-times-grid">
              <label className="wellness-time-field">
                <span>Me dormí</span>
                <input
                  type="time"
                  value={bedtime}
                  onChange={e => {
                    const nextBed = e.target.value
                    setBedtime(nextBed)
                    const calc = computeSleepHoursFromTimes(nextBed, wakeTime)
                    if (calc != null) setSleepHours(String(calc))
                  }}
                />
              </label>
              <label className="wellness-time-field">
                <span>Me desperté</span>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={e => {
                    const nextWake = e.target.value
                    setWakeTime(nextWake)
                    const calc = computeSleepHoursFromTimes(bedtime, nextWake)
                    if (calc != null) setSleepHours(String(calc))
                  }}
                />
              </label>
            </div>
          </div>

          <div className="sheet-inner-card">
            <p className="sheet-section-label" style={{ marginLeft: 0, marginBottom: 8 }}>Nota del día (opcional)</p>
            <textarea
              className="routine-form-input"
              rows={2}
              placeholder="¿Algún dolor, estrés o algo relevante?"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              style={{ resize: 'none', minHeight: 68 }}
            />
          </div>

          {saveError && (
            <div className="error" style={{ margin: 0 }}>
              <span>{saveError}</span>
              <button type="button" onClick={() => setSaveError('')} className="error-close"><X size={16} strokeWidth={1.75} /></button>
            </div>
          )}

          <button
            type="button"
            className="btn"
            style={{ width: '100%', justifyContent: 'center', borderRadius: 999 }}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Guardando...</>
            ) : saved ? (
              <><CheckCircle2 className="w-4 h-4" strokeWidth={1.75} /> Guardado</>
            ) : (
              <>{todayLog ? 'Actualizar bienestar' : 'Guardar bienestar'}</>
            )}
          </button>
        </div>
      </BottomSheet>

      <WellnessDaySheet
        date={sheetDate}
        log={sheetLog}
        workout={sheetWorkout}
        isToday={sheetDate === todayISO()}
        moodMeta={moodMeta}
        onClose={() => setSheetDate(null)}
      />
    </div>
  )
}
