'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
import { exerciseService } from '@/services/exercises'
import { routineService, DAYS_OF_WEEK } from '@/services/routines'
import { workoutService, getWeekRange, formatDate, formatDuration } from '@/services/workouts'
import { wellnessMetricsService, INTENSITY_COLORS } from '@/services/wellness'
import { nutritionGoalsService, nutritionStatsService } from '@/services/nutrition'
import {
  Dumbbell,
  User,
  LogOut,
  Loader2,
  List,
  Calendar,
  Trophy,
  Flame,
  Clock,
  TrendingUp,
  Play,
  Timer,
  ChevronRight,
  Activity,
  BarChart3,
  Medal,
  ArrowUpRight,
  Apple,
  CheckCircle2,
  RefreshCw,
  Heart,
  Zap,
  Bot,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'

function ScoreRing({ value = 0, size = 56, strokeWidth = 5, color = 'var(--gold)', children }) {
  const safeVal = Math.max(0, Math.min(100, Number(value) || 0))
  const r = (size - strokeWidth * 2) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (safeVal / 100) * circ
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gray-800)" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        fontSize: size >= 64 ? 16 : 13,
        color: 'var(--white)',
        fontVariantNumeric: 'tabular-nums',
      }}>
        {children}
      </div>
    </div>
  )
}

function MiniBar({ label, value }) {
  const safeVal = Math.max(0, Math.min(100, Math.round(value || 0)))
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--gray-400)', marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ color: 'var(--white)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{safeVal}%</span>
      </div>
      <div style={{ height: 4, background: 'var(--gray-800)', borderRadius: 99, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${safeVal}%`, background: 'var(--gold)', borderRadius: 99, transition: 'width 0.6s ease' }} />
      </div>
    </div>
  )
}

const DASHBOARD_CACHE_KEY = 'fitwork_dashboard_cache'

const readDashboardCache = () => {
  try {
    const raw = localStorage.getItem(DASHBOARD_CACHE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

const writeDashboardCache = (data) => {
  try {
    localStorage.setItem(DASHBOARD_CACHE_KEY, JSON.stringify(data))
  } catch {}
}

export default function Dashboard({ navigateTo, onLogout }) {
  const { user } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const [exercises, setExercises] = useState([])
  const [routines, setRoutines] = useState([])
  const [workouts, setWorkouts] = useState([])
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState('')
  const refreshingRef = useRef(false)

  const [consistency, setConsistency] = useState(null)
  const [recovery, setRecovery] = useState(null)
  const [nutritionToday, setNutritionToday] = useState(null)
  const [muscleMap, setMuscleMap] = useState([])
  const [muscleMapDays, setMuscleMapDays] = useState(7)
  const [loadingMuscle, setLoadingMuscle] = useState(false)
  const [analyticsTab, setAnalyticsTab] = useState('volume') // 'volume' | 'progress'

  const [activeRoutineId, setActiveRoutineId] = useState(() => {
    const stored = localStorage.getItem('activeRoutineId')
    return stored ? parseInt(stored) : null
  })

  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
    }
  }, [user?.active_routine_id])

  useEffect(() => {
    const cached = readDashboardCache()
    if (cached) {
      setExercises(cached.exercises || [])
      setRoutines(cached.routines || [])
      setWorkouts(cached.workouts || [])
      if (cached.consistency) setConsistency(cached.consistency)
      if (cached.recovery) setRecovery(cached.recovery)
      if (cached.nutritionToday) setNutritionToday(cached.nutritionToday)
      setLoading(false)
      loadData({ silent: true })
    } else {
      loadData({ silent: false })
    }
  }, [])

  const loadData = async ({ silent = false, retries = 2 } = {}) => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    setError('')
    if (silent) {
      setIsRefreshing(true)
    } else {
      setLoading(true)
    }

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const [
          exercisesData,
          routinesData,
          workoutsData,
          consistencyData,
          recoveryData,
          muscleMapData,
          nutritionProgressData,
        ] = await Promise.all([
          exerciseService.getAll(),
          routineService.getAll(),
          workoutService.getAll(),
          wellnessMetricsService.getConsistency().catch(() => null),
          wellnessMetricsService.getRecovery().catch(() => null),
          wellnessMetricsService.getMuscleMap(muscleMapDays).catch(() => []),
          nutritionGoalsService.getGoalsProgress().catch(async () => {
            try {
              const daily = await nutritionStatsService.getDailyStats()
              return daily ? { consumed: daily, percentage: { calories: daily.calories ? Math.min(100, Math.round((daily.calories / 2200) * 100)) : 0 } } : null
            } catch {
              return null
            }
          }),
        ])

        const parsedRoutines = routinesData.map(r => {
          try {
            const schedule = JSON.parse(r.description)
            if (schedule && schedule.schedule) {
              return { ...r, schedule: schedule.schedule, description: schedule.description || '' }
            }
          } catch (e) {}
          return { ...r, schedule: {} }
        })

        setExercises(exercisesData)
        setRoutines(parsedRoutines)
        setWorkouts(workoutsData)
        setConsistency(consistencyData)
        setRecovery(recoveryData)
        setMuscleMap(muscleMapData || [])
        setNutritionToday(nutritionProgressData)

        writeDashboardCache({
          exercises: exercisesData,
          routines: parsedRoutines,
          workouts: workoutsData,
          consistency: consistencyData,
          recovery: recoveryData,
          nutritionToday: nutritionProgressData,
        })

        if (silent) setIsRefreshing(false)
        else setLoading(false)
        refreshingRef.current = false
        return
      } catch (err) {
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, 3000))
          continue
        }
        if (silent) {
          setIsRefreshing(false)
        } else {
          setError('Error al cargar datos')
          setLoading(false)
        }
        refreshingRef.current = false
      }
    }
  }

  const getDayOfWeek = (date) => {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    return days[date.getDay()]
  }

  const getDayLabel = (dayValue) => {
    const day = DAYS_OF_WEEK.find(d => d.value === dayValue)
    return day?.label || dayValue
  }

  const getExerciseName = (exerciseId) => {
    const ex = exercises.find(e => e.id === parseInt(exerciseId))
    return ex?.name || 'Ejercicio'
  }

  const getStats = () => {
    if (!workouts || !Array.isArray(workouts)) {
      return { totalWorkouts: 0, totalSets: 0, totalDuration: 0 }
    }
    const totalWorkouts = workouts.length
    const totalSets = workouts.reduce((acc, w) => acc + (w.total_sets || 0), 0)
    const totalDuration = workouts.reduce((acc, w) => acc + (w.duration_minutes || 0), 0)
    return { totalWorkouts, totalSets, totalDuration }
  }

  const getTodayRoutine = () => {
    if (!activeRoutineId) return null
    const today = getDayOfWeek(new Date())
    const activeRoutine = routines.find(r => r.id === parseInt(activeRoutineId))
    if (!activeRoutine) return null
    const dayExercises = activeRoutine.schedule?.[today] || []
    if (dayExercises.length === 0) return null
    return activeRoutine
  }

  const getLastWorkout = () => {
    if (!workouts || workouts.length === 0) return null
    return workouts[0]
  }

  const handleMuscleMapPeriod = async (days) => {
    setMuscleMapDays(days)
    setLoadingMuscle(true)
    try {
      const data = await wellnessMetricsService.getMuscleMap(days)
      setMuscleMap(data || [])
    } catch (e) {}
    setLoadingMuscle(false)
  }

  const getWeekCalendar = () => {
    const today = new Date()
    const currentDay = today.getDay()
    const week = []
    for (let i = 0; i < 7; i++) {
      const date = new Date(today)
      const diff = i - currentDay
      date.setDate(today.getDate() + diff)
      const dayKey = getDayOfWeek(date)
      const hasWorkout = workouts.some(w => {
        const workoutDate = new Date(w.date)
        return workoutDate.toDateString() === date.toDateString()
      })
      const hasRoutine = routines.some(r => {
        const dayExercises = r.schedule?.[dayKey] || []
        return dayExercises.length > 0
      })
      week.push({
        date,
        dayKey,
        label: getDayLabel(dayKey),
        isToday: i === currentDay,
        hasWorkout,
        hasRoutine,
      })
    }
    return week
  }

  const getExerciseProgressData = (exerciseId) => {
    if (!workouts || !Array.isArray(workouts)) return []
    const data = []
    const sortedWorkouts = [...workouts].sort((a, b) => new Date(a.date) - new Date(b.date))
    sortedWorkouts.forEach(workout => {
      const exerciseData = workout.exercises?.find(ex =>
        ex.exercise_id === exerciseId || ex.exercise?.id === exerciseId
      )
      if (exerciseData?.sets?.length > 0) {
        const maxWeight = Math.max(...exerciseData.sets.map(s => parseFloat(s.weight) || 0))
        if (maxWeight > 0) {
          data.push({ date: formatDate(workout.date), weight: maxWeight, rawDate: workout.date })
        }
      }
    })
    return data
  }

  const getWeeklyVolumeData = () => {
    if (!workouts || !Array.isArray(workouts)) return []
    const volumeByWeek = {}
    workouts.forEach(workout => {
      const date = new Date(workout.date)
      const weekKey = getWeekRange(date)
      const weekLabel = `${weekKey.start} - ${weekKey.end}`
      let volume = 0
      workout.exercises?.forEach(ex => {
        ex.sets?.forEach(set => {
          const weight = parseFloat(set.weight) || 0
          const reps = parseInt(set.reps) || 0
          volume += weight * reps
        })
      })
      if (!volumeByWeek[weekLabel]) {
        volumeByWeek[weekLabel] = { week: weekLabel, volume: 0 }
      }
      volumeByWeek[weekLabel].volume += volume
    })
    return Object.values(volumeByWeek).slice(-6)
  }

  const getPersonalRecords = () => {
    if (!workouts || !Array.isArray(workouts)) return []
    const records = {}
    workouts.forEach(workout => {
      workout.exercises?.forEach(ex => {
        const exerciseId = ex.exercise_id || ex.exercise?.id
        const exerciseName = ex.exercise?.name || getExerciseName(exerciseId)
        if (!records[exerciseId]) {
          records[exerciseId] = { exerciseId, exerciseName, maxWeight: 0, maxReps: 0, date: null }
        }
        ex.sets?.forEach(set => {
          const weight = parseFloat(set.weight) || 0
          if (weight > records[exerciseId].maxWeight) {
            records[exerciseId].maxWeight = weight
            records[exerciseId].date = workout.date
          }
        })
      })
    })
    return Object.values(records)
      .filter(r => r.maxWeight > 0)
      .sort((a, b) => b.maxWeight - a.maxWeight)
  }

  const stats = getStats()
  const lastWorkout = getLastWorkout()
  const weekCalendar = getWeekCalendar()
  const todayWorkout = workouts.find(w => new Date(w.date).toDateString() === new Date().toDateString())

  const completedRoutine = todayWorkout ? routines.find(r => r.id === todayWorkout.routine_id) : null
  const inProgressRoutineId = (() => {
    try { const raw = localStorage.getItem('workoutInProgress'); return raw ? JSON.parse(raw).routineId : null } catch { return null }
  })()
  const inProgressRoutine = inProgressRoutineId ? routines.find(r => r.id === inProgressRoutineId) : null
  const todayRoutine = getTodayRoutine()
  const displayRoutine = completedRoutine || inProgressRoutine || todayRoutine
  const todayDisplayState = completedRoutine ? 'completed' : inProgressRoutine ? 'inprogress' : todayRoutine ? 'upcoming' : 'rest'

  // Readiness & Daily state calculations
  const recoveryScore = recovery?.score != null ? Math.round(recovery.score) : null
  const recoveryColor = recoveryScore == null
    ? 'var(--gray-500)'
    : recoveryScore >= 75
      ? 'var(--green)'
      : recoveryScore >= 50
        ? 'var(--gold)'
        : 'var(--red)'

  const consistencyScore = consistency?.score != null ? Math.round(consistency.score) : 0
  const workoutsThisWeek = consistency?.workouts_this_week ?? weekCalendar.filter(d => d.hasWorkout).length

  const calPct = nutritionToday?.percentage?.calories != null
    ? Math.min(100, Math.round(nutritionToday.percentage.calories))
    : nutritionToday?.calories_pct != null
      ? Math.min(100, Math.round(nutritionToday.calories_pct))
      : 0
  const consumedCalories = Math.round(
    nutritionToday?.consumed?.calories ??
    nutritionToday?.current?.calories ??
    nutritionToday?.total_calories ??
    0
  )

  // Formatted date header
  const todayFormatted = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(new Date())

  const firstName = (user?.full_name || user?.username || 'Atleta').split(' ')[0]

  // Dynamic AI Micro-Insight for Hero Card
  const getCoachMicroInsight = () => {
    if (todayDisplayState === 'completed') {
      return 'Sesión completada. Prioriza proteína post-entreno e hidratación para optimizar tu recuperación.'
    }
    if (recoveryScore != null && recoveryScore < 55) {
      return `Recuperación al ${recoveryScore}%. FitCoach sugiere moderar a RPE 7-8 hoy y priorizar técnica.`
    }
    if (recoveryScore != null && recoveryScore >= 80 && displayRoutine) {
      return `Recuperación óptima (${recoveryScore}%). Día ideal para buscar sobrecarga progresiva en tu primer ejercicio.`
    }
    if (displayRoutine) {
      return 'Mantén descansos controlados (90-120s) y registra cada serie para ajustar cargas con FitCoach IA.'
    }
    return 'Día libre o sin rutina asignada. Aprovecha para movilidad activa o pide una rutina a FitCoach IA.'
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
          <span className="app-logo-text">FITWORK</span>
        </div>

        <div className="app-header-actions">
          <button onClick={() => navigateTo('workouts')} className="icon-btn hide-mobile" title="Entrenamientos">
            <Trophy className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('routines')} className="icon-btn hide-mobile" title="Rutinas">
            <Calendar className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('exercises')} className="icon-btn hide-mobile" title="Ejercicios">
            <List className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('nutrition')} className="icon-btn hide-mobile" title="Nutrición">
            <Apple className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('wellness')} className="icon-btn hide-mobile" title="Bienestar">
            <Heart className="w-5 h-5" />
          </button>
          <button onClick={() => navigateTo('coach')} className="icon-btn hide-mobile" title="FitCoach IA" style={{ color: 'var(--gold)' }}>
            <Bot className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{firstName}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={() => loadData({ silent: false })}>
        <main className="main-container">
          {isRefreshing && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              color: 'var(--gray-400)',
              marginBottom: '10px',
            }}>
              <Loader2 className="w-3 h-3 animate-spin" style={{ color: 'var(--gold)' }} />
              Sincronizando...
            </div>
          )}

          {loading ? (
            <div className="loading">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : error ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '48px 0' }}>
              <div className="error">{error}</div>
              <button onClick={() => loadData({ silent: false })} className="btn btn-secondary">
                <RefreshCw className="w-4 h-4" />
                Reintentar
              </button>
            </div>
          ) : (
            <div className="bento-stack">
              {/* 1. Minimalist Greeting & Secondary Quick Pills */}
              <div className="dash-top-bar">
                <div>
                  <p className="dash-eyebrow">{todayFormatted}</p>
                  <h1 className="dash-greeting">Hola, {firstName}</h1>
                </div>

                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: workoutsThisWeek > 0 ? 'var(--gold-tint)' : 'var(--surface-subtle)',
                  border: `1px solid ${workoutsThisWeek > 0 ? 'var(--gold-border)' : 'var(--card-border)'}`,
                  fontSize: 12,
                  fontWeight: 600,
                  color: workoutsThisWeek > 0 ? 'var(--gold)' : 'var(--gray-400)',
                }}>
                  <Flame className="w-3.5 h-3.5" />
                  <span>{workoutsThisWeek} esta sem.</span>
                </div>
              </div>

              {/* Compact Secondary Access Pills (for screens not in mobile bottom nav) */}
              <div className="dash-quick-pills">
                <button onClick={() => navigateTo('wellness')} className="quick-pill">
                  <Heart className="w-3.5 h-3.5" />
                  <span>Bienestar y Sueño</span>
                </button>
                <button onClick={() => navigateTo('exercises')} className="quick-pill">
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Ejercicios ({exercises.length})</span>
                </button>
                <button onClick={() => navigateTo('coach')} className="quick-pill gold-pill">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>FitCoach IA</span>
                </button>
              </div>

              {/* 2. HERO BENTO: "Estado de Hoy + Entrenamiento" */}
              <div className="bento-hero-grid">
                {/* Tarjeta Protagonista: Tu Sesión de Hoy */}
                <div className={`hero-workout-card ${displayRoutine ? 'has-active-routine' : ''}`}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
                      {todayDisplayState === 'completed' ? (
                        <span className="hero-status-badge completed">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Entrenamiento Completado
                        </span>
                      ) : todayDisplayState === 'inprogress' ? (
                        <span className="hero-status-badge inprogress">
                          <Timer className="w-3.5 h-3.5" /> Sesión en Curso
                        </span>
                      ) : todayDisplayState === 'upcoming' ? (
                        <span className="hero-status-badge upcoming">
                          <Zap className="w-3.5 h-3.5" /> Tu Sesión de Hoy
                        </span>
                      ) : (
                        <span className="hero-status-badge rest">
                          <Calendar className="w-3.5 h-3.5" /> Día de Descanso / Libre
                        </span>
                      )}

                      {displayRoutine && (
                        <button
                          onClick={() => navigateTo('routines')}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--gray-400)',
                            fontSize: 12,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                          }}
                        >
                          Cambiar <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {displayRoutine ? (
                      <>
                        <h2 style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 'clamp(26px, 5vw, 32px)',
                          letterSpacing: '1.5px',
                          color: 'var(--white)',
                          lineHeight: 1.05,
                          marginBottom: 4,
                        }}>
                          {displayRoutine.name}
                        </h2>
                        {displayRoutine.description && (
                          <p style={{ fontSize: 13, color: 'var(--gray-400)', marginBottom: 14 }}>
                            {displayRoutine.description}
                          </p>
                        )}

                        {(() => {
                          const dayExs = displayRoutine.schedule?.[getDayOfWeek(new Date())] || []
                          const visible = dayExs.slice(0, 5)
                          const remaining = dayExs.length - visible.length
                          const totalPlannedSets = dayExs.reduce((sum, e) => sum + (parseInt(e.sets) || 0), 0)

                          return (
                            <div style={{ marginTop: 12 }}>
                              <div className="hero-exercise-chips">
                                {visible.map((ex, idx) => (
                                  <div key={idx} className="hero-exercise-chip">
                                    <span>{getExerciseName(ex.exercise_id)}</span>
                                    <span className="chip-sets">{ex.sets}×{ex.reps}</span>
                                  </div>
                                ))}
                                {remaining > 0 && (
                                  <div className="hero-exercise-chip" style={{ color: 'var(--gold)', borderColor: 'var(--gold-border)' }}>
                                    +{remaining} más
                                  </div>
                                )}
                              </div>

                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 14,
                                marginTop: 12,
                                fontSize: 12,
                                color: 'var(--gray-400)',
                              }}>
                                <span>{dayExs.length} ejercicios</span>
                                <span>·</span>
                                <span>{totalPlannedSets} series planificadas</span>
                                {todayWorkout?.duration_minutes ? (
                                  <>
                                    <span>·</span>
                                    <span style={{ color: 'var(--green)', fontWeight: 600 }}>
                                      {formatDuration(todayWorkout.duration_minutes)}
                                    </span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          )
                        })()}
                      </>
                    ) : (
                      <div style={{ padding: '8px 0' }}>
                        <h2 style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 26,
                          letterSpacing: '1.2px',
                          color: 'var(--white)',
                          marginBottom: 4,
                        }}>
                          SIN RUTINA PROGRAMADA HOY
                        </h2>
                        <p style={{ fontSize: 13, color: 'var(--gray-400)' }}>
                          Puedes iniciar un entrenamiento libre o configurar tu planificación semanal.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* AI Micro-Insight + Primary Action */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div onClick={() => navigateTo('coach')} className="hero-ai-nudge" title="Hablar con FitCoach IA">
                      <Sparkles className="w-4 h-4" style={{ color: 'var(--gold)', flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{getCoachMicroInsight()}</span>
                      <ChevronRight className="w-4 h-4" style={{ color: 'var(--gray-500)', flexShrink: 0 }} />
                    </div>

                    {todayDisplayState === 'completed' ? (
                      <button onClick={() => navigateTo('workouts')} className="btn btn-secondary btn-full">
                        <ArrowUpRight className="w-4 h-4" />
                        Ver resumen de hoy
                      </button>
                    ) : todayDisplayState === 'inprogress' ? (
                      <button onClick={() => navigateTo('workouts')} className="btn btn-full">
                        <Play className="w-4 h-4" fill="currentColor" />
                        Continuar entrenamiento
                      </button>
                    ) : displayRoutine ? (
                      <button onClick={() => navigateTo('workouts')} className="btn btn-full">
                        <Play className="w-4 h-4" fill="currentColor" />
                        Iniciar entrenamiento
                      </button>
                    ) : (
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button onClick={() => navigateTo('workouts')} className="btn" style={{ flex: 1 }}>
                          <Play className="w-4 h-4" fill="currentColor" />
                          Entreno libre
                        </button>
                        <button onClick={() => navigateTo('routines')} className="btn btn-secondary" style={{ flex: 1 }}>
                          Configurar rutina
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tarjeta "Estado de Hoy" + Ritmo Semanal Integrado */}
                <div className="today-state-card">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{
                        fontSize: 12,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '1px',
                        color: 'var(--gray-400)',
                      }}>
                        Estado de Hoy
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--gray-500)' }}>Toque para detallar</span>
                    </div>

                    <div className="state-rings-grid">
                      {/* 1. Readiness / Recuperación */}
                      <div onClick={() => navigateTo('wellness')} className="state-ring-item">
                        <ScoreRing
                          value={recoveryScore ?? 0}
                          size={54}
                          strokeWidth={5}
                          color={recoveryColor}
                        >
                          {recoveryScore != null ? `${recoveryScore}%` : '—'}
                        </ScoreRing>
                        <span className="state-ring-label">Recuperación</span>
                        <span className="state-ring-sub">
                          {recoveryScore == null
                            ? 'Registrar hoy'
                            : recoveryScore >= 75
                              ? 'Óptima'
                              : recoveryScore >= 50
                                ? 'Moderada'
                                : 'Baja'}
                        </span>
                      </div>

                      {/* 2. Consistencia Semanal */}
                      <div onClick={() => navigateTo('wellness')} className="state-ring-item">
                        <ScoreRing
                          value={consistencyScore}
                          size={54}
                          strokeWidth={5}
                          color="var(--gold)"
                        >
                          {consistencyScore}
                        </ScoreRing>
                        <span className="state-ring-label">Consistencia</span>
                        <span className="state-ring-sub">
                          {workoutsThisWeek} {workoutsThisWeek === 1 ? 'sesión' : 'sesiones'}
                        </span>
                      </div>

                      {/* 3. Nutrición Hoy */}
                      <div onClick={() => navigateTo('nutrition')} className="state-ring-item">
                        <ScoreRing
                          value={calPct}
                          size={54}
                          strokeWidth={5}
                          color="#38bdf8"
                        >
                          {calPct > 0 ? `${calPct}%` : <Apple className="w-4 h-4" style={{ color: '#38bdf8' }} />}
                        </ScoreRing>
                        <span className="state-ring-label">Nutrición</span>
                        <span className="state-ring-sub">
                          {consumedCalories > 0 ? `${consumedCalories} kcal` : 'Registrar'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Ritmo Semanal Compacto Integrado */}
                  <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
                        Tu Semana
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: 'var(--gray-400)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} /> Hecho
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold)', opacity: 0.7 }} /> Plan
                        </span>
                      </div>
                    </div>

                    <div className="calendar-grid">
                      {weekCalendar.map((day, idx) => (
                        <div key={idx} className={`calendar-day ${day.isToday ? 'today' : ''}`}>
                          <p className="calendar-day-label">{day.label.substring(0, 2)}</p>
                          <p className="calendar-day-number">{day.date.getDate()}</p>
                          <div className="calendar-dots">
                            {day.hasWorkout && <div className="calendar-dot workout" />}
                            {day.hasRoutine && !day.hasWorkout && <div className="calendar-dot pending" />}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. BENTO KPI STRIP (2x2 en móvil, 4 columnas en escritorio) */}
              <div className="bento-kpi-grid">
                <div className="bento-kpi-tile" onClick={() => navigateTo('workouts')} style={{ cursor: 'pointer' }}>
                  <div className="bento-kpi-top">
                    <span>Sesiones</span>
                    <Activity className="w-4 h-4" />
                  </div>
                  <div className="bento-kpi-val">{stats.totalWorkouts}</div>
                  <div className="bento-kpi-foot">Historial total</div>
                </div>

                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top">
                    <span>Series</span>
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="bento-kpi-val">{stats.totalSets}</div>
                  <div className="bento-kpi-foot">Series completadas</div>
                </div>

                <div className="bento-kpi-tile">
                  <div className="bento-kpi-top">
                    <span>Tiempo Activo</span>
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="bento-kpi-val">{formatDuration(stats.totalDuration)}</div>
                  <div className="bento-kpi-foot">Tiempo entrenado</div>
                </div>

                <div className="bento-kpi-tile" onClick={() => navigateTo('workouts')} style={{ cursor: 'pointer' }}>
                  <div className="bento-kpi-top">
                    <span>Última Sesión</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <div className="bento-kpi-val" style={{ fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {lastWorkout ? (lastWorkout.routine?.name || 'Entrenamiento') : 'Sin registros'}
                  </div>
                  <div className="bento-kpi-foot">
                    {lastWorkout ? `${formatDate(lastWorkout.date)} · ${lastWorkout.total_sets || 0} series` : 'Inicia hoy'}
                  </div>
                </div>
              </div>

              {/* 4. MAPA MUSCULAR & RÉCORDS (1 columna en móvil, 2 en escritorio) */}
              <div className="grid-2">
                {/* Impacto Muscular */}
                <div className="card dash-compact-card">
                  <div className="dash-card-head">
                    <div className="card-title" style={{ margin: 0 }}>
                      <Zap className="w-4 h-4" />
                      IMPACTO MUSCULAR
                    </div>
                    <div className="seg-control">
                      {[7, 14, 30].map(d => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => handleMuscleMapPeriod(d)}
                          className={`seg-btn${muscleMapDays === d ? ' active' : ''}`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>

                  {loadingMuscle ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gold)' }} />
                    </div>
                  ) : muscleMap.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {muscleMap.slice(0, 6).map(entry => {
                        const maxVol = muscleMap[0].volume_kg || 1
                        const pct = Math.max(4, Math.round(((entry.volume_kg || 0) / maxVol) * 100))
                        const color = INTENSITY_COLORS[entry.intensity] || 'var(--gold)'
                        return (
                          <div key={entry.muscle_group}>
                            <div className="muscle-row-head">
                              <span className="muscle-row-name">{entry.muscle_group}</span>
                              <span className="muscle-row-meta">
                                {entry.sets_count} ser · {Math.round(entry.volume_kg || 0).toLocaleString('es-ES')} kg
                              </span>
                            </div>
                            <div style={{ height: 6, background: 'var(--gray-800)', borderRadius: 99, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.6s ease' }} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="empty" style={{ padding: '20px 8px', fontSize: 13, color: 'var(--gray-400)' }}>
                      Sin series registradas en los últimos {muscleMapDays} días.
                    </p>
                  )}

                  <button type="button" onClick={() => navigateTo('muscle_map')} className="card-cta">
                    <Activity className="w-4 h-4" />
                    Ver mapa muscular completo
                    <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto' }} />
                  </button>
                </div>

                {/* Récords Personales */}
                <div className="card dash-compact-card">
                  <div className="dash-card-head">
                    <div className="card-title" style={{ margin: 0 }}>
                      <Medal className="w-4 h-4" />
                      RÉCORDS PERSONALES
                    </div>
                    {workouts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => navigateTo('workouts')}
                        className="link"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12 }}
                      >
                        Historial <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {getPersonalRecords().length > 0 ? (
                    <div className="pr-list">
                      {getPersonalRecords().slice(0, 5).map((pr, idx) => (
                        <div key={idx} className="pr-row">
                          <span className="pr-rank">{idx + 1}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p className="pr-name">{pr.exerciseName}</p>
                            <p className="pr-date">{pr.date ? formatDate(pr.date) : ''}</p>
                          </div>
                          <div className="pr-weight">
                            <span className="pr-value">{pr.maxWeight}</span>
                            <span className="pr-unit">kg</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="empty" style={{ padding: '20px 8px', fontSize: 13, color: 'var(--gray-400)' }}>
                      Completa tus entrenamientos para desbloquear tus récords de fuerza.
                    </p>
                  )}

                  {consistency?.breakdown && (
                    <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--card-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--gray-400)', marginBottom: 10 }}>
                        Balance de Consistencia
                      </div>
                      <MiniBar label="Frecuencia semanal" value={consistency.breakdown.frequency || 0} />
                      <MiniBar label="Intensidad (RPE)" value={consistency.breakdown.intensity || 0} />
                      <MiniBar label="Variedad muscular" value={consistency.breakdown.variety || 0} />
                    </div>
                  )}
                </div>
              </div>
              <div className="grid-2">
                {/* Mapa Muscular */}
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div className="card-title" style={{ margin: 0 }}>
                      <Zap className="w-4 h-4" />
                      IMPACTO MUSCULAR
                    </div>
                    <div style={{ display: 'flex', gap: 4, background: 'var(--surface-subtle)', padding: 3, borderRadius: 999, border: '1px solid var(--card-border)' }}>
                      {[7, 14, 30].map(d => (
                        <button
                          key={d}
                          onClick={() => handleMuscleMapPeriod(d)}
                          style={{
                            padding: '3px 10px',
                            fontSize: 11,
                            fontWeight: 600,
                            borderRadius: 999,
                            border: 'none',
                            background: muscleMapDays === d ? 'var(--gold)' : 'transparent',
                            color: muscleMapDays === d ? 'var(--btn-text)' : 'var(--gray-400)',
                            cursor: 'pointer',
                            transition: 'all var(--transition)',
                          }}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>

                  {loadingMuscle ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gold)' }} />
                    </div>
                  ) : muscleMap.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {muscleMap.slice(0, 6).map(entry => {
                        const maxVol = muscleMap[0].volume_kg || 1
                        const pct = Math.round((entry.volume_kg / maxVol) * 100)
                        const color = INTENSITY_COLORS[entry.intensity] || 'var(--gold)'
                        return (
                          <div key={entry.muscle_group}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, marginBottom: 5 }}>
                              <span style={{ color: 'var(--white)', fontWeight: 500, textTransform: 'capitalize' }}>
                                {entry.muscle_group}
                              </span>
                              <span style={{ color: 'var(--gray-400)', fontSize: 11.5, fontVariantNumeric: 'tabular-nums' }}>
                                {entry.sets_count} series · {entry.volume_kg.toLocaleString()} kg
                              </span>
                            </div>
                            <div style={{ height: 6, background: 'var(--gray-800)', borderRadius: 99, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.6s ease' }} />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="empty" style={{ padding: '28px 12px', fontSize: 13, color: 'var(--gray-400)' }}>
                      Sin series registradas en los últimos {muscleMapDays} días.
                    </p>
                  )}
                </div>

                {/* Récords Personales (PRs) o Desglose de Consistencia */}
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <div className="card-title" style={{ margin: 0 }}>
                      <Medal className="w-4 h-4" />
                      RÉCORDS PERSONALES
                    </div>
                    {workouts.length > 0 && (
                      <button
                        onClick={() => navigateTo('workouts')}
                        className="link"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12 }}
                      >
                        Historial <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {getPersonalRecords().length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                      {getPersonalRecords().slice(0, 4).map((pr, idx) => (
                        <div key={idx} className="pr-card">
                          <p className="pr-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {pr.exerciseName}
                          </p>
                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 8 }}>
                            <div>
                              <span className="pr-value">{pr.maxWeight}</span>
                              <span className="pr-unit" style={{ marginLeft: 3 }}>kg</span>
                            </div>
                            <span className="pr-date">{formatDate(pr.date)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="empty" style={{ padding: '28px 12px', fontSize: 13, color: 'var(--gray-400)' }}>
                      Completa tus entrenamientos para desbloquear tus récords de fuerza.
                    </p>
                  )}

                  {consistency?.breakdown && (
                    <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--card-border)' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--gray-400)', marginBottom: 10 }}>
                        Balance de Consistencia
                      </div>
                      <MiniBar label="Frecuencia semanal" value={consistency.breakdown.frequency || 0} />
                      <MiniBar label="Intensidad (RPE)" value={consistency.breakdown.intensity || 0} />
                      <MiniBar label="Variedad muscular" value={consistency.breakdown.variety || 0} />
                    </div>
                  )}
                </div>
              </div>

              {/* 5. RENDIMIENTO Y PROGRESO (Gráfica Unificada con Selector Minimalista) */}
              {workouts.length > 0 && (
                <div className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                    <div className="card-title" style={{ margin: 0 }}>
                      <TrendingUp className="w-4 h-4" />
                      EVOLUCIÓN DE RENDIMIENTO
                    </div>

                    <div style={{ display: 'flex', gap: 4, background: 'var(--surface-subtle)', padding: 3, borderRadius: 999, border: '1px solid var(--card-border)' }}>
                      <button
                        onClick={() => setAnalyticsTab('volume')}
                        style={{
                          padding: '4px 12px',
                          fontSize: 11.5,
                          fontWeight: 600,
                          borderRadius: 999,
                          border: 'none',
                          background: analyticsTab === 'volume' ? 'var(--gold)' : 'transparent',
                          color: analyticsTab === 'volume' ? 'var(--btn-text)' : 'var(--gray-400)',
                          cursor: 'pointer',
                          transition: 'all var(--transition)',
                        }}
                      >
                        Volumen Semanal
                      </button>
                      <button
                        onClick={() => setAnalyticsTab('progress')}
                        style={{
                          padding: '4px 12px',
                          fontSize: 11.5,
                          fontWeight: 600,
                          borderRadius: 999,
                          border: 'none',
                          background: analyticsTab === 'progress' ? 'var(--gold)' : 'transparent',
                          color: analyticsTab === 'progress' ? 'var(--btn-text)' : 'var(--gray-400)',
                          cursor: 'pointer',
                          transition: 'all var(--transition)',
                        }}
                      >
                        Por Ejercicio
                      </button>
                    </div>
                  </div>

                  {analyticsTab === 'volume' ? (
                    getWeeklyVolumeData().length > 0 ? (
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={getWeeklyVolumeData()}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                            <XAxis dataKey="week" tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} width={45} />
                            <Tooltip
                              formatter={(value) => [`${value.toLocaleString()} kg`, 'Volumen total']}
                              contentStyle={{
                                backgroundColor: 'var(--gray-900)',
                                border: '1px solid var(--card-border-hover)',
                                borderRadius: '12px',
                                color: 'var(--white)',
                                fontSize: '12px',
                              }}
                            />
                            <Bar dataKey="volume" fill="var(--gold)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="empty">Registra más sesiones para visualizar tu volumen semanal.</p>
                    )
                  ) : (
                    (() => {
                      const exerciseHistory = {}
                      workouts.forEach(w => {
                        w.exercises?.forEach(ex => {
                          const id = ex.exercise_id || ex.exercise?.id
                          if (!exerciseHistory[id]) {
                            exerciseHistory[id] = { id, name: ex.exercise?.name || getExerciseName(id), count: 0 }
                          }
                          exerciseHistory[id].count++
                        })
                      })
                      const topExercises = Object.values(exerciseHistory).sort((a, b) => b.count - a.count).slice(0, 3)
                      const validCharts = topExercises.filter(ex => getExerciseProgressData(ex.id).length >= 2)

                      if (validCharts.length === 0) {
                        return <p className="empty" style={{ padding: '24px 0', fontSize: 13, color: 'var(--gray-400)' }}>Repite ejercicios en distintas sesiones para graficar tu curva de fuerza.</p>
                      }

                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                          {validCharts.map(ex => {
                            const data = getExerciseProgressData(ex.id)
                            return (
                              <div key={ex.id} className="exercise-progress">
                                <p className="exercise-name" style={{ fontSize: 13, color: 'var(--gray-300)', marginBottom: 8 }}>{ex.name}</p>
                                <div style={{ height: '170px' }}>
                                  <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={data}>
                                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                                      <XAxis dataKey="date" tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                                      <YAxis tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} domain={['dataMin - 5', 'dataMax + 5']} width={40} />
                                      <Tooltip
                                        formatter={(value) => [`${value} kg`, 'Peso máx.']}
                                        contentStyle={{
                                          backgroundColor: 'var(--gray-900)',
                                          border: '1px solid var(--card-border-hover)',
                                          borderRadius: '12px',
                                          color: 'var(--white)',
                                          fontSize: '12px',
                                        }}
                                      />
                                      <Line type="monotone" dataKey="weight" stroke="var(--gold)" strokeWidth={2.5} dot={{ fill: 'var(--gold)', r: 3.5 }} activeDot={{ r: 5, fill: 'var(--white)' }} />
                                    </LineChart>
                                  </ResponsiveContainer>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )
                    })()
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </PullToRefresh>
    </div>
  )
}
