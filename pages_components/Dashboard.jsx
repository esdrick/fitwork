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
  Plus,
  RotateCcw,
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import ExtraWorkoutModal, { getActivityIcon } from '@/components/ExtraWorkoutModal'
import {
  DEFAULT_WEIGHT_KG,
  isExtraWorkout,
  getWorkoutCalories,
  getWorkoutDisplayTitle,
} from '@/lib/calories'
import {
  getWeeklyRoutineQueue,
  getWorkoutSessionDay,
} from '@/lib/routineQueue'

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
  const [extraModalOpen, setExtraModalOpen] = useState(false)
  const [showAllHeroEx, setShowAllHeroEx] = useState(false)

  const [activeRoutineId, setActiveRoutineId] = useState(() => {
    const stored = localStorage.getItem('activeRoutineId')
    return stored ? parseInt(stored) : null
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const resetScroll = () => {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
    resetScroll()
    const raf = requestAnimationFrame(resetScroll)
    return () => cancelAnimationFrame(raf)
  }, [])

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

    const handleWorkoutEvent = () => {
      loadData({ silent: true })
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('fitwork-workout-updated', handleWorkoutEvent)
      return () => window.removeEventListener('fitwork-workout-updated', handleWorkoutEvent)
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
  const userWeightKg = parseFloat(user?.weight_kg) > 0 ? parseFloat(user.weight_kg) : DEFAULT_WEIGHT_KG
  const todayStr = new Date().toDateString()
  const todayWorkoutsAll = workouts.filter(w => new Date(w.date).toDateString() === todayStr)
  const todayWorkout = todayWorkoutsAll.find(w => !isExtraWorkout(w))
  const todayExtraWorkouts = todayWorkoutsAll.filter(w => isExtraWorkout(w))
  const todayBurnedCalories = todayWorkoutsAll.reduce((sum, w) => sum + getWorkoutCalories(w, userWeightKg), 0)
  const todayActiveMinutes = todayWorkoutsAll.reduce((sum, w) => sum + (Number(w.duration_minutes) || 0), 0)

  const activeRoutine = activeRoutineId ? routines.find(r => r.id === parseInt(activeRoutineId)) : null
  const completedRoutine = todayWorkout ? routines.find(r => r.id === todayWorkout.routine_id) : null
  const inProgressRoutineId = (() => {
    try { const raw = localStorage.getItem('workoutInProgress'); return raw ? JSON.parse(raw).routineId : null } catch { return null }
  })()
  const inProgressRoutine = inProgressRoutineId ? routines.find(r => r.id === inProgressRoutineId) : null
  const todayRoutine = getTodayRoutine()
  const todayDisplayState = completedRoutine ? 'completed' : inProgressRoutine ? 'inprogress' : todayRoutine ? 'upcoming' : 'rest'
  const displayRoutine = completedRoutine || inProgressRoutine || todayRoutine || activeRoutine

  const routineQueueStatus = getWeeklyRoutineQueue(activeRoutine || displayRoutine, workouts)
  const completedSessionDay = todayWorkout ? getWorkoutSessionDay(todayWorkout, displayRoutine || activeRoutine) : null
  const nextQueuedSession = routineQueueStatus.nextQueuedSession
  const todayDisplacedSession = routineQueueStatus.todayDisplacedSession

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

  const getCoachMicroInsight = () => {
    if (todayDisplayState === 'completed') {
      if (completedSessionDay && completedSessionDay !== getDayOfWeek(new Date())) {
        return `Completaste la sesión de ${getDayLabel(completedSessionDay)}. Tu sesión de ${getDayLabel(getDayOfWeek(new Date()))} quedó guardada en cola para el próximo entrenamiento.`
      }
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
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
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
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{firstName}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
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
                  <span>Bienestar</span>
                </button>
                <button onClick={() => navigateTo('exercises')} className="quick-pill">
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Ejercicios</span>
                </button>
                <button onClick={() => navigateTo('coach')} className="quick-pill gold-pill">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>FitCoach</span>
                </button>
              </div>

              {/* 2. HERO BENTO: "Estado de Hoy + Entrenamiento" */}
              <div className="bento-hero-grid">
                {/* Tarjeta Protagonista: Tu Sesión de Hoy */}
                <div className={`hero-workout-card ${displayRoutine ? 'has-active-routine' : ''}`}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
                      {todayDisplayState === 'completed' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="hero-status-badge completed">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Entrenamiento Completado
                          </span>
                          {completedSessionDay && completedSessionDay !== getDayOfWeek(new Date()) && (
                            <span style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: 'var(--gold-tint)',
                              border: '1px solid var(--gold-border)',
                              color: 'var(--gold)',
                              letterSpacing: '0.4px'
                            }}>
                              SESIÓN DE {getDayLabel(completedSessionDay).toUpperCase()}
                            </span>
                          )}
                        </div>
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
                          fontSize: 'clamp(20px, 5vw, 24px)',
                          fontWeight: 700,
                          letterSpacing: '-0.4px',
                          color: 'var(--white)',
                          lineHeight: 1.2,
                          marginBottom: 6,
                        }}>
                          {displayRoutine.name}
                        </h2>

                        {(() => {
                          const effectiveRoutineDay = (todayDisplayState === 'completed' && completedSessionDay)
                            ? completedSessionDay
                            : getDayOfWeek(new Date())
                          const dayExs = displayRoutine.schedule?.[effectiveRoutineDay] || []
                          const visible = showAllHeroEx ? dayExs : dayExs.slice(0, 4)
                          const remaining = dayExs.length - visible.length
                          const totalPlannedSets = dayExs.reduce((sum, e) => sum + (parseInt(e.sets) || 0), 0)

                          return (
                            <div>
                              <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                fontSize: 12.5,
                                color: 'var(--gray-400)',
                                marginBottom: dayExs.length > 0 ? 14 : 0,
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

                              {dayExs.length > 0 && (
                                <div style={{
                                  borderTop: '1px solid var(--separator)',
                                  borderBottom: '1px solid var(--separator)',
                                }}>
                                  {visible.map((ex, idx) => (
                                    <div
                                      key={idx}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 12,
                                        padding: '10px 2px',
                                        borderBottom: idx < visible.length - 1 || remaining > 0 || (showAllHeroEx && dayExs.length > 4)
                                          ? '1px solid var(--separator)'
                                          : 'none',
                                      }}
                                    >
                                      <span style={{
                                        fontSize: 13.5,
                                        fontWeight: 500,
                                        color: 'var(--white)',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}>
                                        {getExerciseName(ex.exercise_id)}
                                      </span>
                                      <span style={{
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        color: 'var(--gray-400)',
                                        fontVariantNumeric: 'tabular-nums',
                                        flexShrink: 0,
                                      }}>
                                        {ex.sets}×{ex.reps}
                                      </span>
                                    </div>
                                  ))}

                                  {dayExs.length > 4 && (
                                    <button
                                      type="button"
                                      onClick={() => setShowAllHeroEx(v => !v)}
                                      style={{
                                        width: '100%',
                                        background: 'transparent',
                                        border: 'none',
                                        padding: '9px 2px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 4,
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        color: 'var(--gold)',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      {showAllHeroEx ? 'Ver menos' : `Ver ${remaining} ejercicios más`}
                                      <ChevronRight
                                        className="w-3.5 h-3.5"
                                        style={{ transform: showAllHeroEx ? 'rotate(-90deg)' : 'rotate(90deg)', transition: 'transform 0.2s' }}
                                      />
                                    </button>
                                  )}
                                </div>
                              )}

                              {todayDisplayState === 'completed' && nextQueuedSession && (
                                <div style={{
                                  marginTop: 14,
                                  padding: '12px 14px',
                                  borderRadius: 12,
                                  background: 'linear-gradient(135deg, rgba(var(--gold-rgb), 0.08) 0%, rgba(20,20,20,0.6) 100%)',
                                  border: '1px solid var(--gold-border)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 8,
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      <span style={{
                                        fontSize: 9.5,
                                        fontWeight: 700,
                                        padding: '2px 7px',
                                        borderRadius: 4,
                                        background: 'var(--gold-tint)',
                                        color: 'var(--gold)',
                                        border: '1px solid var(--gold-border)',
                                        letterSpacing: '0.4px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                      }}>
                                        <RotateCcw className="w-2.5 h-2.5" />
                                        EN COLA
                                      </span>
                                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--white)' }}>
                                        {nextQueuedSession.label}
                                      </span>
                                    </div>
                                    <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>
                                      {nextQueuedSession.exerciseCount} ejerc.
                                    </span>
                                  </div>

                                  {(() => {
                                    const exList = nextQueuedSession.plannedExercises || []
                                    const preview = exList.slice(0, 3)
                                    const remainingCount = exList.length - preview.length
                                    return (
                                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                                        {preview.map((pe, idx) => (
                                          <span key={idx} style={{
                                            fontSize: 11,
                                            padding: '3px 7px',
                                            borderRadius: 6,
                                            background: 'var(--surface-subtle)',
                                            border: '1px solid var(--card-border)',
                                            color: 'var(--gray-300)'
                                          }}>
                                            {getExerciseName(pe.exercise_id)}
                                          </span>
                                        ))}
                                        {remainingCount > 0 && (
                                          <span style={{ fontSize: 10.5, color: 'var(--gray-400)', fontWeight: 600, padding: '2px 4px' }}>
                                            +{remainingCount} más
                                          </span>
                                        )}
                                      </div>
                                    )
                                  })()}

                                  <div style={{ fontSize: 11, color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 6, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                    <Sparkles className="w-3 h-3" style={{ color: 'var(--gold)', flexShrink: 0 }} />
                                    <span>Disponible para tu próxima sesión</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })()}
                      </>
                    ) : (
                      <div style={{ padding: '8px 0' }}>
                        <h2 style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 22,
                          fontWeight: 700,
                          letterSpacing: '-0.3px',
                          color: 'var(--white)',
                          marginBottom: 4,
                        }}>
                          Sin rutina programada hoy
                        </h2>
                        <p style={{ fontSize: 13, color: 'var(--gray-400)' }}>
                          Puedes iniciar un entrenamiento libre o configurar tu planificación semanal.
                        </p>
                      </div>
                    )}
                    {/* Actividades extra registradas hoy */}
                    {todayExtraWorkouts.length > 0 && (
                      <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {todayExtraWorkouts.map(ew => {
                          const kcal = getWorkoutCalories(ew, userWeightKg)
                          return (
                            <div
                              key={ew.id}
                              onClick={() => navigateTo('workouts')}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '5px 10px',
                                borderRadius: 999,
                                background: 'var(--gold-tint)',
                                border: '1px solid var(--gold-border)',
                                fontSize: 11.5,
                                fontWeight: 600,
                                color: 'var(--white)',
                                cursor: 'pointer',
                              }}
                            >
                              <span style={{ color: 'var(--gold)', display: 'flex' }}>
                                {getActivityIcon(ew.activity_type, 13)}
                              </span>
                              <span>{getWorkoutDisplayTitle(ew, routines)}</span>
                              <span style={{ color: 'var(--gray-400)' }}>{ew.duration_minutes}m</span>
                              {kcal > 0 && <span style={{ color: 'var(--gold)' }}>· {kcal} kcal</span>}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* AI Micro-Insight + Primary Action */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div onClick={() => navigateTo('coach')} className="hero-ai-nudge" title="Hablar con FitCoach IA">
                      <Sparkles className="w-4 h-4" style={{ color: 'var(--gold)', flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{getCoachMicroInsight()}</span>
                      <ChevronRight className="w-4 h-4" style={{ color: 'var(--gray-500)', flexShrink: 0 }} />
                    </div>

                    {todayDisplayState === 'completed' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => navigateTo('workouts')} className="btn btn-secondary" style={{ flex: 1 }}>
                          <ArrowUpRight className="w-4 h-4" />
                          Ver resumen
                        </button>
                        <button onClick={() => setExtraModalOpen(true)} className="btn" style={{ flex: 1 }}>
                          <Plus className="w-4 h-4" />
                          Actividad extra
                        </button>
                      </div>
                    ) : todayDisplayState === 'inprogress' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => navigateTo('workouts')} className="btn" style={{ flex: 1 }}>
                          <Play className="w-4 h-4" fill="currentColor" />
                          Continuar
                        </button>
                        <button onClick={() => setExtraModalOpen(true)} className="btn btn-secondary" style={{ flex: '0 0 auto', padding: '0 14px' }} title="Registrar actividad extra">
                          <Plus className="w-4 h-4" /> Extra
                        </button>
                      </div>
                    ) : displayRoutine ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => navigateTo('workouts')} className="btn" style={{ flex: 1 }}>
                          <Play className="w-4 h-4" fill="currentColor" />
                          Iniciar entrenamiento
                        </button>
                        <button onClick={() => setExtraModalOpen(true)} className="btn btn-secondary" style={{ flex: '0 0 auto', padding: '0 14px' }} title="Registrar actividad extra">
                          <Plus className="w-4 h-4" /> Extra
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={() => setExtraModalOpen(true)} className="btn" style={{ flex: 1 }}>
                          <Plus className="w-4 h-4" />
                          Actividad extra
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
                        fontSize: 11.5,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.3px',
                        color: 'var(--gray-400)',
                      }}>
                        Estado de hoy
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

                    {todayBurnedCalories > 0 && (
                      <div
                        onClick={() => navigateTo('workouts')}
                        style={{
                          marginTop: 12,
                          padding: '8px 12px',
                          borderRadius: 10,
                          background: 'var(--gold-tint)',
                          border: '1px solid var(--gold-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 12,
                          cursor: 'pointer',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--white)', fontWeight: 600 }}>
                          <Flame className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
                          Quemado hoy
                        </span>
                        <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
                          {todayBurnedCalories} kcal · {todayActiveMinutes} min
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Ritmo Semanal Compacto Integrado */}
                  <div style={{ borderTop: '1px solid var(--card-border)', paddingTop: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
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
              <div className="dash-split-grid">
                {/* Impacto Muscular */}
                <div className="dash-compact-card">
                  <div className="dash-card-head">
                    <div className="card-title" style={{ margin: 0 }}>
                      <Zap className="w-4 h-4" />
                      Impacto muscular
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
                <div className="dash-compact-card">
                  <div className="dash-card-head">
                    <div className="card-title" style={{ margin: 0 }}>
                      <Medal className="w-4 h-4" />
                      Récords personales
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
                      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.3px', color: 'var(--gray-400)', marginBottom: 10 }}>
                        Balance de consistencia
                      </div>
                      <MiniBar label="Frecuencia semanal" value={consistency.breakdown.frequency || 0} />
                      <MiniBar label="Intensidad (RPE)" value={consistency.breakdown.intensity || 0} />
                      <MiniBar label="Variedad muscular" value={consistency.breakdown.variety || 0} />
                    </div>
                  )}
                </div>
              </div>

              {/* 5. RENDIMIENTO Y PROGRESO (Gráfica Unificada con Tabs Subrayados) */}
              {workouts.length > 0 && (
                <div className="dash-section no-border">
                  <div className="card-title" style={{ marginBottom: 8 }}>
                    <TrendingUp className="w-4 h-4" />
                    Evolución de rendimiento
                  </div>

                  <div className="dash-tabs">
                    <button
                      type="button"
                      onClick={() => setAnalyticsTab('volume')}
                      className={`dash-tab-btn${analyticsTab === 'volume' ? ' active' : ''}`}
                    >
                      Volumen Semanal
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsTab('progress')}
                      className={`dash-tab-btn${analyticsTab === 'progress' ? ' active' : ''}`}
                    >
                      Por Ejercicio
                    </button>
                  </div>

                  {analyticsTab === 'volume' ? (
                    getWeeklyVolumeData().length > 0 ? (
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={getWeeklyVolumeData()}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" vertical={false} />
                            <XAxis dataKey="week" tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: '#8e8e99', fontSize: 11 }} axisLine={false} tickLine={false} width={45} />
                            <Tooltip
                              formatter={(value) => [`${value.toLocaleString()} kg`, 'Volumen total']}
                              cursor={{ fill: 'rgba(var(--gold-rgb), 0.08)', radius: 6 }}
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
                                      <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" vertical={false} />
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

      <ExtraWorkoutModal
        isOpen={extraModalOpen}
        onClose={() => setExtraModalOpen(false)}
        onSaved={() => loadData({ silent: false })}
        userId={user?.id}
        weightKg={userWeightKg}
      />
    </div>
  )
}
