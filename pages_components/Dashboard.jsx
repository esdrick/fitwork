'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { motion } from 'framer-motion'
import { LiquidStagger, LiquidStaggerItem } from '@/components/LiquidMotion'
import { SPRING_LIQUID, SPRING_PRESS } from '@/lib/motion'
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
  Sun,
  Moon,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import { updateHealthBarMetrics } from '@/components/HealthCategoryBar'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import HealthActivityRings from '@/components/HealthActivityRings'
import HealthSummaryCard from '@/components/HealthSummaryCard'
import HealthAlertBanner from '@/components/HealthAlertBanner'
import HealthMetricCard from '@/components/HealthMetricCard'
import WorkoutHeatmapCard from '@/components/WorkoutHeatmapCard'
import {
  computeHealthTrends,
  HealthWeeklyAvgBarCard,
  HealthCumulativeComparisonCard,
  HealthLongTermBarCard,
} from '@/components/HealthTrendCharts'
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
import { assignRoutineCovers, DEFAULT_COVER } from '@/utils/routineCovers'

const DAY_ABBR = { monday: 'L', tuesday: 'M', wednesday: 'X', thursday: 'J', friday: 'V', saturday: 'S', sunday: 'D' }

function ScoreRing({ value = 0, size = 56, strokeWidth = 5, color = 'var(--white)', children }) {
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
  const [dismissedWellnessBanner, setDismissedWellnessBanner] = useState(false)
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

  // Retheme the shared floating bottom nav to match the Nike monochrome
  // screen while it's on screen (the nav lives outside this component's
  // tree, in app/page.jsx, so it can't inherit the .nrc-mono CSS vars).
  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  // iOS-style large title: "Inicio" starts big in the scrollable content;
  // past this threshold it's replaced by a small centered title in the
  // sticky top bar, which stays put with the avatar.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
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
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay
    const week = []
    for (let i = 0; i < 7; i++) {
      const date = new Date(today)
      date.setDate(today.getDate() + mondayOffset + i)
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
        isToday: date.toDateString() === today.toDateString(),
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
  const healthTrends = useMemo(
    () => computeHealthTrends(workouts, userWeightKg),
    [workouts, userWeightKg]
  )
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

  // Misma portada oscura que la tarjeta de esta rutina en Rutinas
  // (utils/routineCovers), para que ambas pantallas muestren la misma tarjeta.
  const heroCoverUrl = useMemo(() => {
    if (!displayRoutine) return DEFAULT_COVER
    return assignRoutineCovers([displayRoutine], exercises)[displayRoutine.id] || DEFAULT_COVER
  }, [displayRoutine, exercises])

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
        ? 'var(--amber)'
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

  useEffect(() => {
    updateHealthBarMetrics({
      workoutsThisWeek,
      weeklyTarget: activeRoutine?.days?.length || 4,
      recoveryScore,
      consumedCalories,
      consistencyScore,
    })
  }, [workoutsThisWeek, activeRoutine?.days?.length, recoveryScore, consumedCalories, consistencyScore])

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div className="nrc-large-title-block">
        <div className="nrc-large-title-row">
          <div>
            <h1 className="nrc-page-title">Hola, {firstName}</h1>
            <p className="nrc-page-subtitle" style={{ textTransform: 'capitalize' }}>{todayFormatted}</p>
          </div>
        </div>
      </div>

      <PullToRefresh onRefresh={() => loadData({ silent: false })}>
        <main className="main-container">

          {loading ? (
            <ScreenSkeleton variant="dashboard" />
          ) : error ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '48px 0' }}>
              <div className="error">{error}</div>
              <button onClick={() => loadData({ silent: false })} className="btn btn-secondary">
                <RefreshCw className="w-4 h-4" />
                Reintentar
              </button>
            </div>
          ) : (
            <LiquidStagger className="bento-stack">
              {/* 1. Apple Salud Dismissible Wellness / Activity Banner */}
              <HealthAlertBanner
                visible={!dismissedWellnessBanner && recoveryScore == null}
                tone="amber"
                eyebrow="REGISTRO DE BIENESTAR"
                dateLabel="Hoy"
                icon={Heart}
                title="Registra cómo te sientes hoy"
                description="Añade tu sueño, energía y estrés para calcular tu puntuación de recuperación."
                onDismiss={() => setDismissedWellnessBanner(true)}
                onAction={() => navigateTo('wellness')}
              />

              {/* 2. HERO: Nike Run Club Program Card */}
              <LiquidStaggerItem className="bento-hero-grid">
                {(() => {
                  const effectiveRoutineDay = (todayDisplayState === 'completed' && completedSessionDay)
                    ? completedSessionDay
                    : getDayOfWeek(new Date())
                  const dayExs = displayRoutine?.schedule?.[effectiveRoutineDay] || []
                  const eyebrow = todayDisplayState === 'completed'
                    ? 'COMPLETADO HOY'
                    : todayDisplayState === 'inprogress'
                      ? 'SESIÓN EN CURSO'
                      : todayDisplayState === 'upcoming'
                        ? 'TU SESIÓN DE HOY'
                        : 'DÍA DE DESCANSO'
                  const cardTitle = displayRoutine ? displayRoutine.name : 'SIN RUTINA'
                  const tagLabel = displayRoutine
                    ? (todayDisplayState === 'completed'
                        ? `Completada · ${todayWorkout?.total_sets || 0} series`
                        : `${dayExs.length} ejercicios · ${dayExs.reduce((s, e) => s + (parseInt(e.sets) || 0), 0)} series`)
                    : 'Configura tu planificación semanal'
                  const ctaLabel = todayDisplayState === 'completed'
                    ? 'Ver resumen'
                    : todayDisplayState === 'inprogress'
                      ? 'Continuar'
                      : displayRoutine
                        ? 'Iniciar entrenamiento'
                        : 'Configurar rutina'
                  const handleCta = () => navigateTo(displayRoutine ? 'workouts' : 'routines')
                  return (
                    <div
                      className="nrc-program-card nrc-hero-cover"
                      onClick={(e) => { if (e.target.closest('[data-card-skip]')) return; handleCta() }}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="nrc-hero-cover-bg" style={{ backgroundImage: `url(${heroCoverUrl})` }} />
                      <div className="nrc-hero-cover-gradient" />
                      <div className="nrc-program-card-top nrc-hero-cover-top">
                        <button
                          type="button"
                          data-card-skip="true"
                          className="nrc-program-card-manage-btn nrc-hero-cover-highlight"
                          onClick={(e) => { e.stopPropagation(); navigateTo('routines') }}
                        >
                          <ChevronRight size={13} />
                          Gestionar
                        </button>
                        <span className="nrc-program-card-eyebrow nrc-hero-cover-eyebrow">{eyebrow}</span>
                        <span className="nrc-program-card-title nrc-hero-cover-title">{cardTitle}</span>
                      </div>
                      <div className="nrc-program-card-bottom nrc-hero-cover-bottom">
                        {displayRoutine?.schedule && (
                          <div className="nrc-carousel-day-dots">
                            {DAYS_OF_WEEK.map(d => {
                              const hasEx = (displayRoutine.schedule?.[d.value] || []).length > 0
                              return (
                                <div key={d.value} title={d.label} className={`nrc-carousel-day-dot${hasEx ? ' active' : ''}`}>
                                  {DAY_ABBR[d.value]}
                                </div>
                              )
                            })}
                          </div>
                        )}
                        {displayRoutine?.description && (
                          <p className="nrc-program-card-desc nrc-hero-cover-desc">{displayRoutine.description}</p>
                        )}
                        {todayExtraWorkouts.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 2 }}>
                            {todayExtraWorkouts.map(ew => (
                              <span key={ew.id} className="nrc-tag">
                                {getWorkoutDisplayTitle(ew, routines)} · {ew.duration_minutes}m
                              </span>
                            ))}
                          </div>
                        )}
                        {todayDisplayState === 'completed' && nextQueuedSession && (
                          <span className="nrc-tag">En cola: {nextQueuedSession.label} ({nextQueuedSession.exerciseCount} ejerc.)</span>
                        )}
                        <span className="nrc-tag nrc-hero-cover-ghost">{tagLabel}</span>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleCta() }}
                            className="nrc-pill-btn nrc-hero-cover-cta"
                            style={{ flex: 1 }}
                          >
                            {ctaLabel}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); setExtraModalOpen(true) }}
                            className="nrc-pill-btn secondary nrc-hero-cover-highlight"
                            title="Registrar actividad extra"
                          >
                            <Plus size={16} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })()}

                {/* Tarjeta "Forma física" (Apple Salud pura) + Tarjeta "Tu semana" separada */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {(() => {
                    const weeklyGoal = activeRoutine?.days?.length || 4
                    const movePct = weeklyGoal > 0 ? Math.min(1, workoutsThisWeek / weeklyGoal) : 0
                    const exercisePct = Math.min(1, (calPct || 0) / 100)
                    const wellnessPct = Math.min(1, (recoveryScore ?? consistencyScore ?? 0) / 100)
                    const footerMsg = workoutsThisWeek >= weeklyGoal
                      ? 'Has completado tu objetivo de entrenamientos de esta semana.'
                      : workoutsThisWeek > 0
                        ? 'Tu anillo de Forma física va muy bien para la semana que llevas.'
                        : 'Un buen momento para arrancar tu primera sesión de la semana.'

                    return (
                      <HealthSummaryCard
                        title="Forma física"
                        glow="pink"
                        onClick={() => navigateTo('weekly_summary')}
                        bullets={[
                          { value: `${workoutsThisWeek}/${weeklyGoal}`, unit: 'ENTRENOS', color: 'var(--health-pink)' },
                          { value: consumedCalories > 0 ? consumedCalories.toLocaleString('es-ES') : '0', unit: 'KCAL', color: 'var(--health-green)' },
                          { value: recoveryScore != null ? `${recoveryScore}%` : '– –', unit: 'RECUP.', color: 'var(--health-cyan)' },
                        ]}
                        rightVisual={
                          <HealthActivityRings
                            size={102}
                            showArrows={false}
                            rings={[
                              { key: 'move', value: movePct, color: '#FA2D55', track: 'rgba(250, 45, 85, 0.16)' },
                              { key: 'exercise', value: exercisePct, color: '#92E82A', track: 'rgba(146, 232, 42, 0.18)' },
                              { key: 'stand', value: wellnessPct, color: '#00D4FF', track: 'rgba(0, 212, 255, 0.16)' },
                            ]}
                          />
                        }
                        metrics={[
                          {
                            label: 'Consistencia',
                            value: `${consistencyScore}%`,
                            sub: `${workoutsThisWeek} ${workoutsThisWeek === 1 ? 'sesión' : 'sesiones'}`,
                            onClick: () => navigateTo('wellness'),
                          },
                          {
                            label: 'Quemado hoy',
                            value: `${todayBurnedCalories} kcal`,
                            sub: `${todayActiveMinutes} min activos`,
                            onClick: () => navigateTo('workouts'),
                          },
                        ]}
                        footerText={footerMsg}
                      />
                    )
                  })()}

                  {/* Tarjeta "Esta semana" con mapa de calor estilo GitHub + strip semanal */}
                  <WorkoutHeatmapCard
                    workouts={workouts}
                    weeklyTarget={activeRoutine?.days?.length || 4}
                    defaultWeeks={8}
                    allowExpand={true}
                    title="Esta semana"
                    onHeaderClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                    onNavigateStrength={() => navigateTo('strength')}
                  />

                  {/* Tarjeta "Tu semana" limpia y separada */}
                  <div className="health-summary-card health-glow-none">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                      <h3 className="health-summary-title" style={{ margin: 0 }}>
                        Tu semana
                      </h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--gray-400)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} /> Hecho
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', border: '1px solid var(--gray-400)' }} /> Plan
                        </span>
                      </div>
                    </div>

                    <div className="nrc-week-strip" style={{ marginTop: 0 }}>
                      {weekCalendar.map((day, idx) => (
                        <div key={idx} className={`nrc-week-day${day.isToday ? ' is-today' : ''}`}>
                          <span className="nrc-week-day-letter">{DAY_ABBR[day.dayKey]}</span>
                          <span className="nrc-week-day-num">{day.date.getDate()}</span>
                          <span className={`nrc-week-day-dot${day.hasWorkout ? ' is-workout-done' : day.hasRoutine ? ' is-workout-pending' : ''}`} />
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                      className="card-cta"
                      style={{ marginTop: 12 }}
                    >
                      <BarChart3 className="w-4 h-4" />
                      <span>Ver resumen semanal</span>
                      <ChevronRight className="w-4 h-4" style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
                    </button>
                  </div>
                </div>
              </LiquidStaggerItem>

              {/* 3. MÉTRICAS APPLE SALUD: tarjetas limpias con mini sparklines */}
              <LiquidStaggerItem className="health-metric-stack">
                <HealthMetricCard
                  icon={Activity}
                  category="Sesiones completadas"
                  accentColor="var(--health-orange)"
                  rightMeta="Historial"
                  value={stats.totalWorkouts}
                  unit={stats.totalWorkouts === 1 ? 'sesión' : 'sesiones'}
                  bars={healthTrends.last7Days.map(d => d.value || 15)}
                  onClick={() => navigateTo('workouts')}
                />
                <HealthMetricCard
                  icon={Flame}
                  category="Series totales"
                  accentColor="var(--health-orange)"
                  rightMeta={`${formatDuration(stats.totalDuration)}`}
                  value={stats.totalSets.toLocaleString('es-ES')}
                  unit="series"
                  bars={healthTrends.last7Days.map((d, idx) => d.value || (idx + 2) * 18)}
                  onClick={() => navigateTo('workouts')}
                />
                {(() => {
                  const getLastSessionTitle = () => {
                    if (!lastWorkout) return 'Sin registros'
                    const muscles = []
                    const seen = new Set()
                    for (const item of (lastWorkout.exercises || [])) {
                      const exId = parseInt(item.exercise_id || item.exercise?.id)
                      const mg = item.exercise?.muscle_group || exercises.find(e => e.id === exId)?.muscle_group
                      if (mg && !seen.has(mg)) {
                        seen.add(mg)
                        muscles.push(mg)
                      }
                    }
                    if (muscles.length > 0) {
                      const top = muscles.slice(0, 3)
                      return top.length === 1
                        ? top[0]
                        : `${top.slice(0, -1).join(', ')} y ${top[top.length - 1]}`
                    }
                    return getWorkoutDisplayTitle(lastWorkout, routines)
                  }
                  const lastSubtitle = !lastWorkout
                    ? 'Empieza hoy'
                    : (lastWorkout.total_sets || 0) > 0
                      ? `${lastWorkout.total_sets} series · ${lastWorkout.duration_minutes || 0} min`
                      : `${lastWorkout.duration_minutes || 0} min${lastWorkout.distance_km ? ` · ${lastWorkout.distance_km} km` : ''}`

                  return (
                    <HealthMetricCard
                      icon={Clock}
                      category="Última sesión"
                      accentColor="var(--health-pink)"
                      rightMeta={lastWorkout ? formatDate(lastWorkout.date) : 'Sin datos'}
                      subtitle={lastSubtitle}
                      value={getLastSessionTitle()}
                      onClick={() => navigateTo('workouts')}
                    />
                  )
                })()}
              </LiquidStaggerItem>

              {/* 3B. TENDENCIAS APPLE SALUD: Esta semana & A largo plazo */}
              <LiquidStaggerItem className="health-trends-section">
                <h2 className="health-trends-heading">Esta semana</h2>
                <HealthCumulativeComparisonCard
                  todayIdx={healthTrends.cumulativeMinutes.todayIdx}
                  currentPoints={healthTrends.cumulativeMinutes.currentPoints}
                  averagePoints={healthTrends.cumulativeMinutes.averagePoints}
                  currentTotal={healthTrends.cumulativeMinutes.currentTotal}
                  averageAtToday={healthTrends.cumulativeMinutes.averageAtToday}
                  onClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                />
                <HealthWeeklyAvgBarCard
                  days={healthTrends.last7Days}
                  average={healthTrends.avg7Kcal}
                  onClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                />

                <h2 className="health-trends-heading" style={{ marginTop: 10 }}>A largo plazo</h2>
                <HealthLongTermBarCard
                  currentLabel={healthTrends.longTerm.currentLabel}
                  previousLabel={healthTrends.longTerm.previousLabel}
                  currentValue={healthTrends.longTerm.currentValue}
                  previousValue={healthTrends.longTerm.previousValue}
                  onClick={() => navigateTo('weekly_summary', { weekOffset: 0 })}
                />
              </LiquidStaggerItem>

              {/* 4. MAPA MUSCULAR & RÉCORDS (1 columna en móvil, 2 en escritorio) */}
              <LiquidStaggerItem className="dash-split-grid">
                {/* Impacto Muscular */}
                <div className="dash-compact-card">
                  <div className="dash-card-head">
                    <h3 className="health-summary-title" style={{ margin: 0 }}>
                      Impacto muscular
                    </h3>
                    <div className="seg-control">
                      {[7, 14, 30].map(d => {
                        const isActive = muscleMapDays === d
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleMuscleMapPeriod(d)}
                            className={`seg-btn has-liquid-pill${isActive ? ' active' : ''}`}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="dash-muscle-period-pill"
                                className="liquid-active-pill-accent"
                                transition={SPRING_LIQUID}
                                aria-hidden="true"
                              />
                            )}
                            <span className="seg-btn-label">{d}d</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {loadingMuscle ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gray-400)' }} />
                    </div>
                  ) : muscleMap.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {[...muscleMap].sort((a, b) => (b.total_volume_kg || 0) - (a.total_volume_kg || 0)).slice(0, 6).map((entry, idx, sorted) => {
                        const maxVol = sorted[0].total_volume_kg || 1
                        const pct = Math.max(4, Math.round(((entry.total_volume_kg || 0) / maxVol) * 100))
                        const color = INTENSITY_COLORS[entry.intensity] || 'var(--health-orange)'
                        return (
                          <div key={entry.muscle_group}>
                            <div className="muscle-row-head">
                              <span className="muscle-row-name">{entry.muscle_group}</span>
                              <span className="muscle-row-meta">
                                {entry.total_sets || 0} ser · {Math.round(entry.total_volume_kg || 0).toLocaleString('es-ES')} kg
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
                    <h3 className="health-summary-title" style={{ margin: 0 }}>
                      Récords personales
                    </h3>
                    {workouts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => navigateTo('strength')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 2, background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: 'var(--gray-400)' }}
                      >
                        Ver fuerza <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {getPersonalRecords().length > 0 ? (
                    <div className="pr-list">
                      {getPersonalRecords().slice(0, 5).map((pr, idx) => (
                        <div
                          key={idx}
                          className="pr-row"
                          onClick={() => navigateTo('strength', { exerciseId: pr.exerciseId })}
                          style={{ cursor: 'pointer' }}
                        >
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

                  {consistency?.breakdown && (() => {
                    const freq = Math.max(0, Math.min(100, Math.round(consistency.breakdown.frequency || 0)))
                    const intensity = Math.max(0, Math.min(100, Math.round(consistency.breakdown.intensity || 0)))
                    const variety = Math.max(0, Math.min(100, Math.round(consistency.breakdown.variety || 0)))
                    const hasData = freq > 0 || intensity > 0 || variety > 0
                    return (
                      <div style={{ marginTop: 28, paddingTop: 28, borderTop: '1px solid var(--card-border)' }}>
                        <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.3px', color: 'var(--gray-400)', marginBottom: 8 }}>
                          Balance de consistencia
                        </div>
                        {hasData ? (
                          <div style={{ display: 'flex', justifyContent: 'space-around', textAlign: 'center' }}>
                            {[
                              { label: 'Frecuencia', value: freq, color: 'var(--health-pink)' },
                              { label: 'Intensidad', value: intensity, color: 'var(--health-green)' },
                              { label: 'Variedad', value: variety, color: 'var(--health-cyan)' },
                            ].map(item => (
                              <div key={item.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                                <ScoreRing value={item.value} size={58} strokeWidth={5} color={item.color}>
                                  {item.value}%
                                </ScoreRing>
                                <span style={{ fontSize: 11, color: 'var(--gray-400)' }}>{item.label}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p style={{ fontSize: 12.5, color: 'var(--gray-500)', margin: 0 }}>
                            Entrena esta semana para ver tu balance de frecuencia, intensidad y variedad.
                          </p>
                        )}
                      </div>
                    )
                  })()}
                </div>
              </LiquidStaggerItem>

              {/* 5. RENDIMIENTO Y PROGRESO (Gráfica Unificada con Tabs Subrayados) */}
              {workouts.length > 0 && (
                <LiquidStaggerItem className="dash-section no-border">
                  <h3 className="health-summary-title" style={{ margin: '0 0 12px' }}>
                    Evolución de rendimiento
                  </h3>

                  <div className="dash-tabs">
                    <button
                      type="button"
                      onClick={() => setAnalyticsTab('volume')}
                      className={`dash-tab-btn has-liquid-underline${analyticsTab === 'volume' ? ' active' : ''}`}
                    >
                      Volumen Semanal
                      {analyticsTab === 'volume' && (
                        <motion.span
                          layoutId="dash-analytics-underline"
                          className="liquid-tab-underline"
                          transition={SPRING_LIQUID}
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsTab('progress')}
                      className={`dash-tab-btn has-liquid-underline${analyticsTab === 'progress' ? ' active' : ''}`}
                    >
                      Por Ejercicio
                      {analyticsTab === 'progress' && (
                        <motion.span
                          layoutId="dash-analytics-underline"
                          className="liquid-tab-underline"
                          transition={SPRING_LIQUID}
                        />
                      )}
                    </button>
                  </div>

                  {analyticsTab === 'volume' ? (
                    getWeeklyVolumeData().length > 0 ? (
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height={220}>
                          <BarChart data={getWeeklyVolumeData()}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-subtle)" vertical={false} />
                            <XAxis
                              dataKey="week"
                              tick={{ fill: '#8e8e93', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                              tickFormatter={(val) => {
                                const first = String(val || '').split(' - ')[0]
                                const parts = first.split('-')
                                return parts.length === 3 ? `${parts[2]}/${parts[1]}` : first
                              }}
                            />
                            <YAxis tick={{ fill: '#8e8e93', fontSize: 11 }} axisLine={false} tickLine={false} width={42} />
                            <Tooltip
                              formatter={(value) => [`${value.toLocaleString()} kg`, 'Volumen total']}
                              cursor={{ fill: 'rgba(255, 107, 34, 0.08)', radius: 6 }}
                              contentStyle={{
                                backgroundColor: 'var(--gray-900)',
                                border: '1px solid var(--separator)',
                                borderRadius: '14px',
                                color: 'var(--white)',
                                fontSize: '12px',
                                boxShadow: '0 8px 24px -6px rgba(0,0,0,0.16)',
                              }}
                            />
                            <Bar dataKey="volume" fill="var(--health-orange)" radius={[6, 6, 2, 2]} maxBarSize={24} />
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
                                      <Line type="monotone" dataKey="weight" stroke="var(--health-orange)" strokeWidth={2.5} dot={{ fill: 'var(--health-orange)', r: 3.5 }} activeDot={{ r: 5, fill: 'var(--white)' }} />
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
                </LiquidStaggerItem>
              )}
            </LiquidStagger>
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
