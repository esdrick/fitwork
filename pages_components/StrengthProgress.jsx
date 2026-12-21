'use client'

import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
} from 'recharts'
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Minus,
  Trophy,
  Dumbbell,
  Search,
  Sun,
  Moon,
  Flame,
  Layers,
  Award,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useHaptic } from '@/hooks/useHaptic'
import { workoutService, formatDate } from '@/services/workouts'
import { exerciseService } from '@/services/exercises'
import { routineService } from '@/services/routines'
import { cacheGet, cacheSet } from '@/services/dataCache'
import { SPRING_LIQUID, SPRING_PRESS, SPRING_APPLE_UI } from '@/lib/motion'
import {
  PERIOD_OPTIONS,
  computeStrengthAnalytics,
  formatTonnage,
} from '@/lib/strengthAnalytics'
import { LiquidStagger, LiquidStaggerItem } from '@/components/LiquidMotion'
import PullToRefresh from '@/components/PullToRefresh'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import WorkoutHeatmapCard from '@/components/WorkoutHeatmapCard'

const SORT_OPTIONS = [
  { id: 'recent', label: 'Recientes' },
  { id: 'progress', label: 'Progreso' },
  { id: 'weight', label: 'Mayor peso' },
  { id: 'sessions', label: 'Sesiones' },
]

const METRIC_OPTIONS = [
  { id: 'maxWeight', label: 'Peso máx.', unit: 'kg' },
  { id: 'e1rm', label: '1RM est.', unit: 'kg' },
  { id: 'volume', label: 'Volumen', unit: 'kg' },
]

function MiniSparkline({ values = [], trend = 'stable' }) {
  if (!values || values.length < 2) {
    return (
      <svg width="56" height="22" viewBox="0 0 56 22" className="strength-sparkline" aria-hidden="true">
        <line x1="4" y1="11" x2="52" y2="11" stroke="var(--gray-600)" strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    )
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const padX = 3
  const padY = 3
  const w = 56 - padX * 2
  const h = 22 - padY * 2

  const pts = values.map((v, i) => {
    const x = padX + (i / (values.length - 1)) * w
    const y = padY + h - ((v - min) / range) * h
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  const strokeColor =
    trend === 'up'
      ? 'var(--green)'
      : trend === 'down'
        ? 'var(--red)'
        : 'var(--gray-400)'

  const lastPt = pts[pts.length - 1].split(',')

  return (
    <svg width="56" height="22" viewBox="0 0 56 22" className="strength-sparkline" aria-hidden="true">
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts.join(' ')}
      />
      <circle cx={lastPt[0]} cy={lastPt[1]} r="2.6" fill={strokeColor} />
    </svg>
  )
}

function TrendBadge({ trend, deltaKg, pct }) {
  if (trend === 'new') {
    return <span className="strength-trend-pill is-neutral">Nuevo</span>
  }
  if (trend === 'up') {
    return (
      <span className="strength-trend-pill is-up">
        <TrendingUp size={11} strokeWidth={2.4} />
        {deltaKg > 0 ? `+${deltaKg} kg` : `+${pct}%`}
      </span>
    )
  }
  if (trend === 'down') {
    return (
      <span className="strength-trend-pill is-down">
        <TrendingDown size={11} strokeWidth={2.4} />
        {deltaKg < 0 ? `${deltaKg} kg` : `${pct}%`}
      </span>
    )
  }
  return (
    <span className="strength-trend-pill is-neutral">
      <Minus size={11} strokeWidth={2.4} />
      Estable
    </span>
  )
}

function StrengthChartTooltip({ active, payload, metric }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0]?.payload
  if (!row) return null

  return (
    <div className="strength-chart-tooltip">
      <div className="strength-chart-tooltip-head">
        <span>{formatDate(row.date)}</span>
        {row.isPR && <span className="strength-pr-mini-badge">PR</span>}
      </div>
      <div className="strength-chart-tooltip-val">
        {metric === 'volume'
          ? `${row.volume.toLocaleString('es-ES')} kg`
          : metric === 'e1rm'
            ? `${row.e1rm} kg 1RM`
            : `${row.maxWeight} kg máx.`}
      </div>
      <div className="strength-chart-tooltip-sub">
        <span>Mejor serie: {row.bestSetLabel}</span>
        <span>{row.setsCount} series · {row.volume.toLocaleString('es-ES')} kg</span>
      </div>
    </div>
  )
}

function readDashCache() {
  try {
    if (typeof window === 'undefined') return null
    const raw = localStorage.getItem('fitwork_dashboard_cache')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export default function StrengthProgress({
  navigateTo,
  previousPage = 'dashboard',
  initialExerciseId = null,
}) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { vibrateTap } = useHaptic()
  const inspectorRef = useRef(null)

  const [workouts, setWorkouts] = useState(() => {
    const cached = cacheGet('all_workouts_history') || readDashCache()?.workouts
    return Array.isArray(cached) ? cached : []
  })
  const [exercisesCatalog, setExercisesCatalog] = useState(() => {
    const cached = readDashCache()?.exercises
    return Array.isArray(cached) ? cached : []
  })
  const [routines, setRoutines] = useState(() => {
    const cached = readDashCache()?.routines
    return Array.isArray(cached) ? cached : []
  })
  const [loading, setLoading] = useState(() => workouts.length === 0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [titleCollapsed, setTitleCollapsed] = useState(false)

  const [period, setPeriod] = useState('3m')
  const [metric, setMetric] = useState('maxWeight') // 'maxWeight' | 'e1rm' | 'volume'
  const [selectedExerciseId, setSelectedExerciseId] = useState(initialExerciseId)
  const [searchQuery, setSearchQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState('Todos')
  const [sortBy, setSortBy] = useState('recent')
  const [showAllSessions, setShowAllSessions] = useState(false)

  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (initialExerciseId) {
      setSelectedExerciseId(initialExerciseId)
    }
  }, [initialExerciseId])

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (silent) setIsRefreshing(true)
    else setLoading(true)
    try {
      const [wData, exData, rData] = await Promise.all([
        workoutService.getAll(),
        exerciseService.getAll(),
        routineService.getAll().catch(() => []),
      ])
      if (Array.isArray(wData)) {
        setWorkouts(wData)
        cacheSet('all_workouts_history', wData)
      }
      if (Array.isArray(exData)) setExercisesCatalog(exData)
      if (Array.isArray(rData)) setRoutines(rData)
    } catch {
      // Keep cached data if network fails
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadData({ silent: workouts.length > 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const analytics = useMemo(
    () => computeStrengthAnalytics(workouts, exercisesCatalog, period),
    [workouts, exercisesCatalog, period]
  )

  // Determine weekly target from active routine if available
  const weeklyTarget = useMemo(() => {
    const activeId = user?.active_routine_id || (typeof window !== 'undefined' ? parseInt(localStorage.getItem('activeRoutineId'), 10) : null)
    const activeRoutine = routines.find(r => r.id === activeId)
    if (activeRoutine?.days?.length) return activeRoutine.days.length
    if (activeRoutine?.schedule) {
      const activeDays = Object.values(activeRoutine.schedule).filter(arr => Array.isArray(arr) && arr.length > 0).length
      if (activeDays > 0) return activeDays
    }
    return 4
  }, [routines, user?.active_routine_id])

  // Auto-select best default exercise when list changes
  const selectedExercise = useMemo(() => {
    if (!analytics.exercises.length) return null
    if (selectedExerciseId != null) {
      const match = analytics.exercises.find(e => String(e.id) === String(selectedExerciseId))
      if (match) return match
    }
    // Prefer an exercise with at least 2 sessions so the chart is immediately rich
    return analytics.exercises.find(e => e.sessionsCount >= 2) || analytics.exercises[0]
  }, [analytics.exercises, selectedExerciseId])

  const availableMuscles = useMemo(() => {
    const groups = new Set(analytics.exercises.map(e => e.muscleGroup).filter(Boolean))
    return ['Todos', ...Array.from(groups).sort((a, b) => a.localeCompare(b, 'es'))]
  }, [analytics.exercises])

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = analytics.exercises.filter(ex => {
      if (muscleFilter !== 'Todos' && ex.muscleGroup !== muscleFilter) return false
      if (q && !ex.name.toLowerCase().includes(q) && !ex.muscleGroup.toLowerCase().includes(q)) return false
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'progress') return b.e1rmPctPeriod - a.e1rmPctPeriod
      if (sortBy === 'weight') return b.bestWeight - a.bestWeight
      if (sortBy === 'sessions') return b.sessionsCount - a.sessionsCount
      return new Date(b.lastDate) - new Date(a.lastDate)
    })
  }, [analytics.exercises, searchQuery, muscleFilter, sortBy])

  const handleSelectExercise = (exId, scrollToChart = false) => {
    vibrateTap?.()
    setSelectedExerciseId(exId)
    setShowAllSessions(false)
    if (scrollToChart && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const positiveFlowPct = analytics.summary.trackedExercises > 0
    ? Math.round((analytics.summary.progressingCount / analytics.summary.trackedExercises) * 100)
    : 0

  const chartColor = theme === 'light' ? '#007AFF' : '#FDD209'
  const chartData = selectedExercise?.sessions || []
  const sessionHistoryDesc = useMemo(
    () => (selectedExercise ? [...selectedExercise.sessions].reverse() : []),
    [selectedExercise]
  )
  const visibleSessions = showAllSessions ? sessionHistoryDesc : sessionHistoryDesc.slice(0, 5)

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Fuerza y Pesos</h1>
            <p className="nrc-page-subtitle">Flujo de carga, 1RM estimado y récords</p>
          </div>
        </div>
      </div>

      <PullToRefresh onRefresh={() => loadData({ silent: false })}>
        <main className="main-container">
          {loading ? (
            <ScreenSkeleton variant="dashboard" />
          ) : (
            <LiquidStagger className="bento-stack">
              {/* 1. Period Filter Segmented Control */}
              <LiquidStaggerItem>
                <div className="strength-period-bar">
                  <div className="seg-control strength-seg-full">
                    {PERIOD_OPTIONS.map((opt) => {
                      const isActive = period === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            vibrateTap?.()
                            setPeriod(opt.id)
                          }}
                          className={`seg-btn has-liquid-pill${isActive ? ' active' : ''}`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="strength-period-pill"
                              className="liquid-active-pill-accent"
                              transition={SPRING_LIQUID}
                              aria-hidden="true"
                            />
                          )}
                          <span className="seg-btn-label">{opt.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </LiquidStaggerItem>

              {/* 2. Overview Strength KPI Bento Grid */}
              <LiquidStaggerItem>
                <div className="strength-kpi-grid">
                  <div className="strength-kpi-card">
                    <div className="strength-kpi-head">
                      <span>Tonelaje</span>
                      <Dumbbell size={14} className="strength-kpi-icon" />
                    </div>
                    <div className="strength-kpi-val">{formatTonnage(analytics.summary.totalTonnage)}</div>
                    <div className="strength-kpi-sub">
                      {analytics.summary.totalWeightedSets.toLocaleString('es-ES')} series cargadas
                    </div>
                  </div>

                  <div className="strength-kpi-card">
                    <div className="strength-kpi-head">
                      <span>Flujo positivo</span>
                      <TrendingUp size={14} style={{ color: 'var(--green)' }} />
                    </div>
                    <div className="strength-kpi-val">
                      {analytics.summary.progressingCount}
                      <span className="strength-kpi-denom">/{analytics.summary.trackedExercises}</span>
                    </div>
                    <div className="strength-kpi-sub">
                      {positiveFlowPct}% ejercicios en subida
                    </div>
                  </div>

                  <div className="strength-kpi-card">
                    <div className="strength-kpi-head">
                      <span>Récords (PR)</span>
                      <Trophy size={14} style={{ color: 'var(--gold)' }} />
                    </div>
                    <div className="strength-kpi-val">{analytics.summary.totalPRs}</div>
                    <div className="strength-kpi-sub">
                      {analytics.summary.totalPRs === 1 ? 'marca superada' : 'marcas superadas'}
                    </div>
                  </div>

                  <div className="strength-kpi-card">
                    <div className="strength-kpi-head">
                      <span>Media / sesión</span>
                      <Layers size={14} className="strength-kpi-icon" />
                    </div>
                    <div className="strength-kpi-val">
                      {formatTonnage(analytics.summary.avgSessionTonnage)}
                    </div>
                    <div className="strength-kpi-sub">
                      {analytics.summary.totalReps.toLocaleString('es-ES')} reps totales
                    </div>
                  </div>
                </div>
              </LiquidStaggerItem>

              {/* 3. Expanded 16-week GitHub-style Workout Heatmap */}
              <LiquidStaggerItem>
                <WorkoutHeatmapCard
                  workouts={workouts}
                  weeklyTarget={weeklyTarget}
                  defaultWeeks={16}
                  allowExpand={true}
                  title="Constancia de entreno"
                  onHeaderClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                />
              </LiquidStaggerItem>

              {/* 4. Selected Exercise Deep-Dive Inspector */}
              {selectedExercise ? (
                <LiquidStaggerItem>
                  <div ref={inspectorRef} className="dash-compact-card strength-inspector-card">
                    <div className="strength-inspector-head">
                      <div style={{ minWidth: 0 }}>
                        <div className="strength-inspector-eyebrow">
                          <span>{selectedExercise.muscleGroup}</span>
                          <span>·</span>
                          <span>
                            {selectedExercise.sessionsCount}{' '}
                            {selectedExercise.sessionsCount === 1 ? 'sesión' : 'sesiones'}
                          </span>
                        </div>
                        <h2 className="strength-inspector-title">{selectedExercise.name}</h2>
                      </div>
                      <TrendBadge
                        trend={selectedExercise.trend}
                        deltaKg={selectedExercise.weightDeltaPeriod}
                        pct={selectedExercise.e1rmPctPeriod}
                      />
                    </div>

                    {/* Metric Switcher */}
                    <div className="seg-control strength-metric-seg">
                      {METRIC_OPTIONS.map((m) => {
                        const isActive = metric === m.id
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              vibrateTap?.()
                              setMetric(m.id)
                            }}
                            className={`seg-btn has-liquid-pill${isActive ? ' active' : ''}`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="strength-metric-pill"
                                className="liquid-active-pill-accent"
                                transition={SPRING_LIQUID}
                                aria-hidden="true"
                              />
                            )}
                            <span className="seg-btn-label">{m.label}</span>
                          </button>
                        )
                      })}
                    </div>

                    {/* Strength Progression Chart */}
                    {chartData.length >= 2 ? (
                      <div className="strength-chart-wrap">
                        <ResponsiveContainer width="100%" height={215}>
                          <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -14, bottom: 0 }}>
                            <defs>
                              <linearGradient id="strengthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={chartColor} stopOpacity={0.32} />
                                <stop offset="100%" stopColor={chartColor} stopOpacity={0.0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" vertical={false} />
                            <XAxis
                              dataKey="shortDate"
                              tick={{ fill: '#8E8E93', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                              interval="preserveStartEnd"
                            />
                            <YAxis
                              tick={{ fill: '#8E8E93', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                              domain={metric === 'volume' ? ['auto', 'auto'] : ['dataMin - 2.5', 'dataMax + 2.5']}
                            />
                            <Tooltip content={<StrengthChartTooltip metric={metric} />} />
                            <Area
                              type="monotone"
                              dataKey={metric}
                              stroke={chartColor}
                              strokeWidth={2.5}
                              fill="url(#strengthAreaGrad)"
                              dot={{ r: 3.5, fill: chartColor, strokeWidth: 0 }}
                              activeDot={{ r: 5.5, fill: 'var(--white)', stroke: chartColor, strokeWidth: 2 }}
                            />
                            {chartData
                              .filter(d => d.isPR)
                              .map((d, idx) => (
                                <ReferenceDot
                                  key={`${d.dateKey}-${idx}`}
                                  x={d.shortDate}
                                  y={d[metric]}
                                  r={5}
                                  fill="var(--green)"
                                  stroke="var(--card-bg)"
                                  strokeWidth={1.5}
                                />
                              ))}
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="strength-single-session-note">
                        <Sparkles size={15} />
                        <span>
                          Registra una sesión más de <strong>{selectedExercise.name}</strong> para trazar tu curva de fuerza.
                        </span>
                      </div>
                    )}

                    {/* 4 Exercise Stats */}
                    <div className="strength-detail-stats">
                      <div className="strength-detail-stat">
                        <span className="strength-detail-label">Récord (PR)</span>
                        <span className="strength-detail-val">
                          {selectedExercise.bestWeight} <small>kg</small>
                        </span>
                        <span className="strength-detail-meta">× {selectedExercise.bestWeightReps} reps</span>
                      </div>
                      <div className="strength-detail-stat">
                        <span className="strength-detail-label">1RM Estimado</span>
                        <span className="strength-detail-val">
                          {selectedExercise.bestE1RM} <small>kg</small>
                        </span>
                        <span className="strength-detail-meta">Fórmula Epley</span>
                      </div>
                      <div className="strength-detail-stat">
                        <span className="strength-detail-label">Última vez</span>
                        <span className="strength-detail-val">
                          {selectedExercise.lastWeight} <small>kg</small>
                        </span>
                        <span
                          className="strength-detail-meta"
                          style={{
                            color:
                              selectedExercise.weightDeltaLast > 0
                                ? 'var(--green)'
                                : selectedExercise.weightDeltaLast < 0
                                  ? 'var(--red)'
                                  : 'var(--gray-400)',
                          }}
                        >
                          {selectedExercise.weightDeltaLast > 0
                            ? `+${selectedExercise.weightDeltaLast} kg vs ant.`
                            : selectedExercise.weightDeltaLast < 0
                              ? `${selectedExercise.weightDeltaLast} kg vs ant.`
                              : 'Igual que ant.'}
                        </span>
                      </div>
                      <div className="strength-detail-stat">
                        <span className="strength-detail-label">Mejor volumen</span>
                        <span className="strength-detail-val">
                          {formatTonnage(selectedExercise.bestSessionVolume)}
                        </span>
                        <span className="strength-detail-meta">En una sesión</span>
                      </div>
                    </div>

                    {/* Session-by-session log for selected exercise */}
                    <div className="strength-history-block">
                      <div className="strength-history-head">
                        <span>Historial de cargas</span>
                        <span className="strength-history-count">
                          {sessionHistoryDesc.length} {sessionHistoryDesc.length === 1 ? 'registro' : 'registros'}
                        </span>
                      </div>

                      <div className="strength-history-list">
                        {visibleSessions.map((sess, idx) => (
                          <div key={`${sess.workoutId}-${idx}`} className="strength-history-row">
                            <div className="strength-history-row-top">
                              <div className="strength-history-date-wrap">
                                <span className="strength-history-date">{formatDate(sess.date)}</span>
                                {sess.isPR && <span className="strength-pr-mini-badge">PR</span>}
                              </div>
                              <span className="strength-history-vol">
                                {sess.maxWeight} kg máx · {formatTonnage(sess.volume)}
                              </span>
                            </div>
                            <div className="strength-sets-pills">
                              {sess.sets.map((s, sIdx) => (
                                <span key={sIdx} className="strength-set-pill">
                                  <strong>{s.weight}</strong>×{s.reps}
                                  {s.rpe ? <em className="strength-set-rpe">RPE {s.rpe}</em> : null}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      {sessionHistoryDesc.length > 5 && (
                        <button
                          type="button"
                          onClick={() => {
                            vibrateTap?.()
                            setShowAllSessions(v => !v)
                          }}
                          className="strength-show-more-btn"
                        >
                          {showAllSessions ? (
                            <>
                              Mostrar menos <ChevronUp size={14} />
                            </>
                          ) : (
                            <>
                              Ver todas las sesiones ({sessionHistoryDesc.length}) <ChevronDown size={14} />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </LiquidStaggerItem>
              ) : (
                <LiquidStaggerItem>
                  <div className="dash-compact-card" style={{ textAlign: 'center', padding: '32px 20px' }}>
                    <Dumbbell size={30} style={{ color: 'var(--gray-500)', margin: '0 auto 12px' }} />
                    <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
                      Sin registros de peso en este período
                    </h3>
                    <p style={{ fontSize: 13.5, color: 'var(--gray-400)', marginBottom: 16 }}>
                      Registra series con peso en tus entrenamientos para desbloquear tu flujo de fuerza y 1RM estimado.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo('workouts')}
                      className="btn"
                      style={{ margin: '0 auto' }}
                    >
                      Ir a Entreno
                    </button>
                  </div>
                </LiquidStaggerItem>
              )}

              {/* 5. Exercise Directory — Flujo de fuerza por ejercicio */}
              {analytics.exercises.length > 0 && (
                <LiquidStaggerItem>
                  <div className="dash-compact-card">
                    <div className="dash-card-head" style={{ marginBottom: 12 }}>
                      <div className="card-title" style={{ margin: 0 }}>
                        <Flame className="w-4 h-4" />
                        Flujo por ejercicio
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                        {filteredExercises.length} ejerc.
                      </span>
                    </div>

                    {/* Search input */}
                    <div className="strength-search-wrap">
                      <Search size={15} className="strength-search-icon" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar ejercicio o músculo..."
                        className="strength-search-input"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="strength-search-clear"
                          aria-label="Limpiar búsqueda"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {/* Muscle group horizontal chips */}
                    <div className="strength-chip-scroll">
                      {availableMuscles.map((group) => {
                        const active = muscleFilter === group
                        return (
                          <button
                            key={group}
                            type="button"
                            onClick={() => {
                              vibrateTap?.()
                              setMuscleFilter(group)
                            }}
                            className={`strength-filter-chip${active ? ' is-active' : ''}`}
                          >
                            {group}
                          </button>
                        )
                      })}
                    </div>

                    {/* Sort row */}
                    <div className="strength-sort-row">
                      {SORT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            vibrateTap?.()
                            setSortBy(opt.id)
                          }}
                          className={`strength-sort-btn${sortBy === opt.id ? ' is-active' : ''}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* Exercise rows */}
                    <div className="strength-exercise-list">
                      {filteredExercises.length > 0 ? (
                        filteredExercises.map((ex) => {
                          const isSelected = selectedExercise?.id === ex.id
                          return (
                            <motion.button
                              key={ex.id}
                              type="button"
                              whileTap={{ scale: 0.985 }}
                              transition={SPRING_PRESS}
                              onClick={() => handleSelectExercise(ex.id, true)}
                              className={`strength-exercise-row${isSelected ? ' is-selected' : ''}`}
                            >
                              <div className="strength-exercise-info">
                                <div className="strength-exercise-name">{ex.name}</div>
                                <div className="strength-exercise-meta">
                                  <span>{ex.muscleGroup}</span>
                                  <span>·</span>
                                  <span>
                                    {ex.sessionsCount} {ex.sessionsCount === 1 ? 'ses.' : 'ses.'}
                                  </span>
                                  <span>·</span>
                                  <span>1RM {ex.bestE1RM} kg</span>
                                </div>
                              </div>

                              <div className="strength-exercise-right">
                                <MiniSparkline values={ex.sparkline} trend={ex.trend} />
                                <div className="strength-exercise-numbers">
                                  <span className="strength-exercise-weight">
                                    {ex.lastWeight} <small>kg</small>
                                  </span>
                                  <TrendBadge
                                    trend={ex.trend}
                                    deltaKg={ex.weightDeltaPeriod}
                                    pct={ex.e1rmPctPeriod}
                                  />
                                </div>
                              </div>
                            </motion.button>
                          )
                        })
                      ) : (
                        <p className="empty" style={{ padding: '20px 8px', fontSize: 13, color: 'var(--gray-400)' }}>
                          No se encontraron ejercicios con ese filtro.
                        </p>
                      )}
                    </div>
                  </div>
                </LiquidStaggerItem>
              )}

              {/* 6. Weekly Tonnage Flow + Recent PRs Split */}
              {(analytics.weeklyTonnage.length > 0 || analytics.recentPRs.length > 0) && (
                <LiquidStaggerItem className="dash-split-grid">
                  {/* Weekly Tonnage Flow */}
                  {analytics.weeklyTonnage.length > 0 && (
                    <div className="dash-compact-card">
                      <div className="dash-card-head">
                        <div className="card-title" style={{ margin: 0 }}>
                          <BarChart3 className="w-4 h-4" />
                          Volumen semanal
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>Tonelaje</span>
                      </div>
                      <div style={{ height: 190, marginTop: 8 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={analytics.weeklyTonnage} margin={{ top: 6, right: 4, left: -16, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" vertical={false} />
                            <XAxis
                              dataKey="label"
                              tick={{ fill: '#8E8E93', fontSize: 10.5 }}
                              axisLine={false}
                              tickLine={false}
                              interval="preserveStartEnd"
                            />
                            <YAxis
                              tick={{ fill: '#8E8E93', fontSize: 10.5 }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                            />
                            <Tooltip
                              formatter={(val) => [`${Number(val).toLocaleString('es-ES')} kg`, 'Volumen']}
                              cursor={{ fill: 'var(--surface-subtle)', radius: 6 }}
                              contentStyle={{
                                backgroundColor: 'var(--gray-900)',
                                border: '1px solid var(--card-border)',
                                borderRadius: 12,
                                color: 'var(--white)',
                                fontSize: 12,
                              }}
                            />
                            <Bar dataKey="volume" fill={chartColor} radius={[6, 6, 2, 2]} maxBarSize={22} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Recent PRs Feed */}
                  <div className="dash-compact-card">
                    <div className="dash-card-head">
                      <div className="card-title" style={{ margin: 0 }}>
                        <Award className="w-4 h-4" />
                        Últimos récords
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                        {analytics.recentPRs.length} PRs
                      </span>
                    </div>

                    {analytics.recentPRs.length > 0 ? (
                      <div className="pr-list">
                        {analytics.recentPRs.slice(0, 6).map((pr, idx) => (
                          <button
                            key={`${pr.exerciseId}-${pr.dateKey}-${idx}`}
                            type="button"
                            onClick={() => handleSelectExercise(pr.exerciseId, true)}
                            className="pr-row strength-pr-click-row"
                          >
                            <span className="pr-rank">
                              <Trophy size={12} />
                            </span>
                            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                              <p className="pr-name">{pr.exerciseName}</p>
                              <p className="pr-date">
                                {formatDate(pr.date)} · {pr.weight} kg × {pr.reps}
                              </p>
                            </div>
                            <div className="pr-weight">
                              <span className="pr-value">{pr.type === 'weight' ? pr.weight : pr.e1rm}</span>
                              <span className="pr-unit">{pr.type === 'weight' ? 'kg' : '1RM'}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="empty" style={{ padding: '20px 8px', fontSize: 13, color: 'var(--gray-400)' }}>
                        Supera tus marcas anteriores en cualquier ejercicio para ver tus nuevos PRs aquí.
                      </p>
                    )}
                  </div>
                </LiquidStaggerItem>
              )}
            </LiquidStagger>
          )}
        </main>
      </PullToRefresh>
    </div>
  )
}
