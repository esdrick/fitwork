'use client'

import { useState, useEffect, useCallback, useRef, Fragment } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SPRING_PRESS, SPRING_APPLE_UI } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'
import { workoutService, getWeekRange, formatDate, formatDuration } from '@/services/workouts'
import { routineService, DAYS_OF_WEEK } from '@/services/routines'
import { exerciseService, MUSCLE_GROUPS } from '@/services/exercises'
import { cacheSet, cacheGet } from '@/services/dataCache'
import { activeSessionService } from '@/services/activeSession'
import BottomSheet from '@/components/BottomSheet'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import HealthCategoryBar from '@/components/HealthCategoryBar'
import FitnessWorkoutCard from '@/components/FitnessWorkoutCard'
import {
  Dumbbell,
  Plus,
  Play,
  Pause,
  Square,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Check,
  CheckCircle2,
  Circle,
  Trophy,
  Flame,
  Calendar,
  ArrowLeft,
  Timer,
  X,
  Edit2,
  Trash2,
  Sun,
  Moon,
  Video,
  HelpCircle,
  ArrowLeftRight,
  ArrowUpDown,
  Search,
  Sparkles,
  RefreshCw,
  Zap,
  StickyNote,
  ChevronDown,
  ChevronUp,
  Info,
  ExternalLink,
  MapPin,
  MoreHorizontal,
  Copy,
  ArrowUpRight,
  Activity
} from 'lucide-react'
import { useTheme, setThemeColorMeta, getBaseThemeColor } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import { ConfettiCanvas, WorkoutSummaryModal } from '@/components/CelebrationEffects'
import ExerciseDetailModal from '@/components/ExerciseDetailModal'
import ExtraWorkoutModal, { getActivityIcon } from '@/components/ExtraWorkoutModal'
import SessionSelectorSheet from '@/components/SessionSelectorSheet'
import { getExerciseGuideInfo } from '@/data/exerciseGuideData'
import {
  DEFAULT_WEIGHT_KG,
  isExtraWorkout,
  getWorkoutDisplayTitle,
  getWorkoutCalories,
  getActivityMeta,
  INTENSITY_LEVELS,
  getYouTubeThumbnail,
  formatPace,
  decodeNotesMeta,
} from '@/lib/calories'
import {
  getWeeklyRoutineQueue,
  getWorkoutSessionDay,
} from '@/lib/routineQueue'
import { getOffsetWeekRange, formatWeekSpanLabel } from '@/lib/weeklySummary'

const MOTIVATIONAL_REST_QUOTES = [
  '¡Muy bien! A por el siguiente ejercicio 💪',
  '¡Excelente trabajo, mantén el ritmo! 🔥',
  '¡Gran esfuerzo! Recupera y vamos al siguiente ⚡',
  '¡Ejercicio superado! A darlo todo en el que viene 🚀',
  '¡Brillante! 2 minutos para recargar energía 🔋',
  '¡Dominado! Respira hondo y seguimos fuertes 💥'
]

// ─── CRONÓMETRO ───────────────────────────────────────────────────────────────
function RestTimer({ isRunning, onToggle, onReset }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    let interval
    if (isRunning) interval = setInterval(() => setElapsed(p => p + 1), 1000)
    return () => clearInterval(interval)
  }, [isRunning])

  const fmt = s => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`

  return (
    <div className="rest-timer-card">
      <div className="rest-timer-main">
        <div className="rest-timer-info">
          <div className="rest-timer-label">
            <Timer size={13} style={{ color: isRunning ? 'var(--gold)' : 'var(--gray-400)' }} />
            <span>CRONÓMETRO DE DESCANSO</span>
          </div>
          <div className={`rest-timer-display${isRunning ? ' active' : ''}`}>
            {fmt(elapsed)}
          </div>
        </div>

        <div className="rest-timer-actions">
          <button
            type="button"
            onClick={onToggle}
            className={`rest-timer-btn-primary ${isRunning ? 'running' : ''}`}
          >
            {isRunning ? (
              <>
                <Pause size={14} />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play size={14} fill="currentColor" />
                <span>Iniciar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => { onReset(); setElapsed(0) }}
            className="rest-timer-btn-secondary"
            title="Reiniciar a 00:00"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="rest-timer-presets">
        {[
          { label: 'Fuerza',      time: '3–5 min' },
          { label: 'Hipertrofia', time: '2–3 min' },
          { label: 'Resistencia', time: '30–60 s' },
          { label: 'HIIT',        time: '10–30 s' },
        ].map(({ label, time }) => (
          <div key={label} className="rest-timer-chip">
            <span className="chip-name">{label}</span>
            <span className="chip-time">{time}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const parseRoutinesHelper = (routinesData) => (routinesData || []).map(r => {
  try {
    const s = JSON.parse(r.description)
    if (s?.schedule) return { ...r, schedule: s.schedule, description: s.description || '' }
  } catch {}
  return { ...r, schedule: {} }
})

const SwipeableSetRow = ({ canDelete, onDelete, label = 'Eliminar', ariaLabel = 'Eliminar serie', surfaceBg = 'var(--card-bg)', children }) => {
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const gestureRef = useRef({ active: false, startX: 0, startY: 0, baseOffset: 0, lock: null })
  const justSwipedRef = useRef(false)

  useEffect(() => {
    if (!canDelete && offset !== 0) setOffset(0)
  }, [canDelete, offset])

  if (!canDelete) {
    return <>{children}</>
  }

  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    gestureRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseOffset: offset,
      lock: null,
    }
  }

  const handlePointerMove = (e) => {
    const g = gestureRef.current
    if (!g.active) return
    const dx = e.clientX - g.startX
    const dy = e.clientY - g.startY

    if (!g.lock) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        g.lock = 'y'
        g.active = false
        return
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        if (g.baseOffset === 0 && dx > 0) {
          g.lock = 'y'
          g.active = false
          return
        }
        g.lock = 'x'
        setDragging(true)
      } else {
        return
      }
    }

    if (g.lock === 'x') {
      const next = Math.max(-78, Math.min(0, g.baseOffset + dx))
      setOffset(next)
    }
  }

  const finishGesture = () => {
    const g = gestureRef.current
    if (!g.active && g.lock !== 'x') return
    const wasHorizontal = g.lock === 'x'
    g.active = false
    g.lock = null
    setDragging(false)
    if (wasHorizontal) {
      justSwipedRef.current = true
      setTimeout(() => { justSwipedRef.current = false }, 400)
      setOffset(cur => (cur < -34 ? -74 : 0))
    }
  }

  const showAction = dragging || offset < 0

  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '12px',
        touchAction: 'pan-y',
      }}
    >
      {showAction && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            gestureRef.current.active = false
            gestureRef.current.lock = null
            setDragging(false)
            setOffset(0)
            onDelete?.()
          }}
          aria-label={ariaLabel}
          style={{
            position: 'absolute',
            top: '2px',
            right: 0,
            bottom: '4px',
            width: '70px',
            zIndex: 2,
            border: 'none',
            borderRadius: '10px',
            background: '#FF3B30',
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2px',
            fontSize: '10.5px',
            fontWeight: 600,
            cursor: 'pointer',
            opacity: Math.min(1, Math.max(0.15, -offset / 28)),
          }}
        >
          <Trash2 size={14} strokeWidth={2.2} />
          <span>{label}</span>
        </button>
      )}

      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        onClickCapture={(e) => {
          if (justSwipedRef.current) {
            justSwipedRef.current = false
            e.stopPropagation()
            e.preventDefault()
            return
          }
          if (offset < 0 && !dragging) {
            e.stopPropagation()
            e.preventDefault()
            setOffset(0)
          }
        }}
        style={{
          position: 'relative',
          zIndex: 1,
          background: showAction ? surfaceBg : 'transparent',
          transform: offset !== 0 ? `translateX(${offset}px)` : 'none',
          transition: dragging ? 'none' : 'transform 0.22s cubic-bezier(0.25, 1, 0.5, 1)',
        }}
      >
        {children}
      </div>
    </div>
  )
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function Workouts({ navigateTo, onActiveWorkoutChange, previousPage, autoResumeToken = 0 }) {
  const { user } = useAuth()
  const [workouts, setWorkouts] = useState(() => cacheGet('workouts_w0') || [])
  const [routines, setRoutines] = useState(() => {
    const cr = cacheGet('routines_raw')
    return cr ? parseRoutinesHelper(cr) : []
  })
  const [exercises, setExercises] = useState(() => cacheGet('exercises') || [])
  const [loading, setLoading] = useState(() => {
    const cw = cacheGet('workouts_w0')
    const cr = cacheGet('routines_raw')
    return !(cw && cr)
  })
  const [error, setError] = useState('')

  const [view, setView] = useState('list')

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
  }, [view])

  // Retheme the shared floating bottom nav to match the Nike monochrome
  // list view (the nav lives outside this component's tree, in
  // app/page.jsx, so it can't inherit the .nrc-mono CSS vars).
  useEffect(() => {
    if (view === 'list') {
      document.body.classList.add('nrc-mono-active')
    } else {
      document.body.classList.remove('nrc-mono-active')
    }
    return () => document.body.classList.remove('nrc-mono-active')
  }, [view])

  // iOS-style large title for the list view: "Entrenamientos" starts big
  // in the scrollable content; past this threshold it's replaced by a
  // small centered title in the sticky top bar, next to the avatar.
  const [titleCollapsed, setTitleCollapsed] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || (view !== 'list' && view !== 'active')) {
      setTitleCollapsed(false)
      return
    }
    const collapseAt = view === 'active' ? 76 : 44
    const expandAt = view === 'active' ? 44 : 18
    let rafId = null
    const update = () => {
      rafId = null
      const y = window.scrollY || document.documentElement.scrollTop || 0
      setTitleCollapsed(prev => {
        if (!prev && y >= collapseAt) return true
        if (prev && y <= expandAt) return false
        return prev
      })
    }
    const onScroll = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [view])

  useEffect(() => {
    if (view === 'active') setIsPausedUI(false)
  }, [view])

  useEffect(() => {
    if (typeof onActiveWorkoutChange === 'function') {
      onActiveWorkoutChange(view === 'active')
    }
    return () => {
      if (typeof onActiveWorkoutChange === 'function') {
        onActiveWorkoutChange(false)
      }
    }
  }, [view, onActiveWorkoutChange])

  const [selectedRoutine, setSelectedRoutine] = useState(null)
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [activeWorkout, setActiveWorkout] = useState(null)
  const [selectedWorkout, setSelectedWorkout] = useState(null)
  const [workoutDetail, setWorkoutDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [extraModalOpen, setExtraModalOpen] = useState(false)
  const [editingExtraWorkout, setEditingExtraWorkout] = useState(null)
  // Portal target for the vaul sheet: mounting it inside this node (instead of
  // document.body, vaul's default) keeps it a descendant of .nrc-mono so it
  // inherits that scope's CSS-variable overrides instead of :root's.
  const [monoRoot, setMonoRoot] = useState(null)
  const [sessionSelectorModal, setSessionSelectorModal] = useState({
    isOpen: false,
    routine: null,
    pendingSessions: [],
    todayDayName: '',
    todayEx: [],
    isTodayRest: false,
    isTodayCompleted: false,
    completedSessionDays: []
  })
  const [deleteConfirmModal, setDeleteConfirmModal] = useState({
    isOpen: false,
    workoutId: null,
    workoutTitle: '',
    workoutDate: null,
    isExtra: false,
    isDeleting: false
  })
  const [userWeightKg, setUserWeightKg] = useState(() => {
    const w = parseFloat(user?.weight_kg)
    return w > 0 ? w : DEFAULT_WEIGHT_KG
  })

  const [activeRoutineId, setActiveRoutineId] = useState(() => {
    const stored = localStorage.getItem('activeRoutineId')
    return stored ? parseInt(stored) : null
  })

  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
    }
  }, [user?.active_routine_id])

  const { theme, toggleTheme } = useTheme()

  // Auto-scroll directly to the current active set when entering/resuming an active workout
  useEffect(() => {
    if (view !== 'active') return
    const timer = setTimeout(() => {
      const target = document.querySelector('.set-active-band')
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 220)
    return () => clearTimeout(timer)
  }, [view, autoResumeToken])

  // Apple Fitness dark mode for the active workout session (even when app is in Apple Salud light mode)
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (view === 'active') {
      setThemeColorMeta('#000000')
      document.documentElement.style.backgroundColor = '#000000'
      if (document.body) document.body.style.backgroundColor = '#000000'
      return () => {
        const base = getBaseThemeColor(theme)
        setThemeColorMeta(base)
        document.documentElement.style.backgroundColor = base
        if (document.body) document.body.style.backgroundColor = base
      }
    }
  }, [view, theme])
  const [showManualTimer, setShowManualTimer] = useState(false)
  const [manualTimerElapsed, setManualTimerElapsed] = useState(0)
  const [manualTimerRunning, setManualTimerRunning] = useState(false)

  useEffect(() => {
    let interval = null
    if (manualTimerRunning) {
      interval = setInterval(() => setManualTimerElapsed(p => p + 1), 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [manualTimerRunning])

  const [exerciseSets, setExerciseSets] = useState({})
  const [doubleLoadOverrides, setDoubleLoadOverrides] = useState({})
  const [exercisePrefs, setExercisePrefs] = useState(() => {
    try {
      const raw = localStorage.getItem('fitwork_ex_prefs')
      return raw ? JSON.parse(raw) : {}
    } catch { return {} }
  })
  const LB_TO_KG = 0.45359237
  const getExercisePrefKey = (ex) => {
    if (ex?.exercise_id != null) return `id_${ex.exercise_id}`
    const n = String(getExerciseName(ex?.exercise_id) || '').trim().toLowerCase()
    return n ? `name_${n}` : ''
  }
  const saveExercisePref = (ex, patch) => {
    const key = getExercisePrefKey(ex)
    if (!key) return
    setExercisePrefs(prev => {
      const next = { ...prev, [key]: { ...(prev[key] || {}), ...patch } }
      try { localStorage.setItem('fitwork_ex_prefs', JSON.stringify(next)) } catch {}
      return next
    })
  }
  const getExerciseUnit = (ex) => {
    const key = getExercisePrefKey(ex)
    return (key && exercisePrefs[key]?.unit === 'lb') ? 'lb' : 'kg'
  }
  const toKg = (val, unit) => {
    const n = parseFloat(val) || 0
    if (unit === 'lb') return Math.round(n * LB_TO_KG * 100) / 100
    return n
  }
  const fromKg = (kgVal, unit) => {
    const n = parseFloat(kgVal) || 0
    if (unit === 'lb') return Math.round((n / LB_TO_KG) * 2) / 2
    return Math.round(n * 100) / 100
  }
  const isDumbbellExerciseName = (name = '') => /mancuerna|dumbbell/i.test(String(name))
  const defaultIsDoubleLoad = (name = '') => {
    const lower = String(name).toLowerCase()
    if (!/mancuerna|dumbbell/.test(lower)) return false
    if (/a un brazo|unilateral|una mano/.test(lower)) return false
    return /mancuernas|dumbbells/.test(lower)
  }
  const getExerciseVolumeMultiplier = (ex, ei) => {
    if (doubleLoadOverrides[ei] !== undefined) return doubleLoadOverrides[ei] ? 2 : 1
    const key = getExercisePrefKey(ex)
    if (key && exercisePrefs[key]?.doubleLoad !== undefined) {
      return exercisePrefs[key].doubleLoad ? 2 : 1
    }
    const name = getExerciseName(ex?.exercise_id)
    return defaultIsDoubleLoad(name) ? 2 : 1
  }
  const toggleExerciseUnit = (ex, ei) => {
    const currentUnit = getExerciseUnit(ex)
    const nextUnit = currentUnit === 'kg' ? 'lb' : 'kg'
    saveExercisePref(ex, { unit: nextUnit })
    setExerciseSets(p => {
      const cur = p[ei] || []
      const converted = cur.map(s => {
        if (s.completed || s.weight === '' || s.weight === undefined || s.weight === null) return s
        const raw = parseFloat(s.weight)
        if (isNaN(raw) || raw <= 0) return s
        const nextVal = nextUnit === 'lb'
          ? Math.round((raw / LB_TO_KG) * 2) / 2
          : Math.round(raw * LB_TO_KG * 2) / 2
        return { ...s, weight: String(nextVal) }
      })
      const next = { ...p, [ei]: converted }
      persistProgress(next)
      return next
    })
  }
  const [openNoteIndex, setOpenNoteIndex] = useState(null)
  const [exerciseOptionsIndex, setExerciseOptionsIndex] = useState(null)
  const [manualExpandedEx, setManualExpandedEx] = useState({})
  const [isReorderingExercises, setIsReorderingExercises] = useState(false)
  const exKeyMapRef = useRef(new WeakMap())
  const exKeySeqRef = useRef(0)
  const getExerciseRenderKey = (ex, fallbackIdx) => {
    if (!ex || typeof ex !== 'object') return `ex-${fallbackIdx}`
    let k = exKeyMapRef.current.get(ex)
    if (!k) {
      exKeySeqRef.current += 1
      k = `ex-${ex.exercise_id ?? 'x'}-${exKeySeqRef.current}`
      exKeyMapRef.current.set(ex, k)
    }
    return k
  }

  useEffect(() => {
    if (view !== 'active' || activeExercises.length <= 1) {
      setIsReorderingExercises(false)
    }
  }, [view, activeExercises.length])
  const [openTechIndex, setOpenTechIndex] = useState(null)
  const [techModalExercise, setTechModalExercise] = useState(null)
  const [isPausedUI, setIsPausedUI] = useState(false)
  const getExerciseRestSeconds = (ex) => {
    const key = getExercisePrefKey(ex)
    const saved = key ? exercisePrefs[key]?.restSeconds : null
    if (saved && saved >= 15) return saved
    return parseInt(ex?.rest_seconds) || 60
  }
  const getExerciseNote = (ex) => {
    const key = getExercisePrefKey(ex)
    return (key && exercisePrefs[key]?.note) ? exercisePrefs[key].note : ''
  }
  const parseRepRange = (repsVal) => {
    const str = String(repsVal || '10').trim()
    const match = str.match(/(\d+)\s*[-–]\s*(\d+)/)
    if (match) {
      const a = parseInt(match[1], 10)
      const b = parseInt(match[2], 10)
      return { minReps: Math.min(a, b), maxReps: Math.max(a, b), isRange: a !== b }
    }
    const single = parseInt(str, 10) || 10
    return { minReps: single, maxReps: single, isRange: false }
  }
  const getEstimated1RM = (setsList, exUnit, lastPerf) => {
    let bestKg = 0
    ;(setsList || []).forEach(s => {
      if (!s.completed || s.isWarmup) return
      const wKg = toKg(s.weight, exUnit)
      const r = parseInt(s.reps) || 0
      if (wKg > 0 && r > 0) {
        const est = r === 1 ? wKg : wKg * (1 + r / 30)
        if (est > bestKg) bestKg = est
      }
    })
    ;(lastPerf?.sets || []).forEach(s => {
      const wKg = parseFloat(s.weight) || 0
      const r = parseInt(s.reps) || 0
      if (wKg > 0 && r > 0) {
        const est = r === 1 ? wKg : wKg * (1 + r / 30)
        if (est > bestKg) bestKg = est
      }
    })
    return bestKg > 0 ? Math.round(fromKg(bestKg, exUnit)) : 0
  }
  const estimateRpe = (weightDisplay, reps, exUnit, lastPerf) => {
    const wKg = toKg(weightDisplay, exUnit)
    const r = parseInt(reps) || 0
    if (wKg <= 0 || r <= 0) return ''
    const e1rmToday = r === 1 ? wKg : wKg * (1 + r / 30)

    const prWeight = parseFloat(lastPerf?.prWeight) || 0
    const prReps = parseInt(lastPerf?.prReps) || 1
    if (prWeight <= 0) return ''
    const e1rmPR = prReps <= 1 ? prWeight : prWeight * (1 + prReps / 30)
    if (e1rmPR <= 0) return ''

    const ratio = e1rmToday / e1rmPR
    if (ratio >= 1) return 10
    if (ratio >= 0.95) return 9
    if (ratio >= 0.90) return 8
    if (ratio >= 0.85) return 7
    if (ratio >= 0.80) return 6
    if (ratio >= 0.70) return 5
    return 4
  }
  const [activeExercises, setActiveExercises] = useState([])
  const [allWorkoutsHistory, setAllWorkoutsHistory] = useState(() => {
    const ca = cacheGet('all_workouts_history')
    return (ca && ca.length > 0 && ca.some(w => Array.isArray(w.exercises))) ? ca : []
  })
  const historyLoadedRef = useRef(false)
  const [swapModal, setSwapModal] = useState({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '', makePermanent: false })
  const [addExerciseModal, setAddExerciseModal] = useState({ isOpen: false, search: '', selectedMuscleGroup: '', makePermanent: true })
  const [activeToast, setActiveToast] = useState('')
  const showActiveToast = (msg) => {
    setActiveToast(msg)
    setTimeout(() => setActiveToast(''), 3500)
  }
  const [showRpeGuide, setShowRpeGuide] = useState(false)
  const [workoutStartTime, setWorkoutStartTime] = useState(null)
  // Reloj en tiempo real del badge "ACTIVA" en la cabecera del entreno en curso
  const [liveNow, setLiveNow] = useState(() => Date.now())
  useEffect(() => {
    if (view !== 'active' || !workoutStartTime) return
    const id = setInterval(() => setLiveNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [view, workoutStartTime])
  const [saving, setSaving] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  // Map of dateString → progress object (supports multiple simultaneous in-progress workouts)
  const [savedProgressMap, setSavedProgressMap] = useState({})
  const [dismissedMissedDays, setDismissedMissedDays] = useState(() => {
    try {
      const raw = localStorage.getItem('dismissedMissedDays')
      if (!raw) return {}
      const parsed = JSON.parse(raw)
      const now = Date.now()
      const valid = {}
      Object.entries(parsed).forEach(([key, ts]) => {
        if (typeof ts === 'number' && now - ts < 14 * 24 * 60 * 60 * 1000) {
          valid[key] = ts
        }
      })
      return valid
    } catch {
      return {}
    }
  })
  const [workoutTargetDate, setWorkoutTargetDate] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  // Rest countdown timer state (timestamp-based for exact sync with GlobalWorkoutFloatingWidget)
  const [restSecondsLeft, setRestSecondsLeft] = useState(0)
  const [totalRestSeconds, setTotalRestSeconds] = useState(60)
  const [isRestActive, setIsRestActive] = useState(false)
  const [restEndTime, setRestEndTime] = useState(null)
  const [restInfo, setRestInfo] = useState(null)
  const [restBurstEffect, setRestBurstEffect] = useState(null)
  const restSyncReadyRef = useRef(false)

  // Celebration & Summary states
  const [workoutSummaryModal, setWorkoutSummaryModal] = useState({
    isOpen: false,
    data: null
  })
  const [editingDurationModal, setEditingDurationModal] = useState({
    isOpen: false,
    duration: 60,
    isSaving: false
  })
  const [showDetailMenu, setShowDetailMenu] = useState(false)

  const playRestEndAlert = () => {
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([200, 100, 200, 100, 300])
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (AudioCtx) {
        const ctx = new AudioCtx()
        const playTone = (freq, start, duration) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
          gain.gain.setValueAtTime(0.3, ctx.currentTime + start)
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + start + duration)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(ctx.currentTime + start)
          osc.stop(ctx.currentTime + start + duration)
        }
        playTone(587.33, 0, 0.15)
        playTone(880, 0.18, 0.25)
        setTimeout(() => {
          try { ctx.close() } catch {}
        }, 800)
      }
    } catch (e) {
      console.warn('[AudioContext Alert Error]', e.message)
    }
  }

  const restInfoRef = useRef(restInfo)
  useEffect(() => {
    restInfoRef.current = restInfo
  }, [restInfo])

  // 1) Al entrar en view === 'active', hidratar PRIMERO desde el reloj global para no sobrescribirlo con estado viejo
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (view !== 'active') {
      restSyncReadyRef.current = false
      return
    }
    restSyncReadyRef.current = false
    try {
      const raw = localStorage.getItem('fitwork_rest_timer')
      if (!raw) {
        setIsRestActive(false)
        setRestSecondsLeft(0)
        setRestEndTime(null)
      } else {
        const parsed = JSON.parse(raw)
        const isRunning = Boolean(parsed?.isRunning)
        const parsedEndTime = isRunning && parsed?.endTime ? Number(parsed.endTime) : null
        const remaining = parsedEndTime
          ? Math.max(0, Math.ceil((parsedEndTime - Date.now()) / 1000))
          : Math.max(0, Math.round(Number(parsed?.remainingSeconds) || 0))
        if (remaining > 0) {
          setTotalRestSeconds(Number(parsed.totalSeconds) || 60)
          setRestSecondsLeft(remaining)
          setIsRestActive(isRunning)
          setRestEndTime(parsedEndTime)
          if (!restInfoRef.current && parsed.exerciseName) {
            setRestInfo({
              exerciseName: parsed.exerciseName,
              setNumber: parsed.setNumber,
              totalSets: parsed.totalSets,
              isBetweenExercises: parsed.isBetweenExercises,
              nextExerciseName: parsed.nextExerciseName,
            })
          }
        } else {
          localStorage.removeItem('fitwork_rest_timer')
          setIsRestActive(false)
          setRestSecondsLeft(0)
          setRestEndTime(null)
        }
      }
    } catch {}
    const raf = requestAnimationFrame(() => {
      restSyncReadyRef.current = true
    })
    return () => cancelAnimationFrame(raf)
  }, [view])

  // 2) Cuenta atrás exacta basada en restEndTime (mismo timestamp que el reloj flotante global)
  useEffect(() => {
    if (!isRestActive || !restEndTime || view !== 'active') return
    const tick = () => {
      const left = Math.max(0, Math.ceil((restEndTime - Date.now()) / 1000))
      if (left <= 0) {
        setIsRestActive(false)
        setRestSecondsLeft(0)
        setRestEndTime(null)
        try {
          localStorage.removeItem('fitwork_rest_timer')
          window.dispatchEvent(new Event('fitwork-rest-timer-changed'))
        } catch {}
        playRestEndAlert()

        const phrases = [
          "¡A por todas!",
          "¡A darle con todo!",
          "¡Siguiente serie lista!",
          "¡A por el récord!",
          "¡Momento de darlo todo!"
        ]
        const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)]
        const curRestInfo = restInfoRef.current
        const targetSubtitle = curRestInfo?.isBetweenExercises && curRestInfo?.nextExerciseName
          ? `Siguiente: ${curRestInfo.nextExerciseName}`
          : (curRestInfo?.exerciseName ? `${curRestInfo.exerciseName}${curRestInfo?.setNumber ? ` · Serie ${curRestInfo.setNumber}` : ''}` : '¡Tu turno!')

        setRestBurstEffect({
          title: randomPhrase,
          subtitle: targetSubtitle,
          key: Date.now()
        })
      } else {
        setRestSecondsLeft(prev => (prev === left ? prev : left))
      }
    }
    tick()
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [isRestActive, restEndTime, view])

  // 3) Persistir cambios reales del reloj en localStorage (sin pisar endTime en cada tick)
  const pausedRestSyncKey = isRestActive ? (restSecondsLeft === 0 ? 0 : 1) : restSecondsLeft
  useEffect(() => {
    if (typeof window === 'undefined' || view !== 'active' || !restSyncReadyRef.current) return
    try {
      if (restSecondsLeft > 0) {
        const effectiveEndTime = isRestActive
          ? (restEndTime || (Date.now() + restSecondsLeft * 1000))
          : null
        localStorage.setItem('fitwork_rest_timer', JSON.stringify({
          remainingSeconds: restSecondsLeft,
          totalSeconds: totalRestSeconds || 60,
          isRunning: Boolean(isRestActive),
          endTime: effectiveEndTime,
          exerciseName: restInfo?.exerciseName || 'En curso',
          setNumber: restInfo?.setNumber || null,
          totalSets: restInfo?.totalSets || null,
          isBetweenExercises: Boolean(restInfo?.isBetweenExercises),
          nextExerciseName: restInfo?.nextExerciseName || null,
          updatedAt: Date.now(),
        }))
      } else {
        localStorage.removeItem('fitwork_rest_timer')
      }
      window.dispatchEvent(new Event('fitwork-rest-timer-changed'))
    } catch {}
  }, [isRestActive, restEndTime, totalRestSeconds, restInfo, view, pausedRestSyncKey])

  useEffect(() => {
    if (!restBurstEffect) return
    const timeout = setTimeout(() => {
      setRestBurstEffect(null)
    }, 2200)
    return () => clearTimeout(timeout)
  }, [restBurstEffect])

  useEffect(() => { loadData() }, [weekOffset])

  useEffect(() => {
    const handleWorkoutEvent = () => {
      loadData(false, true)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('fitwork-workout-updated', handleWorkoutEvent)
      return () => window.removeEventListener('fitwork-workout-updated', handleWorkoutEvent)
    }
  }, [])

  const liveSyncTimerRef = useRef(null)
  const persistProgress = (nextSets, targetDate = workoutTargetDate, routine = selectedRoutine, startTime = workoutStartTime, activeWkId = activeWorkout?.id, currentActiveExercises = activeExercises, sessionDay = activeWorkout?.session_day) => {
    if (!routine || !nextSets || Object.keys(nextSets).length === 0) return
    const dateKey = (targetDate || new Date()).toDateString()
    const saved = {
      routineId: routine.id,
      sessionDay: sessionDay || activeWorkout?.session_day || null,
      startTime: startTime ? (startTime instanceof Date ? startTime.toISOString() : startTime) : null,
      exerciseSets: nextSets,
      activeWorkoutId: activeWkId ?? null,
      targetDate: targetDate ? (targetDate instanceof Date ? targetDate.toISOString() : targetDate) : null,
      activeExercises: currentActiveExercises || [],
      updatedAt: new Date().toISOString()
    }
    const raw = localStorage.getItem('workoutInProgress')
    let all = {}
    try { all = JSON.parse(raw) || {} } catch {}
    all[dateKey] = saved
    localStorage.setItem('workoutInProgress', JSON.stringify(all))
    setSavedProgressMap(all)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('fitwork-live-session-changed'))
    }

    // Espejo best-effort en Supabase para poder reanudar desde otro dispositivo.
    // localStorage sigue siendo la fuente de verdad inmediata/offline; esto es un respaldo debounced.
    if (liveSyncTimerRef.current) clearTimeout(liveSyncTimerRef.current)
    liveSyncTimerRef.current = setTimeout(() => {
      activeSessionService.save(dateKey, saved)
    }, 1000)
  }

  // Load all in-progress workouts from localStorage after routines are ready
  useEffect(() => {
    if (routines.length === 0) return
    const raw = localStorage.getItem('workoutInProgress')
    let all = {}
    try {
      all = raw ? JSON.parse(raw) : {}
      // Migrate old single-object format to keyed-by-date format
      if (all && 'routineId' in all) {
        const dateKey = all.targetDate ? new Date(all.targetDate).toDateString() : new Date().toDateString()
        all = { [dateKey]: all }
      }
    } catch { all = {} }

    const valid = {}
    Object.entries(all).forEach(([key, p]) => {
      if (routines.find(r => String(r.id) === String(p.routineId))) valid[key] = p
    })
    setSavedProgressMap(valid)
    localStorage.setItem('workoutInProgress', JSON.stringify(valid))

    // Fusiona sesiones en vivo guardadas en Supabase (permite reanudar desde otro dispositivo).
    // Best-effort: si falla (offline, etc.) se sigue usando únicamente lo que hay en localStorage.
    activeSessionService.getAll().then(remote => {
      if (!remote || typeof remote !== 'object') return
      setSavedProgressMap(prev => {
        let changed = false
        const merged = { ...prev }
        Object.entries(remote).forEach(([key, p]) => {
          if (!p || !routines.find(r => String(r.id) === String(p.routineId))) return
          const local = merged[key]
          const remoteTime = p.updatedAt ? new Date(p.updatedAt).getTime() : 0
          const localTime = local?.updatedAt ? new Date(local.updatedAt).getTime() : 0
          if (!local || remoteTime > localTime) { merged[key] = p; changed = true }
        })
        if (changed) {
          try { localStorage.setItem('workoutInProgress', JSON.stringify(merged)) } catch {}
        }
        return changed ? merged : prev
      })
    })
  }, [routines])

  // Auto-save active workout state keyed by its target date
  useEffect(() => {
    if (view !== 'active' || !selectedRoutine || Object.keys(exerciseSets).length === 0) return
    persistProgress(exerciseSets)
  }, [exerciseSets, activeExercises, view, selectedRoutine, workoutStartTime, activeWorkout, workoutTargetDate])

  // Self-healing reconciliation: purge any stale in-progress session that already
  // has a completed strength workout saved for that same date & routine.
  useEffect(() => {
    if (view === 'active') return
    if (!workouts || workouts.length === 0) return
    const entries = Object.entries(savedProgressMap || {})
    if (entries.length === 0) return

    const staleKeys = []
    entries.forEach(([dateKey, prog]) => {
      if (!prog) return
      const matchingCompleted = workouts.find(w => {
        if (isExtraWorkout(w)) return false
        const wDateKey = new Date(w.date).toDateString()
        if (wDateKey !== dateKey) return false
        if (prog.routineId && w.routine_id && String(w.routine_id) !== String(prog.routineId)) return false
        const setsMap = prog.exerciseSets || {}
        const allSets = Object.values(setsMap).flat()
        const allCompleted = allSets.length > 0 && allSets.every(s => s?.completed)
        const progStart = prog.startTime ? new Date(prog.startTime).getTime() : 0
        const wCreated = new Date(w.created_at || w.date).getTime()
        return allCompleted || !progStart || progStart <= wCreated + 60_000
      })
      if (matchingCompleted) staleKeys.push({ dateKey, prog })
    })

    if (staleKeys.length === 0) return

    let next = { ...savedProgressMap }
    staleKeys.forEach(({ dateKey }) => {
      delete next[dateKey]
    })
    try {
      if (Object.keys(next).length === 0) {
        localStorage.removeItem('workoutInProgress')
      } else {
        localStorage.setItem('workoutInProgress', JSON.stringify(next))
      }
      localStorage.removeItem('fitwork_rest_timer')
      window.dispatchEvent(new Event('fitwork-rest-timer-changed'))
      window.dispatchEvent(new Event('fitwork-live-session-changed'))
    } catch {}
    setSavedProgressMap(next)
    staleKeys.forEach(({ dateKey }) => {
      activeSessionService.remove(dateKey)
    })
  }, [workouts, savedProgressMap, view])

  const parseRoutines = (routinesData) => routinesData.map(r => {
    try {
      const s = JSON.parse(r.description)
      if (s?.schedule) return { ...r, schedule: s.schedule, description: s.description || '' }
    } catch {}
    return { ...r, schedule: {} }
  })

  const unpackWorkout = useCallback((w) => {
    if (!w) return w
    if (typeof w.notes === 'string' && w.notes.includes('<!--FITWORK_META:')) {
      const meta = decodeNotesMeta(w.notes)
      return { ...w, ...meta }
    }
    return w
  }, [])

  const loadData = async (forceSpinner = false, refreshHistory = false) => {
    const rawCw = cacheGet('workouts_w' + weekOffset)
    const rawCa = cacheGet('all_workouts_history')
    const cr = cacheGet('routines_raw')
    const ce = cacheGet('exercises')

    const cw = Array.isArray(rawCw) ? rawCw.map(unpackWorkout) : null
    const ca = Array.isArray(rawCa) ? rawCa.map(unpackWorkout) : null

    if (cw) setWorkouts(cw)
    if (ca && ca.length > 0 && ca.some(w => Array.isArray(w.exercises))) setAllWorkoutsHistory(ca)
    if (cr) setRoutines(parseRoutines(cr))
    if (ce) setExercises(ce)

    if (forceSpinner || (!cw && !cr)) {
      setLoading(true)
    }

    try {
      const weekRange = getWeekRange(new Date())
      weekRange.startDate.setDate(weekRange.startDate.getDate() + weekOffset * 7)
      weekRange.endDate.setDate(weekRange.endDate.getDate() + weekOffset * 7)

      const isCacheValid = ca && ca.length > 0 && ca.some(w => Array.isArray(w.exercises))
      const mustRefreshHistory = forceSpinner || refreshHistory || !historyLoadedRef.current || !isCacheValid
      const fetchHistoryPromise = (isCacheValid && !mustRefreshHistory)
        ? Promise.resolve(ca)
        : workoutService.getAll().catch(() => (isCacheValid ? ca : []))

      const fetchExPromise = (ce && ce.length > 0 && !forceSpinner)
        ? Promise.resolve(ce)
        : exerciseService.getAll().catch(() => ce || [])

      const [workoutsData, allWorkouts, routinesData, exercisesData] = await Promise.all([
        workoutService.getByDateRange(weekRange.startDate.toISOString(), weekRange.endDate.toISOString()),
        fetchHistoryPromise,
        routineService.getAll(),
        fetchExPromise
      ])

      const normalizedWorkouts = (workoutsData || []).map(unpackWorkout)
      const normalizedAllWorkouts = (allWorkouts || []).map(unpackWorkout)

      setWorkouts(normalizedWorkouts)
      setAllWorkoutsHistory(normalizedAllWorkouts)
      historyLoadedRef.current = true
      setRoutines(parseRoutines(routinesData))
      setExercises(exercisesData)
      cacheSet('workouts_w' + weekOffset, normalizedWorkouts)
      cacheSet('all_workouts_history', normalizedAllWorkouts)
      cacheSet('routines_raw', routinesData)
      if (exercisesData && exercisesData.length > 0) cacheSet('exercises', exercisesData)
    } catch {
      if (cw) setWorkouts(cw)
      if (ca) setAllWorkoutsHistory(ca)
      if (cr) setRoutines(parseRoutines(cr))
      if (ce) setExercises(ce)
      if (!cw && !cr) setError('Error al cargar datos')
    } finally {
      setLoading(false)
    }
  }

  const getExerciseName = id => exercises.find(e => e.id === parseInt(id))?.name || 'Ejercicio'
  const getExerciseMuscleGroup = id => exercises.find(e => e.id === parseInt(id))?.muscle_group || ''
  const isCardioEx = id => getExerciseMuscleGroup(id) === 'Cardio'
  const isCardioEntry = ex => {
    if (ex?.execution_mode === 'distance_time') return true
    if (ex?.execution_mode === 'sets_reps' || ex?.execution_mode === 'time') return false
    return isCardioEx(ex?.exercise_id)
  }
  const getDayOfWeek = date => ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][date.getDay()]
  const getDayLabel = v => DAYS_OF_WEEK.find(d => d.value === v)?.label || v
  const getCurrentWeekWorkouts = useCallback(() => {
    if (weekOffset === 0) return workouts
    const { startDate, endDate } = getWeekRange(new Date())
    return (allWorkoutsHistory || []).filter(w => {
      if (!w?.date) return false
      const d = new Date(w.date)
      return d >= startDate && d <= endDate
    })
  }, [weekOffset, workouts, allWorkoutsHistory])
  const getTodayWorkout = () => {
    const today = new Date()
    return getCurrentWeekWorkouts().find(w => new Date(w.date).toDateString() === today.toDateString() && !isExtraWorkout(w))
  }
  const getTodayExtraWorkouts = () => {
    const today = new Date()
    return getCurrentWeekWorkouts().filter(w => new Date(w.date).toDateString() === today.toDateString() && isExtraWorkout(w))
  }

  // Get the most recent load / reps for an exercise from workout history
  const getLastPerformanceForExercise = useCallback((exerciseId) => {
    if (!exerciseId) return null
    const eid = parseInt(exerciseId)
    const targetName = getExerciseName(eid)?.trim().toLowerCase()
    const editingId = activeWorkout?.id
    const baseList = (allWorkoutsHistory && allWorkoutsHistory.length > 0) ? allWorkoutsHistory : (workouts || [])
    // Most recent first, ignoring the workout currently being edited
    const historyList = baseList
      .filter(w => editingId == null || String(w.id) !== String(editingId))
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date))

    const isValidSet = s => (s.weight !== undefined && s.weight !== null && s.weight !== '' && !isNaN(parseFloat(s.weight))) || (s.reps && parseInt(s.reps) > 0)

    let last = null
    let prWeight = 0
    let prReps = 0
    for (const w of historyList) {
      const foundEx = w.exercises?.find(e => {
        const idToCheck = e.exercise_id ?? e.exercise?.id ?? e.id
        if (idToCheck != null && parseInt(idToCheck) === eid) return true
        if (targetName && targetName !== 'ejercicio') {
          const exName = (e.exercise?.name || getExerciseName(e.exercise_id) || '').trim().toLowerCase()
          if (exName && exName === targetName) return true
        }
        return false
      })
      if (!foundEx || !foundEx.sets?.length) continue
      const validSets = foundEx.sets.filter(isValidSet)
      if (validSets.length === 0) continue

      for (const s of validSets) {
        const sw = parseFloat(s.weight) || 0
        const sr = parseInt(s.reps) || 0
        if (sw > prWeight || (sw === prWeight && sr > prReps)) { prWeight = sw; prReps = sr }
      }

      if (!last) {
        const lastSet = validSets[validSets.length - 1]
        const maxWeightSet = validSets.reduce((max, s) => (parseFloat(s.weight) || 0) > (parseFloat(max.weight) || 0) ? s : max, validSets[0])
        last = {
          lastWeight: lastSet.weight !== undefined && lastSet.weight !== null ? lastSet.weight : maxWeightSet.weight,
          lastReps: lastSet.reps,
          lastRpe: lastSet.rpe,
          maxWeight: maxWeightSet.weight,
          rpe: lastSet.rpe,
          date: w.date,
          setsCount: validSets.length,
          sets: validSets
        }
      }
    }
    if (!last) return null
    return { ...last, prWeight, prReps }
  }, [allWorkoutsHistory, workouts, activeWorkout?.id, exercises])

  const getPrevPerformanceBeforeDate = (exerciseId, beforeDate, excludeId) => {
    if (!exerciseId) return null
    const eid = parseInt(exerciseId)
    const targetName = getExerciseName(eid)?.trim().toLowerCase()
    const baseList = (allWorkoutsHistory && allWorkoutsHistory.length > 0) ? allWorkoutsHistory : (workouts || [])
    const beforeTime = new Date(beforeDate).getTime()
    const historyList = baseList
      .filter(w => (excludeId == null || String(w.id) !== String(excludeId)) && new Date(w.date).getTime() < beforeTime)
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date))
    const isValidSet = s => s.weight !== undefined && s.weight !== null && s.weight !== '' && !isNaN(parseFloat(s.weight))
    for (const w of historyList) {
      const foundEx = w.exercises?.find(e => {
        const idToCheck = e.exercise_id ?? e.exercise?.id ?? e.id
        if (idToCheck != null && parseInt(idToCheck) === eid) return true
        if (targetName && targetName !== 'ejercicio') {
          const exName = (e.exercise?.name || getExerciseName(e.exercise_id) || '').trim().toLowerCase()
          if (exName && exName === targetName) return true
        }
        return false
      })
      if (!foundEx || !foundEx.sets?.length) continue
      const validSets = foundEx.sets.filter(isValidSet)
      if (validSets.length === 0) continue
      return validSets
    }
    return null
  }

  const getMuscleGroups = useCallback((exList) => {
    if (!exList?.length) return []
    const seen = new Set()
    exList.forEach(ex => {
      const mg = getExerciseMuscleGroup(ex.exercise_id)
      if (mg) seen.add(mg)
    })
    return [...seen]
  }, [exercises])

  const startWorkout = (routine, targetDate = new Date(), sessionDay = null) => {
    const dayToUse = sessionDay || getDayOfWeek(targetDate)
    const dayEx = routine.schedule?.[dayToUse] || []
    if (!dayEx.length) { setError(`Sin ejercicios para ${getDayLabel(dayToUse)}`); return }

    const dateKey = targetDate.toDateString()
    const existing = savedProgressMap[dateKey]
    if (existing && String(existing.routineId) === String(routine.id) && Object.keys(existing.exerciseSets || {}).length > 0) {
      restoreProgress(existing)
      return
    }

    setSelectedRoutine(routine)
    setWorkoutTargetDate(targetDate)
    const sTime = new Date()
    setWorkoutStartTime(sTime)

    const initialActiveExercises = dayEx.map((ex, i) => ({
      ...ex,
      exercise_id: parseInt(ex.exercise_id),
      original_exercise_id: parseInt(ex.exercise_id),
      is_substituted: false,
      order: i
    }))
    setActiveExercises(initialActiveExercises)

    const init = {}
    initialActiveExercises.forEach((ex, i) => {
      if (isCardioEntry(ex)) {
        init[i] = [{ duration_minutes: ex.duration_minutes || 30, completed: false }]
      } else {
        const lastPerf = getLastPerformanceForExercise(ex.exercise_id)
        const count = parseInt(ex.sets) || 1
        const defaultTarget = ex.execution_mode === 'time' ? (ex.work_seconds || ex.reps || 30) : (ex.reps || 10)
        if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
          init[i] = Array.from({ length: count }, (_, si) => {
            const prevSet = lastPerf.sets[si] || lastPerf.sets[lastPerf.sets.length - 1]
            return {
              reps: prevSet?.reps || defaultTarget,
              weight: prevSet?.weight !== undefined && prevSet?.weight !== null && prevSet?.weight !== '' ? String(prevSet.weight) : '',
              rpe: '',
              completed: false
            }
          })
        } else {
          init[i] = Array.from({ length: count }, () => ({
            reps: defaultTarget,
            weight: '',
            rpe: '',
            completed: false
          }))
        }
      }
    })
    setExerciseSets(init)
    setActiveWorkout({
      routine_id: routine.id,
      session_day: dayToUse,
      exercises: initialActiveExercises.map((ex,i) => ({ exercise_id: ex.exercise_id, order: i, sets: [] }))
    })
    persistProgress(init, targetDate, routine, sTime, null, initialActiveExercises, dayToUse)
    setView('active')
  }

  const getPendingSessionsForToday = useCallback((routine) => {
    if (!routine) return []
    const queue = getWeeklyRoutineQueue(routine, getCurrentWeekWorkouts(), 0)
    return queue.queuedSessions.map(qs => ({
      date: qs.date,
      dayName: qs.dayName,
      label: qs.label,
      exercises: qs.plannedExercises,
      count: qs.exerciseCount,
      muscleGroups: getMuscleGroups(qs.plannedExercises)
    }))
  }, [getCurrentWeekWorkouts, exercises])

  const handleStartWorkoutClick = (routine) => {
    if (getTodayWorkout()) { setError('Ya entrenaste hoy. Edita desde el historial.'); setTimeout(() => setError(''), 4000); return }
    const dateKey = new Date().toDateString()
    const existing = savedProgressMap[dateKey]
    if (existing && String(existing.routineId) === String(routine.id) && Object.keys(existing.exerciseSets || {}).length > 0) {
      restoreProgress(existing)
      return
    }

    const todayDayName = getDayOfWeek(new Date())
    const todayEx = routine.schedule?.[todayDayName] || []
    const isTodayRest = todayEx.length === 0
    const queue = getWeeklyRoutineQueue(routine, getCurrentWeekWorkouts(), 0)
    const completedSessionDays = Array.from(queue.completedSessionDays || [])
    const isTodayCompleted = queue.completedSessionDays?.has(todayDayName) || false
    const pendingSessions = queue.queuedSessions.map(qs => ({
      date: qs.date,
      dayName: qs.dayName,
      label: qs.label,
      exercises: qs.plannedExercises,
      count: qs.exerciseCount,
      muscleGroups: getMuscleGroups(qs.plannedExercises)
    }))

    if (pendingSessions.length > 0 || isTodayRest || isTodayCompleted) {
      setSessionSelectorModal({
        isOpen: true,
        routine,
        pendingSessions,
        todayDayName,
        todayEx,
        isTodayRest,
        isTodayCompleted,
        completedSessionDays
      })
      return
    }

    startWorkout(routine, new Date(), todayDayName)
  }

  const startEditFromDetail = async () => {
    if (!workoutDetail || !selectedRoutine) return
    const workoutDate = new Date(workoutDetail.date)
    const workoutDayOfWeek = workoutDetail.session_day || getDayOfWeek(workoutDate)
    const todayEx = selectedRoutine.schedule?.[workoutDayOfWeek] || []
    setWorkoutTargetDate(workoutDate)
    setActiveWorkout({
      id: workoutDetail.id,
      routine_id: workoutDetail.routine_id,
      session_day: workoutDayOfWeek,
      date: workoutDetail.date,
      duration_minutes: workoutDetail.duration_minutes,
      exercises: workoutDetail.exercises
    })
    
    // Map workout detail exercises to activeExercises
    const loadedActive = (workoutDetail.exercises || []).map((we, i) => {
      const eid = parseInt(we.exercise_id || we.exercise?.id)
      const matchingSchedule = todayEx.find(re => parseInt(re.exercise_id) === eid) || todayEx[i]
      const origId = matchingSchedule ? parseInt(matchingSchedule.exercise_id) : eid
      return {
        ...(matchingSchedule || {}),
        exercise_id: eid,
        original_exercise_id: origId,
        is_substituted: origId !== eid,
        sets: we.sets?.length || matchingSchedule?.sets || 3,
        reps: we.sets?.[0]?.reps || matchingSchedule?.reps || 10,
        rest_seconds: matchingSchedule?.rest_seconds || 60,
        order: i
      }
    })
    setActiveExercises(loadedActive.length > 0 ? loadedActive : todayEx.map((ex, i) => ({
      ...ex, exercise_id: parseInt(ex.exercise_id), original_exercise_id: parseInt(ex.exercise_id), is_substituted: false, order: i
    })))

    const loaded = {}
    workoutDetail.exercises?.forEach((ex, exIdx) => {
      const eid = ex.exercise_id || ex.exercise?.id
      loaded[exIdx] = isCardioEx(eid)
        ? [{ duration_minutes: ex.sets?.[0]?.reps || 30, completed: false }]
        : ex.sets?.map(s => ({ reps: s.reps, weight: s.weight, rpe: s.rpe || '', completed: false })) || []
    })
    setExerciseSets(loaded)
    setWorkoutStartTime(null)
    setView('active')
  }

  const restoreProgress = (progress) => {
    if (!progress) return
    const routine = routines.find(r => String(r.id) === String(progress.routineId))
    if (!routine) { discardProgress(progress); return }
    setSelectedRoutine(routine)
    setWorkoutStartTime(progress.startTime ? new Date(progress.startTime) : null)
    const targetD = progress.targetDate ? new Date(progress.targetDate) : null
    setWorkoutTargetDate(targetD)

    // Restore activeExercises if saved, otherwise fallback to routine schedule
    const dayOfWeek = progress.sessionDay || getDayOfWeek(targetD || new Date())
    const dayEx = routine.schedule?.[dayOfWeek] || []
    const initialExercises = progress.activeExercises && progress.activeExercises.length > 0
      ? progress.activeExercises
      : dayEx.map((ex, i) => ({
          ...ex,
          exercise_id: parseInt(ex.exercise_id),
          original_exercise_id: parseInt(ex.exercise_id),
          is_substituted: false,
          order: i
        }))
    setActiveExercises(initialExercises)

    // If all sets are uncompleted and have blank weights, auto-populate from last session
    const hasAnyLoggedWeight = Object.values(progress.exerciseSets || {}).some(sets => sets.some(s => s.completed || (s.weight !== '' && s.weight != null)))
    let setsToUse = progress.exerciseSets || {}
    if (!hasAnyLoggedWeight && initialExercises.length > 0) {
      const populated = {}
      initialExercises.forEach((ex, i) => {
        if (isCardioEntry(ex)) {
          populated[i] = setsToUse[i] || [{ duration_minutes: ex.duration_minutes || 30, completed: false }]
        } else {
          const lastPerf = getLastPerformanceForExercise(ex.exercise_id)
          const curSets = setsToUse[i] || []
          const count = curSets.length > 0 ? curSets.length : (parseInt(ex.sets) || 1)
          if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
            populated[i] = Array.from({ length: count }, (_, si) => {
              const prevSet = lastPerf.sets[si] || lastPerf.sets[lastPerf.sets.length - 1]
              return {
                reps: prevSet?.reps || ex.reps || 10,
                weight: prevSet?.weight !== undefined && prevSet?.weight !== null && prevSet?.weight !== '' ? String(prevSet.weight) : '',
                rpe: '',
                completed: false
              }
            })
          } else {
            populated[i] = curSets.length > 0 ? curSets : Array.from({ length: count }, () => ({ reps: ex.reps || 10, weight: '', rpe: '', completed: false }))
          }
        }
      })
      setsToUse = populated
    }

    setExerciseSets(setsToUse)
    setActiveWorkout(progress.activeWorkoutId
      ? { id: progress.activeWorkoutId, routine_id: routine.id, session_day: progress.sessionDay }
      : { routine_id: routine.id, session_day: progress.sessionDay, exercises: [] })
    setView('active')
  }

  // Reanudar automáticamente cuando el usuario toca el acceso directo global (Play o reloj flotante)
  const lastHandledResumeTokenRef = useRef(0)
  useEffect(() => {
    if (!autoResumeToken || autoResumeToken === lastHandledResumeTokenRef.current) return
    if (view === 'active') {
      lastHandledResumeTokenRef.current = autoResumeToken
      return
    }
    if (routines.length === 0) return

    const todayKey = new Date().toDateString()
    let target = savedProgressMap[todayKey] || null
    if (!target) {
      try {
        const raw = localStorage.getItem('workoutInProgress')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (parsed) {
            if ('routineId' in parsed) {
              const refDate = parsed.targetDate || parsed.updatedAt
              if (!refDate || new Date(refDate).toDateString() === todayKey) target = parsed
            } else {
              target = parsed[todayKey]?.routineId ? parsed[todayKey] : null
            }
          }
        }
      } catch {}
    }

    if (target) {
      lastHandledResumeTokenRef.current = autoResumeToken
      restoreProgress(target)
    }
  }, [autoResumeToken, routines, savedProgressMap, view])

  const discardProgress = (progress, explicitDateKey = null) => {
    if (liveSyncTimerRef.current) {
      clearTimeout(liveSyncTimerRef.current)
      liveSyncTimerRef.current = null
    }
    const dateKey = explicitDateKey || (progress?.targetDate
      ? new Date(progress.targetDate).toDateString()
      : new Date().toDateString())
    const targetKey = progress?.targetDate ? new Date(progress.targetDate).toDateString() : null
    const keysToRemove = new Set([dateKey])
    if (targetKey) keysToRemove.add(targetKey)

    let next = {}
    try {
      const raw = localStorage.getItem('workoutInProgress')
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !('routineId' in parsed)) {
          next = { ...parsed }
        }
      }
    } catch {}

    Object.entries(next).forEach(([k, val]) => {
      if (
        keysToRemove.has(k) ||
        (progress?.routineId && val && String(val.routineId) === String(progress.routineId) &&
          (!progress.sessionDay || val.sessionDay === progress.sessionDay))
      ) {
        keysToRemove.add(k)
        delete next[k]
      }
    })

    try {
      if (Object.keys(next).length === 0) {
        localStorage.removeItem('workoutInProgress')
      } else {
        localStorage.setItem('workoutInProgress', JSON.stringify(next))
      }
      localStorage.removeItem('fitwork_rest_timer')
      window.dispatchEvent(new Event('fitwork-rest-timer-changed'))
      window.dispatchEvent(new Event('fitwork-live-session-changed'))
    } catch {}

    setSavedProgressMap(next)
    keysToRemove.forEach((k) => {
      activeSessionService.remove(k)
    })
  }

  const dismissMissedDay = (dateKey, progress = null) => {
    if (progress) {
      discardProgress(progress, dateKey)
    }
    setDismissedMissedDays(prev => {
      const next = { ...prev, [dateKey]: Date.now() }
      try { localStorage.setItem('dismissedMissedDays', JSON.stringify(next)) } catch {}
      return next
    })
  }

  const discardActiveWorkout = () => {
    const dateKey = workoutTargetDate
      ? new Date(workoutTargetDate).toDateString()
      : new Date().toDateString()
    discardProgress(
      { targetDate: workoutTargetDate, routineId: selectedRoutine?.id, sessionDay: activeWorkout?.session_day },
      dateKey
    )
    setRestEndTime(null)
    setIsRestActive(false)
    setRestSecondsLeft(0)
    setActiveWorkout(null)
    setSelectedRoutine(null)
    setExerciseSets({})
    setActiveExercises([])
    setIsPausedUI(false)
    setView('list')
  }

  const requestDiscardActiveWorkout = () => {
    const completedCount = Object.values(exerciseSets || {}).reduce(
      (acc, sets) => acc + (sets || []).filter(s => s.completed).length,
      0
    )
    if (completedCount === 0) {
      discardActiveWorkout()
      return
    }
    setDeleteConfirmModal({
      isOpen: true,
      workoutId: null,
      workoutTitle: selectedRoutine?.name || 'Entrenamiento',
      workoutDate: workoutTargetDate,
      isExtra: false,
      isDiscardInProgress: true,
      isDeleting: false
    })
  }

  const pauseWorkout = () => {
    try {
      if (selectedRoutine && Object.keys(exerciseSets || {}).length > 0) {
        persistProgress(exerciseSets)
      }
    } catch (err) {
      console.error('Error al guardar progreso de entrenamiento:', err)
    }
    setView('list')
    setActiveWorkout(null)
  }

  const promptDeleteWorkout = (workout) => {
    if (!workout) return
    const isExtra = isExtraWorkout(workout)
    const title = isExtra ? getWorkoutDisplayTitle(workout, routines) : (workout.routine?.name || 'Entrenamiento')
    setDeleteConfirmModal({
      isOpen: true,
      workoutId: workout.id,
      workoutTitle: title,
      workoutDate: workout.date,
      isExtra,
      isDeleting: false
    })
  }

  const confirmDeleteWorkout = async () => {
    if (deleteConfirmModal.isDiscardInProgress) {
      discardActiveWorkout()
      setDeleteConfirmModal({
        isOpen: false,
        workoutId: null,
        workoutTitle: '',
        workoutDate: null,
        isExtra: false,
        isDiscardInProgress: false,
        isDeleting: false
      })
      return
    }
    if (!deleteConfirmModal.workoutId) return
    if (!navigator.onLine) {
      setError('Sin conexión — no se puede eliminar ahora')
      setDeleteConfirmModal(prev => ({ ...prev, isOpen: false, isDeleting: false }))
      return
    }
    setDeleteConfirmModal(prev => ({ ...prev, isDeleting: true }))
    try {
      await workoutService.delete(deleteConfirmModal.workoutId)
      await loadData(false, true)
      setView('list')
      setWorkoutDetail(null)
      setSelectedWorkout(null)
      setDeleteConfirmModal({
        isOpen: false,
        workoutId: null,
        workoutTitle: '',
        workoutDate: null,
        isExtra: false,
        isDeleting: false
      })
    } catch {
      setError('Error al eliminar el entrenamiento')
      setDeleteConfirmModal(prev => ({ ...prev, isDeleting: false }))
    }
  }

  const openSwapModal = (ei) => {
    const currentEx = activeExercises[ei]
    const currentMuscleGroup = getExerciseMuscleGroup(currentEx?.exercise_id) || ''
    setSwapModal({
      isOpen: true,
      exerciseIndex: ei,
      search: '',
      selectedMuscleGroup: currentMuscleGroup,
      makePermanent: false
    })
  }

  const handleSwapExercise = async (newExercise) => {
    if (swapModal.exerciseIndex === null) return
    const ei = swapModal.exerciseIndex
    const currentActive = activeExercises[ei]
    const newExId = parseInt(newExercise.id)
    const origId = currentActive.original_exercise_id || currentActive.exercise_id
    const isPermanent = !!swapModal.makePermanent

    // Si el usuario eligió el mismo ejercicio que ya está en esta posición, solo cerrar
    if (parseInt(currentActive.exercise_id) === newExId) {
      setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '', makePermanent: false })
      return
    }

    // Si el ejercicio elegido ya existe en otra posición de la sesión actual,
    // intercambiamos sus posiciones (y sus series) en lugar de duplicarlo.
    const existingIdx = activeExercises.findIndex((ex, idx) => idx !== ei && parseInt(ex.exercise_id) === newExId)
    if (existingIdx !== -1) {
      const newActiveExercises = [...activeExercises]
      const tmpEx = newActiveExercises[ei]
      newActiveExercises[ei] = newActiveExercises[existingIdx]
      newActiveExercises[existingIdx] = tmpEx
      setActiveExercises(newActiveExercises)

      const nextExerciseSets = {
        ...exerciseSets,
        [ei]: exerciseSets[existingIdx] || [],
        [existingIdx]: exerciseSets[ei] || [],
      }
      setExerciseSets(nextExerciseSets)
      setManualExpandedEx(prev => ({ ...prev, [ei]: true, [existingIdx]: false }))
      persistProgress(nextExerciseSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActiveExercises)

      if (isPermanent && selectedRoutine?.id && !selectedRoutine.is_system) {
        try {
          const activeDayOfWeek = activeWorkout?.session_day || getDayOfWeek(workoutTargetDate || new Date())
          const currentSchedule = { ...(selectedRoutine.schedule || {}) }
          const dayList = [...(currentSchedule[activeDayOfWeek] || [])]
          const rIdxA = dayList[ei] ? ei : dayList.findIndex(e => parseInt(e.exercise_id) === parseInt(origId))
          const rIdxB = dayList.findIndex((e, idx) => idx !== rIdxA && parseInt(e.exercise_id) === newExId)

          if (rIdxA !== -1 && rIdxB !== -1) {
            const tmpDayEx = dayList[rIdxA]
            dayList[rIdxA] = dayList[rIdxB]
            dayList[rIdxB] = tmpDayEx
            currentSchedule[activeDayOfWeek] = dayList

            const updatedRoutine = { ...selectedRoutine, schedule: currentSchedule }
            const payload = {
              name: selectedRoutine.name,
              description: JSON.stringify({
                description: selectedRoutine.description || '',
                schedule: currentSchedule,
                day_descriptions: selectedRoutine.day_descriptions || {}
              }),
              day_of_week: selectedRoutine.day_of_week || 'monday',
              exercise_ids: [],
              is_public: !!selectedRoutine.is_public
            }

            await routineService.update(selectedRoutine.id, payload)
            setSelectedRoutine(updatedRoutine)
            setRoutines(prev => prev.map(r => r.id === selectedRoutine.id ? updatedRoutine : r))

            const cached = cacheGet('routines_raw') || []
            const updatedCache = cached.map(r => r.id === selectedRoutine.id ? { ...r, description: payload.description } : r)
            cacheSet('routines_raw', updatedCache)

            showActiveToast('Orden intercambiado permanentemente en la rutina')
          } else {
            showActiveToast('Orden intercambiado para esta sesión')
          }
        } catch (err) {
          console.error('Error saving permanent routine swap:', err)
          if (err.queued) {
            showActiveToast('Cambio guardado en la rutina (se sincronizará online)')
          }
        }
      } else {
        showActiveToast('Orden intercambiado para esta sesión')
      }

      setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '', makePermanent: false })
      return
    }

    const isSubstituted = !isPermanent && (newExId !== parseInt(origId))

    const updatedExercise = {
      ...currentActive,
      exercise_id: newExId,
      original_exercise_id: isPermanent ? newExId : origId,
      is_substituted: isSubstituted,
    }

    const newActiveExercises = [...activeExercises]
    newActiveExercises[ei] = updatedExercise
    setActiveExercises(newActiveExercises)

    // Check last performance for the NEW exercise
    const lastPerf = getLastPerformanceForExercise(newExId)
    const count = parseInt(updatedExercise.sets) || (exerciseSets[ei]?.length || 3)

    let newSets = []
    if (isCardioEx(newExId)) {
      newSets = [{ duration_minutes: updatedExercise.duration_minutes || 30, completed: false }]
    } else if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
      newSets = Array.from({ length: count }, (_, idx) => {
        const matchingPrevSet = lastPerf.sets[idx] || lastPerf.sets[lastPerf.sets.length - 1]
        return {
          reps: matchingPrevSet?.reps || updatedExercise.reps || 10,
          weight: matchingPrevSet?.weight !== undefined && matchingPrevSet?.weight !== null && matchingPrevSet?.weight !== '' ? String(matchingPrevSet.weight) : '',
          rpe: '',
          completed: false
        }
      })
    } else {
      newSets = Array.from({ length: count }, () => ({
        reps: updatedExercise.reps || 10,
        weight: '',
        rpe: '',
        completed: false
      }))
    }

    const nextExerciseSets = { ...exerciseSets, [ei]: newSets }
    setExerciseSets(nextExerciseSets)
    persistProgress(nextExerciseSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActiveExercises)

    if (isPermanent && selectedRoutine?.id && !selectedRoutine.is_system) {
      try {
        // Usa el día de rutina que realmente se está ejecutando (session_day), no el
        // día calendario real: en una sesión en cola/atrasada ambos pueden diferir
        // (ej. se ejecuta el Lunes atrasado un Miércoles), y escribir con el día
        // calendario corrompía el día equivocado de la rutina.
        const activeDayOfWeek = activeWorkout?.session_day || getDayOfWeek(workoutTargetDate || new Date())
        const currentSchedule = { ...(selectedRoutine.schedule || {}) }
        const dayList = [...(currentSchedule[activeDayOfWeek] || [])]

        if (dayList[ei]) {
          dayList[ei] = {
            ...dayList[ei],
            exercise_id: newExId
          }
        } else {
          const foundIdx = dayList.findIndex(e => parseInt(e.exercise_id) === parseInt(origId))
          if (foundIdx !== -1) {
            dayList[foundIdx] = { ...dayList[foundIdx], exercise_id: newExId }
          }
        }
        currentSchedule[activeDayOfWeek] = dayList

        const updatedRoutine = {
          ...selectedRoutine,
          schedule: currentSchedule
        }

        const payload = {
          name: selectedRoutine.name,
          description: JSON.stringify({
            description: selectedRoutine.description || '',
            schedule: currentSchedule,
            day_descriptions: selectedRoutine.day_descriptions || {}
          }),
          day_of_week: selectedRoutine.day_of_week || 'monday',
          exercise_ids: [],
          is_public: !!selectedRoutine.is_public
        }

        await routineService.update(selectedRoutine.id, payload)
        setSelectedRoutine(updatedRoutine)
        setRoutines(prev => prev.map(r => r.id === selectedRoutine.id ? updatedRoutine : r))

        const cached = cacheGet('routines_raw') || []
        const updatedCache = cached.map(r => r.id === selectedRoutine.id ? { ...r, description: payload.description } : r)
        cacheSet('routines_raw', updatedCache)

        showActiveToast('Ejercicio actualizado permanentemente en la rutina')
      } catch (err) {
        console.error('Error saving permanent routine change:', err)
        if (err.queued) {
          showActiveToast('Cambio guardado en la rutina (se sincronizará online)')
        }
      }
    } else {
      showActiveToast('Ejercicio sustituido para esta sesión')
    }

    setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '', makePermanent: false })
  }

  const openAddExerciseModal = () => {
    setAddExerciseModal({
      isOpen: true,
      search: '',
      selectedMuscleGroup: '',
      makePermanent: true
    })
  }

  const handleAddExerciseToSession = async (exercise) => {
    const newExId = parseInt(exercise.id)
    const isCardio = isCardioEx(newExId)
    const lastPerf = getLastPerformanceForExercise(newExId)
    const isPermanent = !!addExerciseModal.makePermanent
    const newEi = activeExercises.length
    const defaultSetsCount = 3
    const defaultReps = 10
    const defaultRest = 60

    const newExerciseEntry = {
      exercise_id: newExId,
      original_exercise_id: newExId,
      is_substituted: false,
      sets: defaultSetsCount,
      reps: defaultReps,
      rest_seconds: defaultRest,
      order: newEi
    }

    const newActiveExercises = [...activeExercises, newExerciseEntry]
    setActiveExercises(newActiveExercises)

    let newSets = []
    if (isCardio) {
      newSets = [{ duration_minutes: 30, completed: false }]
    } else if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
      newSets = Array.from({ length: defaultSetsCount }, (_, idx) => {
        const matchingPrev = lastPerf.sets[idx] || lastPerf.sets[lastPerf.sets.length - 1]
        return {
          reps: matchingPrev?.reps || defaultReps,
          weight: matchingPrev?.weight !== undefined && matchingPrev?.weight !== null && matchingPrev?.weight !== '' ? String(matchingPrev.weight) : '',
          rpe: '',
          completed: false
        }
      })
    } else {
      newSets = Array.from({ length: defaultSetsCount }, () => ({
        reps: defaultReps,
        weight: '',
        rpe: '',
        completed: false
      }))
    }

    const nextExerciseSets = { ...exerciseSets, [newEi]: newSets }
    setExerciseSets(nextExerciseSets)
    persistProgress(nextExerciseSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActiveExercises)

    if (isPermanent && selectedRoutine?.id && !selectedRoutine.is_system) {
      try {
        // Mismo motivo que en handleSwapExercise: usar el día de sesión real, no el
        // día calendario, para no empujar el ejercicio al día equivocado de la rutina.
        const activeDayOfWeek = activeWorkout?.session_day || getDayOfWeek(workoutTargetDate || new Date())
        const currentSchedule = { ...(selectedRoutine.schedule || {}) }
        const dayList = [...(currentSchedule[activeDayOfWeek] || [])]

        dayList.push({
          exercise_id: newExId,
          sets: defaultSetsCount,
          reps: defaultReps,
          rest_seconds: defaultRest,
          notes: ''
        })
        currentSchedule[activeDayOfWeek] = dayList

        const updatedRoutine = {
          ...selectedRoutine,
          schedule: currentSchedule
        }

        const payload = {
          name: selectedRoutine.name,
          description: JSON.stringify({
            description: selectedRoutine.description || '',
            schedule: currentSchedule,
            day_descriptions: selectedRoutine.day_descriptions || {}
          }),
          day_of_week: selectedRoutine.day_of_week || 'monday',
          exercise_ids: [],
          is_public: !!selectedRoutine.is_public
        }

        await routineService.update(selectedRoutine.id, payload)
        setSelectedRoutine(updatedRoutine)
        setRoutines(prev => prev.map(r => r.id === selectedRoutine.id ? updatedRoutine : r))

        const cached = cacheGet('routines_raw') || []
        const updatedCache = cached.map(r => r.id === selectedRoutine.id ? { ...r, description: payload.description } : r)
        cacheSet('routines_raw', updatedCache)

        showActiveToast('Ejercicio añadido permanentemente a la rutina')
      } catch (err) {
        console.error('Error saving permanent routine addition:', err)
        if (err.queued) {
          showActiveToast('Ejercicio añadido a la rutina (se sincronizará online)')
        }
      }
    } else {
      showActiveToast('Ejercicio añadido a la sesión de hoy')
    }

    setAddExerciseModal({ isOpen: false, search: '', selectedMuscleGroup: '', makePermanent: true })
  }

  const swapExercisesInActive = (indexA, indexB) => {
    if (
      indexA === indexB ||
      indexA < 0 ||
      indexB < 0 ||
      indexA >= activeExercises.length ||
      indexB >= activeExercises.length
    ) {
      return
    }

    const newActiveExercises = [...activeExercises]
    const tmpEx = newActiveExercises[indexA]
    newActiveExercises[indexA] = newActiveExercises[indexB]
    newActiveExercises[indexB] = tmpEx
    setActiveExercises(newActiveExercises)

    const nextSets = { ...exerciseSets }
    const setsA = exerciseSets[indexA]
    const setsB = exerciseSets[indexB]
    if (setsB !== undefined) nextSets[indexA] = setsB
    else delete nextSets[indexA]
    if (setsA !== undefined) nextSets[indexB] = setsA
    else delete nextSets[indexB]
    setExerciseSets(nextSets)

    setDoubleLoadOverrides(prev => {
      if (prev[indexA] === undefined && prev[indexB] === undefined) return prev
      const next = { ...prev }
      const valA = prev[indexA]
      const valB = prev[indexB]
      if (valB !== undefined) next[indexA] = valB
      else delete next[indexA]
      if (valA !== undefined) next[indexB] = valA
      else delete next[indexB]
      return next
    })

    setManualExpandedEx(prev => {
      if (prev[indexA] === undefined && prev[indexB] === undefined) return prev
      const next = { ...prev }
      const expA = prev[indexA]
      const expB = prev[indexB]
      if (expB !== undefined) next[indexA] = expB
      else delete next[indexA]
      if (expA !== undefined) next[indexB] = expA
      else delete next[indexB]
      return next
    })

    setOpenNoteIndex(prev => {
      if (prev === indexA) return indexB
      if (prev === indexB) return indexA
      return prev
    })

    persistProgress(nextSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActiveExercises)
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(10) } catch {}
    }
  }

  const removeExerciseFromActive = (ei) => {
    const curSets = exerciseSets[ei] || []
    const hasCompleted = curSets.some(s => s.completed)
    const confirmMsg = hasCompleted
      ? 'Este ejercicio ya tiene series completadas. ¿Seguro que deseas quitarlo de la sesión?'
      : '¿Quitar este ejercicio de la sesión de hoy?'
    if (!confirm(confirmMsg)) return
    const newActive = activeExercises.filter((_, idx) => idx !== ei)
    setActiveExercises(newActive)
    const nextSets = {}
    newActive.forEach((_, newIdx) => {
      const oldIdx = newIdx >= ei ? newIdx + 1 : newIdx
      if (exerciseSets[oldIdx]) {
        nextSets[newIdx] = exerciseSets[oldIdx]
      }
    })
    setExerciseSets(nextSets)
    persistProgress(nextSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActive)
    showActiveToast('Ejercicio quitado de la sesión')
  }

  const handleRevertExercise = (ei) => {
    const currentActive = activeExercises[ei]
    if (!currentActive?.is_substituted || !currentActive?.original_exercise_id) return
    const origId = currentActive.original_exercise_id
    const origExObj = exercises.find(e => e.id === origId)
    if (origExObj) {
      setSwapModal(prev => ({ ...prev, exerciseIndex: ei }))
      // Perform revert
      const updatedExercise = {
        ...currentActive,
        exercise_id: origId,
        original_exercise_id: origId,
        is_substituted: false,
      }

      const newActiveExercises = [...activeExercises]
      newActiveExercises[ei] = updatedExercise
      setActiveExercises(newActiveExercises)

      const lastPerf = getLastPerformanceForExercise(origId)
      const count = parseInt(updatedExercise.sets) || (exerciseSets[ei]?.length || 3)

      let newSets = []
      if (isCardioEx(origId)) {
        newSets = [{ duration_minutes: updatedExercise.duration_minutes || 30, completed: false }]
      } else if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
        newSets = Array.from({ length: count }, (_, idx) => {
          const matchingPrevSet = lastPerf.sets[idx] || lastPerf.sets[lastPerf.sets.length - 1]
          return {
            reps: matchingPrevSet?.reps || updatedExercise.reps || 10,
            weight: matchingPrevSet?.weight !== undefined && matchingPrevSet?.weight !== null && matchingPrevSet?.weight !== '' ? String(matchingPrevSet.weight) : '',
            rpe: '',
            completed: false
          }
        })
      } else {
        newSets = Array.from({ length: count }, () => ({
          reps: updatedExercise.reps || 10,
          weight: '',
          rpe: '',
          completed: false
        }))
      }

      const nextExerciseSets = { ...exerciseSets, [ei]: newSets }
      setExerciseSets(nextExerciseSets)
      persistProgress(nextExerciseSets, workoutTargetDate, selectedRoutine, workoutStartTime, activeWorkout?.id, newActiveExercises)
    }
  }

  const copyFirstSetToAll = (ei) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      if (!cur.length) return p
      const base = cur[0]
      const baseWeight = base.weight !== undefined && base.weight !== null ? String(base.weight) : ''
      const baseReps = base.reps || 10
      const updated = cur.map((s, idx) => {
        if (idx === 0) return s
        return {
          ...s,
          weight: baseWeight !== '' ? baseWeight : s.weight,
          reps: baseReps || s.reps
        }
      })
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })
  }

  const applyLastPerformanceToAll = (ei, lastPerf, targetReps) => {
    if (!lastPerf) return
    setExerciseSets(p => {
      const cur = p[ei] || []
      const updated = cur.map((s, idx) => {
        const matchingPrev = lastPerf.sets?.[idx] || lastPerf.sets?.[lastPerf.sets.length - 1]
        return {
          ...s,
          weight: matchingPrev?.weight !== undefined && matchingPrev?.weight !== null ? String(matchingPrev.weight) : (lastPerf.lastWeight !== undefined ? String(lastPerf.lastWeight) : s.weight),
          reps: matchingPrev?.reps || lastPerf.lastReps || targetReps || s.reps || 10
        }
      })
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })
  }

  const addSet = (ei) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      const last = cur[cur.length - 1]
      const next = { ...p, [ei]: [...cur, { reps: last?.reps || 10, weight: last?.weight || '', rpe: '', completed: false }] }
      persistProgress(next)
      return next
    })
  }
  const digitCount = (v) => (String(v).match(/\d/g) || []).length
  const updateSet = (ei, si, field, val) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      const updated = cur.map((s, i) => i === si ? { ...s, [field]: val } : s)
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })
  }
  const toggleSetComplete = (ei, si) => {
    const cur = exerciseSets[ei] || []
    const currentSet = cur[si] || {}
    const wasCompleted = !!currentSet.completed
    const nextCompleted = !wasCompleted

    const ex = activeExercises[ei] || selectedRoutine?.schedule?.[getDayOfWeek(workoutTargetDate || new Date())]?.[ei]
    const lastPerf = getLastPerformanceForExercise(ex?.exercise_id)
    const exUnit = getExerciseUnit(ex)

    let resolvedSetForFeedback = { ...currentSet }
    setExerciseSets(p => {
      const list = p[ei] || []
      const updated = list.map((s, i) => {
        if (i !== si) return s
        if (!wasCompleted) {
          // 1-Tap Auto-fill: Resolve ghost weight & reps if empty
          let resolvedWeight = s.weight
          if (resolvedWeight === '' || resolvedWeight === undefined || resolvedWeight === null) {
            for (let prevIdx = si - 1; prevIdx >= 0; prevIdx--) {
              if (list[prevIdx]?.weight !== '' && list[prevIdx]?.weight !== undefined && list[prevIdx]?.weight !== null) {
                resolvedWeight = String(list[prevIdx].weight)
                break
              }
            }
            if (resolvedWeight === '' && lastPerf?.lastWeight !== undefined && lastPerf?.lastWeight !== null) {
              resolvedWeight = String(fromKg(lastPerf.lastWeight, exUnit))
            }
          }

          let resolvedReps = s.reps
          if (resolvedReps === '' || resolvedReps === undefined || resolvedReps === null) {
            resolvedReps = list[si - 1]?.reps || lastPerf?.lastReps || ex?.reps || 10
          }

          const estimatedRpe = s.isWarmup ? '' : estimateRpe(resolvedWeight, resolvedReps, exUnit, lastPerf)

          resolvedSetForFeedback = { ...s, weight: resolvedWeight, reps: resolvedReps, rpe: estimatedRpe, completed: true }
          return resolvedSetForFeedback
        }
        return { ...s, completed: false }
      })
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })

    if (nextCompleted) {
      // Check if all sets of this exercise will now be completed
      const willAllSetsBeCompleted = cur.every((s, idx) => idx === si ? true : s.completed)

      if (willAllSetsBeCompleted) {
        // Find next pending exercise (first check subsequent exercises, then any remaining in the workout)
        let nextEi = activeExercises.findIndex((_, idx) => {
          if (idx <= ei) return false
          const otherSets = exerciseSets[idx] || []
          return !otherSets.every(s => s.completed)
        })

        if (nextEi === -1) {
          nextEi = activeExercises.findIndex((_, idx) => {
            if (idx === ei) return false
            const otherSets = exerciseSets[idx] || []
            return !otherSets.every(s => s.completed)
          })
        }

        setManualExpandedEx(p => {
          const next = { ...p, [ei]: false }
          if (nextEi !== -1) {
            next[nextEi] = true
          }
          return next
        })

        const nextEx = nextEi !== -1 ? activeExercises[nextEi] : null
        const nextExName = nextEx ? getExerciseName(nextEx.exercise_id) : null

        // Real data-driven progress feedback instead of static quotes
        const volMult = getExerciseVolumeMultiplier(ex, ei)
        const effectiveSets = cur.map((s, idx) => (idx === si ? resolvedSetForFeedback : s)).filter(s => !s.isWarmup)
        const todayVolKg = Math.round(effectiveSets.reduce((acc, s) => acc + toKg(s.weight, exUnit) * (parseInt(s.reps) || 0) * volMult, 0))
        const maxTodayKg = effectiveSets.reduce((mx, s) => Math.max(mx, toKg(s.weight, exUnit)), 0)
        const best1RM = effectiveSets.reduce((mx, s) => {
          const wKg = toKg(s.weight, exUnit)
          const r = parseInt(s.reps) || 0
          if (wKg <= 0 || r <= 0) return mx
          const est = r === 1 ? wKg : Math.round(wKg * (1 + r / 30))
          return Math.max(mx, est)
        }, 0)

        let progressMsg = MOTIVATIONAL_REST_QUOTES[0]
        if (lastPerf?.sets?.length) {
          const lastVolKg = Math.round(lastPerf.sets.reduce((acc, s) => acc + (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0) * volMult, 0))
          const diffKg = todayVolKg - lastVolKg
          const pct = lastVolKg > 0 ? Math.round((diffKg / lastVolKg) * 100) : 0
          if (lastPerf.prWeight > 0 && maxTodayKg > lastPerf.prWeight) {
            const displayMax = fromKg(maxTodayKg, exUnit)
            progressMsg = `¡Nuevo récord! ${displayMax} ${exUnit} · ${todayVolKg.toLocaleString()} kg vol.${best1RM > 0 ? ` (1RM est. ${best1RM} kg)` : ''}`
          } else if (diffKg > 0) {
            progressMsg = `¡Superado! +${diffKg.toLocaleString()} kg (+${pct}%) vs tu última sesión`
          } else if (diffKg === 0 && todayVolKg > 0) {
            progressMsg = `Marca igualada: ${todayVolKg.toLocaleString()} kg de volumen`
          } else if (todayVolKg > 0) {
            const pctOfLast = lastVolKg > 0 ? Math.round((todayVolKg / lastVolKg) * 100) : 100
            progressMsg = `${todayVolKg.toLocaleString()} kg completados (${pctOfLast}% de tu última marca)`
          }
        } else if (todayVolKg > 0) {
          progressMsg = `Primera marca registrada: ${todayVolKg.toLocaleString()} kg vol.${best1RM > 0 ? ` · 1RM est. ${best1RM} kg` : ''}`
        }

        if (nextEx) {
          // ⏱️ 2 minutos (120s) de descanso entre ejercicios
          const targetRest = 120
          restSyncReadyRef.current = true
          setTotalRestSeconds(targetRest)
          setRestSecondsLeft(targetRest)
          setRestEndTime(Date.now() + targetRest * 1000)
          setIsRestActive(true)
          setRestInfo({
            exerciseName: getExerciseName(ex?.exercise_id) || 'Ejercicio',
            setNumber: null,
            totalSets: null,
            isBetweenExercises: true,
            motivationalQuote: progressMsg,
            nextExerciseName: nextExName,
            targetExerciseIndex: nextEi
          })
        } else {
          // 🎉 ¡Último set del último ejercicio completado! Todo el entrenamiento ha concluido.
          // No se inicia cronómetro de descanso porque ya se finalizó.
          restSyncReadyRef.current = true
          setIsRestActive(false)
          setRestSecondsLeft(0)
          setRestEndTime(null)
        }
      } else {
        // Serie completada dentro del mismo ejercicio (descanso más corto si es calentamiento)
        const targetRest = currentSet.isWarmup ? 45 : getExerciseRestSeconds(ex)
        restSyncReadyRef.current = true
        setTotalRestSeconds(targetRest)
        setRestSecondsLeft(targetRest)
        setRestEndTime(Date.now() + targetRest * 1000)
        setIsRestActive(true)
        setRestInfo({
          exerciseName: getExerciseName(ex?.exercise_id) || 'Ejercicio',
          setNumber: si + 1,
          totalSets: Math.max(parseInt(ex?.sets) || 0, cur.length),
          isBetweenExercises: false,
          isWarmupRest: !!currentSet.isWarmup,
          exerciseRef: ex
        })
      }
    }
  }
  const removeSet = (ei, si) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      if (cur.length <= 1 || cur[si]?.completed) return p
      const next = { ...p, [ei]: cur.filter((_, i) => i !== si) }
      persistProgress(next)
      return next
    })
  }
  const toggleSetWarmup = (ei, si) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      if (cur[si]?.completed) return p
      const updated = cur.map((s, i) => (i === si ? { ...s, isWarmup: !s.isWarmup } : s))
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })
  }

  const getProgressiveOverloadSuggestion = (ex, lastPerf, currentSets = []) => {
    const unit = getExerciseUnit(ex)
    const isDb = isDumbbellExerciseName(getExerciseName(ex?.exercise_id))
    const { minReps, maxReps, isRange } = parseRepRange(ex?.reps)

    const withLiveSessionOverride = (baseProg) => {
      if (!Array.isArray(currentSets) || currentSets.length === 0) return baseProg
      const workingSets = currentSets.filter(s => s && !s.isWarmup)
      if (workingSets.length === 0) return baseProg

      // Buscar el mayor peso efectivo introducido o completado en esta sesión
      // (priorizando series completadas previas y también el peso aumentado en la serie activa)
      let bestLiveWeight = 0
      let bestLiveReps = null
      let fromCompleted = false

      for (const s of workingSets) {
        const w = parseFloat(s.weight)
        if (!Number.isFinite(w) || w <= 0) continue
        const r = parseInt(s.reps, 10)
        if (w > bestLiveWeight || (w === bestLiveWeight && s.completed && !fromCompleted)) {
          bestLiveWeight = w
          bestLiveReps = Number.isFinite(r) && r > 0 ? r : null
          fromCompleted = Boolean(s.completed)
        }
      }

      const baseTargetW = baseProg?.targetWeight != null ? parseFloat(baseProg.targetWeight) : null
      if (bestLiveWeight > 0 && (baseTargetW === null || bestLiveWeight > baseTargetW)) {
        const cleanWeight = Math.round(bestLiveWeight * 100) / 100
        const targetReps = bestLiveReps ?? baseProg?.targetReps ?? (isRange ? minReps : maxReps)
        return {
          ...baseProg,
          type: 'increase_weight',
          title: fromCompleted ? 'Mantener nuevo peso' : 'Nuevo peso en sesión',
          text: `Aplicar ${cleanWeight} ${unit}${targetReps ? ` × ${targetReps} reps` : ''} a las series pendientes.`,
          targetWeight: cleanWeight,
          targetReps,
          actionLabel: (isRange && targetReps)
            ? `Aplicar ${cleanWeight}${unit} × ${targetReps}`
            : `Aplicar ${cleanWeight}${unit}`,
        }
      }
      return baseProg
    }

    if (!lastPerf || ((lastPerf.lastWeight === undefined || lastPerf.lastWeight === null || lastPerf.lastWeight === '') && !lastPerf.lastReps)) {
      return withLiveSessionOverride({
        type: 'initial',
        title: 'Primera sesión',
        text: 'Empieza con una carga moderada para calibrar tu esfuerzo (RPE 7–8).',
        targetWeight: null,
        targetReps: minReps,
        actionLabel: null,
      })
    }
    const lastWeight = fromKg(parseFloat(lastPerf.lastWeight) || 0, unit)
    const lastReps = parseInt(lastPerf.lastReps) || 0
    const lastRpe = parseFloat(lastPerf.lastRpe || lastPerf.rpe) || 8
    const prevSets = lastPerf.sets || []
    const allHitMax = prevSets.length > 0 && prevSets.every(s => (parseInt(s.reps) || 0) >= maxReps)
    const minAchievedReps = prevSets.length > 0
      ? Math.min(...prevSets.map(s => parseInt(s.reps) || 0))
      : lastReps

    const step = unit === 'lb'
      ? (isDb ? 2.5 : 5)
      : (isDb ? 2 : (lastWeight < 20 ? (lastWeight < 10 ? 1 : 1.25) : 2.5))

    if (isRange) {
      if (allHitMax && lastWeight > 0) {
        const nextWeight = Math.round((lastWeight + step) * 10) / 10
        return withLiveSessionOverride({
          type: 'increase_weight',
          title: 'Doble progresión: subir carga',
          text: `Completaste ${maxReps} reps en todo. Sube a ${nextWeight} ${unit} × ${minReps} reps.`,
          targetWeight: nextWeight,
          targetReps: minReps,
          actionLabel: `Aplicar ${nextWeight}${unit} × ${minReps}`,
        })
      }
      if (minAchievedReps >= minReps) {
        const nextReps = Math.min(maxReps, minAchievedReps + 1)
        return withLiveSessionOverride({
          type: 'increase_reps',
          title: 'Doble progresión: subir reps',
          text: `Mantén ${lastWeight} ${unit} y busca ${nextReps} reps (rango ${minReps}–${maxReps}).`,
          targetWeight: lastWeight > 0 ? lastWeight : null,
          targetReps: nextReps,
          actionLabel: lastWeight > 0 ? `Usar ${lastWeight}${unit} × ${nextReps}` : `Meta: ${nextReps} reps`,
        })
      }
      return withLiveSessionOverride({
        type: 'consolidate',
        title: 'Consolidar rango',
        text: `Última vez: ${lastWeight} ${unit} × ${minAchievedReps}. Busca llegar a ${minReps} reps.`,
        targetWeight: lastWeight > 0 ? lastWeight : null,
        targetReps: minReps,
        actionLabel: lastWeight > 0 ? `Usar ${lastWeight}${unit} × ${minReps}` : null,
      })
    }

    if (lastReps >= maxReps) {
      const nextWeight = Math.round((lastWeight + step) * 10) / 10
      if (lastRpe <= 8 && lastWeight > 0) {
        return withLiveSessionOverride({
          type: 'increase_weight',
          title: 'Sobrecarga sugerida',
          text: `Meta hoy: ${nextWeight} ${unit} × ${maxReps} reps (+${step} ${unit} vs última sesión).`,
          targetWeight: nextWeight,
          targetReps: maxReps,
          actionLabel: `Aplicar ${nextWeight}${unit}`,
        })
      } else {
        return withLiveSessionOverride({
          type: 'increase_reps',
          title: 'Sobrecarga en reps',
          text: `Mantén ${lastWeight} ${unit} y busca ${lastReps + 1} reps con técnica limpia.`,
          targetWeight: lastWeight > 0 ? lastWeight : null,
          targetReps: lastReps + 1,
          actionLabel: `Meta: ${lastReps + 1} reps`,
        })
      }
    } else {
      return withLiveSessionOverride({
        type: 'consolidate',
        title: 'Consolidar carga',
        text: `Última vez: ${lastWeight} ${unit} × ${lastReps}. Hoy busca alcanzar ${maxReps} reps.`,
        targetWeight: lastWeight > 0 ? lastWeight : null,
        targetReps: maxReps,
        actionLabel: lastWeight > 0 ? `Usar ${lastWeight}${unit} × ${maxReps}` : null,
      })
    }
  }

  const applySmartOverload = (ei, prog) => {
    if (!prog) return
    setExerciseSets(p => {
      const cur = p[ei] || []
      const updated = cur.map(s => {
        if (s.completed || s.isWarmup) return s
        return {
          ...s,
          weight: prog.targetWeight != null ? String(prog.targetWeight) : s.weight,
          reps: prog.targetReps != null ? String(prog.targetReps) : s.reps,
        }
      })
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })
  }

  // Converts a Date to a local datetime string without timezone offset
  // so PostgreSQL TIMESTAMP WITHOUT TIME ZONE stores the correct local day.
  const toLocalISOString = (date) => {
    const pad = n => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  }

  const handleRequestFinish = () => {
    const targetDate = workoutTargetDate || new Date()
    const targetDay = activeWorkout?.session_day || getDayOfWeek(targetDate)
    const isEditing = activeWorkout?.id != null
    const exercisesToSave = activeExercises.length > 0 ? activeExercises : (selectedRoutine?.schedule?.[targetDay] || [])

    let totalCompletedSets = 0
    let totalSetsCount = 0
    let totalVolKg = 0
    let completedExCount = 0
    const breakdown = []

    exercisesToSave.forEach((ex, i) => {
      const sets = exerciseSets[i] || []
      const cardio = isCardioEntry(ex)
      const completedList = isEditing ? sets : sets.filter(s => s.completed)
      totalSetsCount += sets.length
      totalCompletedSets += completedList.length

      const allDone = cardio ? (sets[0]?.completed || isEditing) : (sets.length > 0 && sets.every(s => s.completed))
      if (allDone) completedExCount++

      let maxWeight = 0
      let maxReps = 0
      let exVol = 0

      const volMult = getExerciseVolumeMultiplier(ex, i)
      const exUnit = getExerciseUnit(ex)
      completedList.forEach(s => {
        if (s.isWarmup) return
        const w = toKg(s.weight, exUnit)
        const r = parseInt(s.reps) || 0
        if (w > maxWeight) {
          maxWeight = w
          maxReps = r
        }
        exVol += (w * r * volMult)
        totalVolKg += (w * r * volMult)
      })
      exVol = Math.round(exVol)

      if (completedList.length > 0) {
        breakdown.push({
          name: getExerciseName(ex.exercise_id),
          muscleGroup: getExerciseMuscleGroup(ex.exercise_id),
          isCardio: cardio,
          cardioMinutes: cardio ? (parseInt(sets[0]?.duration_minutes || ex.duration_minutes || 30)) : 0,
          setsCount: completedList.length,
          maxWeight: maxWeight > 0 ? maxWeight : null,
          maxReps: maxReps > 0 ? maxReps : null,
          volume: exVol
        })
      }
    })

    if (totalCompletedSets === 0 && !isEditing) {
      setError('Completa al menos un set para finalizar el entrenamiento')
      return
    }

    // Smart duration calculation to prevent multi-day / abnormal session times
    let rawElapsed = 0
    if (workoutStartTime) {
      const ms = new Date().getTime() - new Date(workoutStartTime).getTime()
      rawElapsed = Math.max(1, Math.round(ms / 60000))
    }

    const isDifferentDay = workoutStartTime && new Date(workoutStartTime).toDateString() !== new Date().toDateString()
    const isDesfasadoOrOvernight = rawElapsed > 180 || isDifferentDay

    let duration = 0
    let wasDurationAdjusted = false

    if (isEditing && !workoutStartTime) {
      duration = activeWorkout?.duration_minutes || 60
    } else if (isDesfasadoOrOvernight) {
      // Estimate realistic routine duration based on exercises & completed sets
      let estimated = 0
      exercisesToSave.forEach((ex, i) => {
        const sets = exerciseSets[i] || []
        if (isCardioEx(ex.exercise_id)) {
          estimated += parseInt(sets[0]?.duration_minutes || ex.duration_minutes || 30, 10) || 30
        } else {
          const completedCount = sets.filter(s => s.completed).length
          const count = completedCount > 0 ? completedCount : (parseInt(ex.sets, 10) || 3)
          estimated += Math.round(count * 2.5)
        }
      })
      duration = Math.min(120, Math.max(30, estimated || 60))
      wasDurationAdjusted = true
    } else {
      duration = rawElapsed > 0 ? rawElapsed : (activeWorkout?.duration_minutes || 60)
    }

    const currentWeekCount = (workouts || []).length + (isEditing ? 0 : 1)

    setWorkoutSummaryModal({
      isOpen: true,
      data: {
        routineName: selectedRoutine?.name || 'Entrenamiento',
        durationMinutes: duration,
        wasDurationAdjusted,
        rawElapsed,
        totalVolumeKg: totalVolKg,
        totalSets: totalSetsCount,
        completedSets: totalCompletedSets,
        completedExercises: completedExCount,
        totalExercises: exercisesToSave.length,
        exerciseBreakdown: breakdown,
        weekWorkoutCount: currentWeekCount
      }
    })
  }

  const saveWorkout = async (customDuration) => {
    const targetDate = workoutTargetDate || new Date()
    const targetDay = activeWorkout?.session_day || getDayOfWeek(targetDate)
    const isEditing = activeWorkout?.id != null
    const exercisesToSave = activeExercises.length > 0 ? activeExercises : (selectedRoutine.schedule[targetDay] || [])

    const wkExercises = exercisesToSave.map((ex, i) => {
      const sets = exerciseSets[i] || []
      let toInclude
      if (isCardioEx(ex.exercise_id)) {
        const entry = sets[0]
        toInclude = entry?.completed || isEditing
          ? [{ reps: parseInt(entry?.duration_minutes || 0), weight: 0, rpe: null }]
          : []
      } else {
        const exUnit = getExerciseUnit(ex)
        const filtered = isEditing
          ? sets.filter(s => s.completed || (s.reps !== '' && parseInt(s.reps) > 0))
          : sets.filter(s => s.completed)
        const workingSets = filtered.filter(s => !s.isWarmup)
        const setsToPersist = workingSets.length > 0 ? workingSets : filtered
        toInclude = setsToPersist.map(s => ({ reps: parseInt(s.reps)||0, weight: toKg(s.weight, exUnit), rpe: s.rpe ? parseInt(s.rpe) : null }))
      }
      return { exercise_id: parseInt(ex.exercise_id), order: i, sets: toInclude }
    }).filter(ex => ex.sets.length > 0)

    if (!wkExercises.length) { setError('Completa al menos un set para guardar'); return }
    setSaving(true)
    try {
      let finalDuration = 60
      if (typeof customDuration === 'number' && customDuration > 0) {
        finalDuration = customDuration
      } else if (workoutSummaryModal.data?.durationMinutes) {
        finalDuration = workoutSummaryModal.data.durationMinutes
      } else if (workoutStartTime) {
        const elapsed = Math.round((new Date() - workoutStartTime) / 60000)
        finalDuration = elapsed > 180 ? 60 : Math.max(1, elapsed)
      } else {
        finalDuration = activeWorkout?.duration_minutes || 60
      }

      if (isEditing) {
        await workoutService.update(activeWorkout.id, {
          routine_id: selectedRoutine.id,
          duration_minutes: finalDuration,
          exercises: wkExercises,
          session_day: targetDay,
          date: activeWorkout.date || toLocalISOString(targetDate)
        })
      } else {
        await workoutService.create({
          routine_id: selectedRoutine.id,
          duration_minutes: finalDuration,
          exercises: wkExercises,
          session_day: targetDay,
          ...(workoutTargetDate && { date: toLocalISOString(workoutTargetDate) })
        })
      }
      const dateKey = (workoutTargetDate || new Date()).toDateString()
      const savedRoutineId = selectedRoutine?.id
      const savedSessionDay = activeWorkout?.session_day
      const savedTargetDate = workoutTargetDate
      setWorkoutSummaryModal({ isOpen: false, data: null })
      setView('list'); setActiveWorkout(null); setActiveExercises([]); setExerciseSets({}); setWorkoutStartTime(null)
      discardProgress(
        { targetDate: savedTargetDate, routineId: savedRoutineId, sessionDay: savedSessionDay },
        dateKey
      )
      setRestEndTime(null)
      setIsRestActive(false)
      setRestSecondsLeft(0)
      await loadData(false, true)
      const newCount = (workouts.length || 0) + (isEditing ? 0 : 1)
      const msg = getCompletionMsg(newCount)
      setSuccessMessage(msg)
      setTimeout(() => setSuccessMessage(''), 5000)
    } catch (err) {
      if (err.queued) {
        const dateKey = (workoutTargetDate || new Date()).toDateString()
        discardProgress(
          { targetDate: workoutTargetDate, routineId: selectedRoutine?.id, sessionDay: activeWorkout?.session_day },
          dateKey
        )
        setRestEndTime(null)
        setIsRestActive(false)
        setRestSecondsLeft(0)
        setWorkoutSummaryModal({ isOpen: false, data: null })
        setView('list'); setActiveWorkout(null); setActiveExercises([]); setExerciseSets({}); setWorkoutStartTime(null)
      } else {
        setError(err.response?.data?.detail || 'Error al guardar')
      }
    }
    finally { setSaving(false) }
  }

  const loadWorkoutDetail = async (workout) => {
    const w = unpackWorkout(workout)
    setSelectedWorkout(w)
    setWorkoutDetail(w)
    if (w.routine_id) {
      const assoc = routines.find(r => r.id === w.routine_id)
      if (assoc) setSelectedRoutine(assoc)
    }
    // Transición visual instantánea (0ms de retraso percibido)
    setView('detail')

    // Si es un entrenamiento extra, todos los datos ya están en memoria en el objeto workout
    if (isExtraWorkout(w)) {
      setLoadingDetail(false)
      return
    }

    // Si ya contiene ejercicios y sets detallados, no hace falta volver a pedirlo
    if (w.exercises && w.exercises.length > 0 && w.exercises[0].sets) {
      setLoadingDetail(false)
      return
    }

    // En segundo plano enriquecemos con los sets completos para entrenamientos de rutina
    setLoadingDetail(true)
    try {
      const fetched = await workoutService.getById(workout.id)
      if (fetched) {
        setWorkoutDetail(prev => ({ ...prev, ...fetched }))
        if (fetched.routine_id) {
          const assoc = routines.find(r => r.id === fetched.routine_id)
          if (assoc) setSelectedRoutine(assoc)
        }
      }
    } catch {
      // El detalle básico ya se está mostrando correctamente
    } finally {
      setLoadingDetail(false)
    }
  }

  const getWeeklyStats = () => {
    if (!workouts?.length) return { totalWorkouts: 0, totalSets: 0, totalDuration: 0 }
    return {
      totalWorkouts: workouts.length,
      totalSets: workouts.reduce((a,w) => a + (w.total_sets || 0), 0),
      totalDuration: workouts.reduce((a,w) => a + (w.duration_minutes||0), 0)
    }
  }

  const getMissedDays = () => {
    if (weekOffset < 0) return []
    if (!activeRoutineId) return []
    const routine = routines.find(r => r.id === parseInt(activeRoutineId))
    if (!routine) return []
    const queue = getWeeklyRoutineQueue(routine, workouts, weekOffset)
    return queue.queuedSessions
      .filter(qs => qs.isPast && !dismissedMissedDays[qs.date.toDateString()])
      .map(qs => ({
        date: qs.date,
        dayName: qs.dayName,
        label: qs.label,
        count: qs.exerciseCount,
        plannedExercises: qs.plannedExercises,
        routine
      }))
  }

  const getDayMotivation = (weekCount, isRestDay) => {
    if (isRestDay) return 'Día de descanso — tus músculos se reparan y crecen hoy'
    if (weekCount === 0) return '¡Primera sesión de la semana! Arranca fuerte'
    if (weekCount === 1) return '¡Buen inicio! Un entreno en la semana'
    if (weekCount === 2) return '¡Buen ritmo! Dos sesiones y contando'
    if (weekCount === 3) return '¡Consistencia total! Tres entrenamientos esta semana'
    if (weekCount >= 4) return `¡Semana brutal! ${weekCount} sesiones — eres imparable`
    return '¡Vamos a entrenar!'
  }

  const getCompletionMsg = (weekCount) => {
    if (weekCount === 1) return '¡Primera sesión de la semana lista!'
    if (weekCount === 2) return '¡Dos seguidos! El ritmo está tomando forma'
    if (weekCount === 3) return '¡Tres esta semana! La consistencia es tu superpoder'
    if (weekCount >= 4) return `¡${weekCount} sesiones esta semana! Rendimiento de élite`
    return '¡Entrenamiento guardado!'
  }

  // ── RENDER LIST ──────────────────────────────────────────────────────────────
  const renderListView = () => {
    const stats = getWeeklyStats()
    const todayKey = new Date().toDateString()
    const todayProgress = savedProgressMap[todayKey]

    return (
      <div style={{display:'flex',flexDirection:'column',gap:'20px'}}>

        {/* Stats: resumen semanal consistente con los KPI del Dashboard */}
        <div className="nrc-metric-strip">
          {[
            { label: 'Entrenos', value: stats.totalWorkouts, Icon: Activity },
            { label: 'Series', value: stats.totalSets, Icon: Flame },
            { label: 'Tiempo', value: formatDuration(stats.totalDuration), Icon: Clock },
          ].map(({ label, value, Icon }, i) => (
            <div key={i} className="nrc-metric-strip-item is-kpi-card">
              <div className="nrc-metric-strip-head">
                <span className="nrc-metric-strip-label">{label}</span>
                <Icon size={15} strokeWidth={1.75} className="nrc-metric-strip-icon" />
              </div>
              <div className="nrc-metric-strip-value">{value}</div>
            </div>
          ))}
        </div>

        {/* Banner de éxito iOS 26 sin bordes */}
        {successMessage && (
          <div className="ios-status-banner">
            <span className="ios-status-banner-icon">
              <CheckCircle2 size={20} strokeWidth={2.2} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="ios-status-banner-title">Entrenamiento guardado</div>
              <p className="ios-status-banner-text">{successMessage}</p>
            </div>
          </div>
        )}

        {/* Banner de pausa solo si es el entrenamiento de HOY */}
        {todayProgress && (() => {
          const pausedRoutine = routines.find(r => String(r.id) === String(todayProgress.routineId))
          if (!pausedRoutine) return null
          const pausedDay = todayProgress.sessionDay || getDayOfWeek(new Date())
          const pausedExList = pausedRoutine.schedule?.[pausedDay] || []
          const pausedMuscles = getMuscleGroups(pausedExList)
          const setsMap = todayProgress.exerciseSets || {}
          const completedSets = Object.values(setsMap).reduce((acc, sets) => acc + sets.filter(s => s.completed).length, 0)
          const totalSets = Object.values(setsMap).reduce((acc, sets) => acc + sets.length, 0)
          const elapsed = todayProgress.startTime
            ? Math.floor((Date.now() - new Date(todayProgress.startTime)) / 60000)
            : null
          const liveTitle = pausedMuscles.length > 0
            ? `${getDayLabel(pausedDay)} · ${pausedMuscles.join(', ')}`
            : `${getDayLabel(pausedDay)} · ${pausedRoutine.name}`
          const progressPct = totalSets > 0 ? Math.min(100, Math.round((completedSets / totalSets) * 100)) : 0
          return (
            <div
              className="nrc-live-card has-dismiss"
              onClick={() => restoreProgress(todayProgress)}
              style={{ cursor: 'pointer' }}
            >
              <div className="nrc-live-header">
                <span className="nrc-live-badge">
                  <span className="nrc-live-dot" />
                  En progreso
                </span>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); discardProgress(todayProgress) }}
                  className="nrc-live-dismiss"
                  title="Descartar progreso"
                  aria-label="Descartar progreso"
                >
                  <X size={14} strokeWidth={2.2} />
                </button>
              </div>
              <div className="nrc-live-row">
                <div className="nrc-live-body">
                  <div className="nrc-live-title">{liveTitle}</div>
                  <div className="nrc-live-subtitle">
                    {completedSets}/{totalSets} series{elapsed !== null ? ` · ${elapsed} min` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); restoreProgress(todayProgress) }}
                  className="fitness-play-btn"
                  aria-label="Continuar entrenamiento"
                  title="Continuar entrenamiento"
                  style={{ flexShrink: 0 }}
                >
                  <Play size={20} fill="currentColor" strokeWidth={2} style={{ marginLeft: 2 }} />
                </button>
              </div>
              <div className="nrc-live-progress-track">
                <div className="nrc-live-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          )
        })()}

        {/* Iniciar */}
        <div className="dash-section" style={{ paddingTop: 0, paddingBottom: 14 }}>
          {routines.length === 0 ? (
            <div className="empty"><p>Sin rutinas creadas</p><button className="btn" onClick={() => navigateTo('routines')}>Crear rutina</button></div>
          ) : !activeRoutineId ? (
            <div className="empty">
              <p>Sin rutina activa</p>
              <p className="empty-sub">Ve a Rutinas y activa una para esta semana</p>
              <button className="btn" style={{marginTop:16}} onClick={() => navigateTo('routines')}>Seleccionar rutina</button>
            </div>
          ) : (() => {
            const routine = routines.find(r => r.id === parseInt(activeRoutineId))
            if (!routine) return <div className="empty"><p>Rutina activa no encontrada</p></div>
            const currentWeekWorkouts = getCurrentWeekWorkouts()
            const today = getDayOfWeek(new Date())
            const todayExList = routine.schedule?.[today] || []
            const cnt = todayExList.length
            const todayWorkout = getTodayWorkout()
            const done = !!todayWorkout
            const isRestDay = cnt === 0
            const muscleGroups = getMuscleGroups(todayExList)
            const motivation = getDayMotivation(currentWeekWorkouts.length, isRestDay)
            const pendingList = getPendingSessionsForToday(routine)

            const queueStatus = getWeeklyRoutineQueue(routine, currentWeekWorkouts, 0)
            const completedSessionDay = todayWorkout ? getWorkoutSessionDay(todayWorkout, routine) : null
            const nextQueuedSession = queueStatus.nextQueuedSession
            const todayDisplacedSession = queueStatus.todayDisplacedSession

            // When done, show the routine that was actually completed (may differ from active)
            const completedRoutine = done ? routines.find(r => r.id === todayWorkout.routine_id) : null
            const displayName = done ? (completedRoutine?.name || todayWorkout.routine?.name || 'Entrenamiento') : routine.name
            const displayDesc = done ? (completedRoutine?.description || '') : routine.description

            const subtitleText = done
              ? `${todayWorkout.exercise_count || 0} ejercicios · ${formatDuration(todayWorkout.duration_minutes)}`
              : cnt > 0
                ? [`${cnt} ejercicios`, ...muscleGroups].join(' · ')
                : pendingList.length > 0
                  ? `${pendingList[0].label} disponible`
                  : 'Sin ejercicios · día de descanso'

            return (
              <FitnessWorkoutCard
                title={`${displayName}${done && completedSessionDay && completedSessionDay !== today ? ` · ${getDayLabel(completedSessionDay)}` : ''}`}
                subtitle={`${done ? 'Completado hoy · ' : isRestDay ? 'Día de descanso · ' : 'Rutina activa · '}${subtitleText}`}
                icon={Dumbbell}
                showPlayButton={false}
                onStart={() => done ? loadWorkoutDetail(todayWorkout) : handleStartWorkoutClick(routine)}
                actions={[
                  {
                    icon: Play,
                    label: done ? 'Ver resumen' : 'Iniciar entrenamiento',
                    active: true,
                    onClick: () => done ? loadWorkoutDetail(todayWorkout) : handleStartWorkoutClick(routine),
                  },
                  {
                    icon: Calendar,
                    label: 'Ver rutinas',
                    onClick: () => navigateTo('routines'),
                  },
                  {
                    icon: Plus,
                    label: 'Actividad extra',
                    onClick: () => { setEditingExtraWorkout(null); setExtraModalOpen(true) },
                  },
                ]}
              />
            )
          })()}

          {/* Lista de actividades extra de hoy y sesión en cola */}
          {(() => {
            const todayExtras = getTodayExtraWorkouts()

            const activeRoutine = (!todayProgress && activeRoutineId) ? routines.find(r => r.id === parseInt(activeRoutineId)) : null
            const todayWorkout = activeRoutine ? getTodayWorkout() : null
            const nextQueuedSession = (activeRoutine && todayWorkout)
              ? getWeeklyRoutineQueue(activeRoutine, getCurrentWeekWorkouts(), 0)?.nextQueuedSession
              : null

            if (!todayExtras.length && !nextQueuedSession) return null

            const exs = nextQueuedSession?.plannedExercises || []
            const totalSets = exs.reduce((acc, e) => acc + (parseInt(e.target_sets) || parseInt(e.sets) || 3), 0)
            const queuedMuscles = getMuscleGroups(exs)
            const queuedTitle = nextQueuedSession
              ? (queuedMuscles.length > 0
                ? `${nextQueuedSession.label} · ${queuedMuscles.join(', ')}`
                : `${nextQueuedSession.label} · ${activeRoutine.name}`)
              : ''

            return (
              <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {todayExtras.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {todayExtras.map(ew => {
                      const kcal = getWorkoutCalories(ew, userWeightKg)
                      const actMeta = getActivityMeta(ew.activity_type)
                      return (
                        <motion.div
                          key={ew.id}
                          onClick={() => loadWorkoutDetail(ew)}
                          className="nrc-session-card"
                          whileTap={{ scale: 0.975 }}
                          transition={SPRING_PRESS}
                          style={{ cursor: 'pointer' }}
                        >
                          <span className="nrc-session-icon secondary static">
                            {getActivityIcon(ew.activity_type, 17)}
                          </span>
                          <div className="nrc-session-body">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                              <span className="nrc-session-name" style={{ marginBottom: 0 }}>
                                {getWorkoutDisplayTitle(ew, routines)}
                              </span>
                              <span className="nrc-tag">{actMeta.shortLabel}</span>
                            </div>
                            <div className="nrc-session-meta">
                              <span>{formatDuration(ew.duration_minutes)}</span>
                              {ew.distance_km ? <span>· {ew.distance_km} km</span> : null}
                              {kcal > 0 ? <span>· {kcal} kcal</span> : null}
                            </div>
                            {ew.video_url && (
                              <a
                                href={ew.video_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={e => e.stopPropagation()}
                                className="nrc-coach-link"
                                style={{ marginTop: 6, textDecoration: 'none' }}
                              >
                                <Video size={11} strokeWidth={1.5} /> Ver vídeo <ExternalLink size={10} />
                              </a>
                            )}
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                )}

                {nextQueuedSession && (
                  <div
                    className="nrc-live-card"
                    onClick={() => startWorkout(activeRoutine, new Date(), nextQueuedSession.dayName)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="nrc-live-header">
                      <span className="nrc-live-badge">
                        <span className="nrc-live-dot" style={{ animation: 'none' }} />
                        En cola
                      </span>
                    </div>
                    <div className="nrc-live-row">
                      <div className="nrc-live-body">
                        <div className="nrc-live-title">{queuedTitle}</div>
                        <div className="nrc-live-subtitle">
                          {nextQueuedSession.exerciseCount} ejercicios · {totalSets} series
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); startWorkout(activeRoutine, new Date(), nextQueuedSession.dayName) }}
                        className="fitness-play-btn"
                        aria-label={`Iniciar ${nextQueuedSession.label}`}
                        title={`Iniciar sesión en cola (${nextQueuedSession.label})`}
                        style={{ flexShrink: 0 }}
                      >
                        <Play size={20} fill="currentColor" strokeWidth={2} style={{ marginLeft: 2 }} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })()}
        </div>

        {/* Apple Fitness Quick-Launch Card (3ª posición: Actividad extra / Cardio) */}
        <FitnessWorkoutCard
          title="Registrar actividad extra"
          subtitle="Cardio, caminar, correr, bici o sesión libre"
          icon={Flame}
          actionIcon={Plus}
          onStart={() => setExtraModalOpen(true)}
          actions={[
            { icon: Sparkles, label: 'FitCoach IA', onClick: () => navigateTo('coach') },
            { icon: Calendar, label: 'Ver rutinas', onClick: () => navigateTo('routines') },
          ]}
        />

        {/* Historial */}
        <div className="dash-section no-border" style={{ paddingTop: 14 }}>
          <div className="dash-card-head" style={{ marginBottom: '12px' }}>
            <div className="card-title" style={{ marginBottom: 0 }}><Calendar size={16} />Historial semanal</div>
            <div className="week-nav">
              <button type="button" onClick={() => setWeekOffset(p => p - 1)} title="Semana anterior"><ChevronLeft size={16} /></button>
              <span>{weekOffset === 0 ? 'Esta semana' : weekOffset === -1 ? 'Sem. pasada' : `Hace ${Math.abs(weekOffset)} sem.`}</span>
              <button
                type="button"
                onClick={() => setWeekOffset(p => Math.min(0, p + 1))}
                disabled={weekOffset >= 0}
                style={weekOffset >= 0 ? { opacity: 0.35, cursor: 'default' } : undefined}
                title="Semana siguiente"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {(() => {
            const missedDays = getMissedDays()
            const activeRoutine = routines.find(r => r.id === parseInt(activeRoutineId))
            const queueStatus = activeRoutine && weekOffset === 0 ? getWeeklyRoutineQueue(activeRoutine, workouts, 0) : null
            const displacedToday = queueStatus?.todayDisplacedSession
            const hasAnyContent = workouts.length > 0 || missedDays.length > 0 || (!!displacedToday && !todayProgress)
            const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s
            const exMuscleGroups = exList => getMuscleGroups(
              (exList || []).map(e => ({ exercise_id: e.exercise_id ?? e.exercise?.id ?? e.id }))
            )
            return (
              <>
                {!hasAnyContent ? (
                  <div className="empty"><p>{weekOffset === 0 ? 'Sin entrenamientos esta semana' : 'Sin entrenamientos registrados esa semana'}</p></div>
                ) : (
                  <div className="health-hist-list">
                    {workouts.map(w => {
                      const extra = isExtraWorkout(w)
                      const kcal = getWorkoutCalories(w, userWeightKg)
                      const sessionLabel = extra
                        ? getWorkoutDisplayTitle(w, routines)
                        : (exMuscleGroups(w.exercises).join(', ') || getWorkoutDisplayTitle(w, routines))
                      const metaParts = [cap(formatDate(w.date)), `${w.duration_minutes || 0} min`]
                      if (w.distance_km) metaParts.push(`${w.distance_km} km`)
                      if (kcal > 0) metaParts.push(`${kcal} kcal`)
                      const primaryMetric = extra
                        ? (kcal > 0 ? `${kcal} kcal` : `${w.duration_minutes || 0} min`)
                        : `${w.total_sets || 0} series`
                      return (
                        <SwipeableSetRow
                          key={w.id}
                          canDelete
                          label="Eliminar"
                          ariaLabel="Eliminar entrenamiento"
                          surfaceBg="var(--card-bg)"
                          onDelete={() => promptDeleteWorkout(w)}
                        >
                          <div className="health-hist-row" onClick={() => loadWorkoutDetail(w)}>
                            <div className={`health-hist-icon-circle${extra ? ' is-extra' : ''}`}>
                              {extra ? <Flame size={19} strokeWidth={2.2} /> : <Dumbbell size={19} strokeWidth={2.2} />}
                            </div>
                            <div className="health-hist-body">
                              <div className="health-hist-top">
                                <span className="health-hist-title">{sessionLabel}</span>
                                <span className="health-hist-metric">{primaryMetric}</span>
                              </div>
                              <div className="health-hist-sub">{metaParts.join(' · ')}</div>
                            </div>
                            <ChevronRight size={17} className="hist-chevron" />
                          </div>
                        </SwipeableSetRow>
                      )
                    })}
                    {missedDays.length > 0 && (
                      <>
                        {workouts.length > 0 && (
                          <div className="health-hist-divider-label">
                            Pendientes de registrar
                          </div>
                        )}
                        {missedDays.map((missed, i) => {
                          const missedDateKey = missed.date.toDateString()
                          const missedProgress = savedProgressMap[missedDateKey]
                          const hasSavedForDay = !!missedProgress
                          const sessionLabel = exMuscleGroups(missed.plannedExercises).join(', ') || missed.routine?.name || getDayLabel(missed.dayName)
                          return (
                            <SwipeableSetRow
                              key={missedDateKey || i}
                              canDelete
                              label="Eliminar"
                              ariaLabel={hasSavedForDay ? 'Eliminar entrenamiento en proceso' : 'Omitir día sin registrar'}
                              surfaceBg="var(--card-bg)"
                              onDelete={() => dismissMissedDay(missedDateKey, hasSavedForDay ? missedProgress : null)}
                            >
                              <div
                                className="health-hist-row"
                                onClick={() => hasSavedForDay ? restoreProgress(missedProgress) : startWorkout(missed.routine, new Date(), missed.dayName)}
                              >
                                <div className="health-hist-icon-circle is-pending">
                                  {String(missed.date.getDate()).padStart(2, '0')}
                                </div>
                                <div className="health-hist-body">
                                  <div className="health-hist-top">
                                    <span className="health-hist-title">{sessionLabel}</span>
                                    {hasSavedForDay && <span className="health-hist-pill-tag">En proceso</span>}
                                  </div>
                                  <div className="health-hist-sub">
                                    {cap(formatDate(missed.date.toISOString()))} · {missed.count} ejercicios planificados
                                  </div>
                                </div>
                                <ChevronRight size={17} className="hist-chevron" />
                              </div>
                            </SwipeableSetRow>
                          )
                        })}
                      </>
                    )}
                    {displacedToday && !todayProgress && (
                      <>
                        <div className="health-hist-divider-label">
                          Sesión en cola
                        </div>
                        <div
                          className="health-hist-row"
                          onClick={() => startWorkout(activeRoutine, new Date(), displacedToday.dayName)}
                        >
                          <div className="health-hist-icon-circle is-pending">
                            {String(new Date().getDate()).padStart(2, '0')}
                          </div>
                          <div className="health-hist-body">
                            <div className="health-hist-top">
                              <span className="health-hist-title">
                                {exMuscleGroups(displacedToday.plannedExercises).join(', ') || activeRoutine?.name || displacedToday.label}
                              </span>
                              <span className="health-hist-pill-tag">En cola</span>
                            </div>
                            <div className="health-hist-sub">
                              {cap(formatDate(new Date().toISOString()))} · {displacedToday.exerciseCount} ejercicios planificados
                            </div>
                          </div>
                          <ChevronRight size={17} className="hist-chevron" />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            )
          })()}

          {(() => {
            const { startDate, endDate } = getOffsetWeekRange(weekOffset)
            const spanLabel = formatWeekSpanLabel(startDate, endDate).replace('Semana del ', '')
            return (
              <button
                type="button"
                onClick={() => navigateTo('weekly_summary', { weekOffset })}
                className="card-cta"
                style={{ marginTop: 14 }}
              >
                <Trophy size={15} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Ver resumen semanal · <span style={{ color: 'var(--gray-400)', fontWeight: 400 }}>{spanLabel}</span>
                </span>
                <ChevronRight size={16} style={{ marginLeft: 'auto', color: 'var(--gray-500)' }} />
              </button>
            )
          })()}
        </div>
      </div>
    )
  }

  const handleSaveDurationEdit = async (newDuration) => {
    if (!workoutDetail) return
    const mins = parseInt(newDuration, 10)
    if (isNaN(mins) || mins <= 0) {
      setError('Por favor introduce una duración válida en minutos')
      return
    }
    setEditingDurationModal(prev => ({ ...prev, isSaving: true }))
    try {
      await workoutService.update(workoutDetail.id, {
        duration_minutes: mins,
        date: workoutDetail.date
      })
      setWorkoutDetail(prev => prev ? ({ ...prev, duration_minutes: mins }) : null)
      setWorkouts(prev => prev.map(w => w.id === workoutDetail.id ? { ...w, duration_minutes: mins } : w))
      cacheSet('workouts_w' + weekOffset, null)
      cacheSet('all_workouts_history', null)
      await loadData(false, true)
      setEditingDurationModal({ isOpen: false, duration: 60, isSaving: false })
      showActiveToast(`Duración actualizada a ${mins} min`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al actualizar duración')
      setEditingDurationModal(prev => ({ ...prev, isSaving: false }))
    }
  }

  // ── RENDER EXTRA WORKOUT DETAIL (MINIMAL & COMPACT) ───────────────────────
  const renderExtraWorkoutDetailView = () => {
    if (!workoutDetail) return null
    const meta = getActivityMeta(workoutDetail.activity_type)
    const title = getWorkoutDisplayTitle(workoutDetail)
    const cals = getWorkoutCalories(workoutDetail, userWeightKg)
    const mins = workoutDetail.duration_minutes || 0
    const dist = workoutDetail.distance_km ? parseFloat(workoutDetail.distance_km) : null
    const intensity = INTENSITY_LEVELS.find(i => i.id === workoutDetail.intensity) || { id: 'moderate', label: 'Moderada' }
    const isToday = new Date(workoutDetail.date).toDateString() === new Date().toDateString()
    const ytThumb = workoutDetail.video_url ? getYouTubeThumbnail(workoutDetail.video_url) : null
    const pace = dist && mins > 0 ? formatPace(mins / dist) : null
    const speed = dist && mins > 0 ? (dist / (mins / 60)).toFixed(1) : null

    return (
      <div>
        {/* Minimal Detail Header (matching routine workout visual hierarchy) */}
        <div className="detail-header">
          <div className="detail-header-top">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ color: 'var(--gold)', display: 'inline-flex' }}>
                  {getActivityIcon(meta.id, 20)}
                </span>
                <div className="detail-title">{title}</div>
              </div>
              <div className="detail-date" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} />
                  {formatDate(workoutDetail.date)} · {mins} min
                  {dist ? ` · ${dist} km` : ''}
                </span>
                {isToday && <span className="badge done">HOY</span>}
              </div>
            </div>
            <div className="detail-right">
              <div className="detail-count">{cals}</div>
              <div className="detail-count-label">KCAL</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            <span style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 6,
              background: 'var(--surface-subtle)',
              color: 'var(--gray-300)',
              border: '1px solid var(--card-border)',
            }}>
              {meta.label}
            </span>
            <span style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 6,
              background: 'var(--surface-subtle)',
              color: 'var(--gray-300)',
              border: '1px solid var(--card-border)',
            }}>
              Intensidad {intensity.label}
            </span>
            {workoutDetail.calories_is_manual && (
              <span style={{
                fontSize: 10,
                fontWeight: 600,
                padding: '2px 6px',
                borderRadius: 4,
                background: 'var(--gold-tint)',
                color: 'var(--gold)',
              }}>
                Manual
              </span>
            )}
          </div>
        </div>

        {/* Minimal Metrics Summary (Native .summary component) */}
        <div
          className="summary"
          style={{
            gridTemplateColumns: dist ? 'repeat(4, 1fr)' : (pace || speed) ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
            marginTop: 18,
            marginBottom: 16
          }}
        >
          <div className="summary-item">
            <div className="summary-val">{mins}m</div>
            <div className="summary-label">DURACIÓN</div>
          </div>
          <div className="summary-item">
            <div className="summary-val" style={{ color: 'var(--gold)' }}>{cals}</div>
            <div className="summary-label">CALORÍAS</div>
          </div>
          {dist && (
            <div className="summary-item">
              <div className="summary-val">{dist}</div>
              <div className="summary-label">KM</div>
            </div>
          )}
          {pace ? (
            <div className="summary-item">
              <div className="summary-val" style={{ fontSize: 16 }}>{pace.replace(' min/km', '')}</div>
              <div className="summary-label">MIN/KM</div>
            </div>
          ) : speed ? (
            <div className="summary-item">
              <div className="summary-val" style={{ fontSize: 16 }}>{speed}</div>
              <div className="summary-label">KM/H</div>
            </div>
          ) : null}
        </div>

        {/* YouTube Video Preview (Clean, Modern, 1-Click Play) */}
        {workoutDetail.video_url && (
          <div style={{ marginTop: 16 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
              padding: '0 2px'
            }}>
              <span style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.6px',
                color: 'var(--gray-500)',
                textTransform: 'uppercase',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}>
                <Video size={13} style={{ color: '#ef4444' }} />
                Vídeo de la sesión
              </span>
              <a
                href={workoutDetail.video_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--gold)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3
                }}
              >
                Abrir en YouTube <ExternalLink size={11} />
              </a>
            </div>

            {ytThumb ? (
              <a
                href={workoutDetail.video_url}
                target="_blank"
                rel="noopener noreferrer"
                title="Reproducir en YouTube"
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16/9',
                  maxHeight: 240,
                  borderRadius: 14,
                  overflow: 'hidden',
                  display: 'block',
                  background: '#000',
                  border: '1px solid var(--card-border)',
                  textDecoration: 'none',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                }}
              >
                <img
                  src={ytThumb}
                  alt="Vista previa vídeo"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.15) 60%, rgba(0,0,0,0.35) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.2s ease',
                }}>
                  <div style={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    background: 'rgba(239, 68, 68, 0.95)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
                    color: '#fff',
                    paddingLeft: 3,
                    transition: 'transform 0.15s ease',
                  }}>
                    <Play size={22} fill="#fff" />
                  </div>
                </div>
              </a>
            ) : (
              <a
                href={workoutDetail.video_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--card-border)',
                  textDecoration: 'none',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--white)' }}>
                  <Video size={15} style={{ color: '#ef4444' }} />
                  <span>Ver sesión en YouTube</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--gold)', fontWeight: 600 }}>
                  Abrir <ExternalLink size={12} />
                </span>
              </a>
            )}
          </div>
        )}

        {/* Minimal Notes Block */}
        {workoutDetail.notes && (
          <div style={{
            marginTop: 12,
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--surface-subtle)',
            border: '1px solid var(--card-border)',
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.6px', color: 'var(--gray-500)', textTransform: 'uppercase', marginBottom: 4 }}>
              NOTAS
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--gray-300)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
              {workoutDetail.notes}
            </p>
          </div>
        )}
      </div>
    )
  }


  // ── RENDER DETAIL ─────────────────────────────────────────────────────────
  const renderDetailView = () => {
    if (!workoutDetail) {
      if (loadingDetail) return <ScreenSkeleton variant="detail" />
      return null
    }
    if (isExtraWorkout(workoutDetail)) {
      return renderExtraWorkoutDetailView()
    }
    if (loadingDetail && (!workoutDetail.exercises || workoutDetail.exercises.length === 0)) {
      return <ScreenSkeleton variant="detail" />
    }
    const isToday = new Date(workoutDetail.date).toDateString() === new Date().toDateString()
    const isLongDuration = (workoutDetail.duration_minutes || 0) > 180
    const totalSets = workoutDetail.exercises?.reduce((a,ex) => a + (ex.sets?.length||0), 0)
    const detailDayLabel = getDayLabel(getDayOfWeek(new Date(workoutDetail.date)))
    const detailSessionLabel = getMuscleGroups(
      (workoutDetail.exercises || []).map(e => ({ exercise_id: e.exercise_id ?? e.exercise?.id ?? e.id }))
    ).join(', ') || getWorkoutDisplayTitle(workoutDetail, routines)

    return (
      <div className="bento-stack">
        {/* Hero Card — Apple Fitness clean borderless header */}
        <div className="detail-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="health-hist-icon-circle" style={{ width: 46, height: 46 }}>
              <Dumbbell size={21} strokeWidth={2.1} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="detail-title" style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                {detailDayLabel} · {detailSessionLabel}
              </div>
              <div className="detail-date" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginTop: 4 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: 13, color: 'var(--gray-400)' }}>
                  <Clock size={12} />
                  {formatDate(workoutDetail.date)} · {formatDuration(workoutDetail.duration_minutes)}
                </span>
                {isLongDuration && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'rgba(255, 69, 58, 0.14)',
                      color: 'var(--red)',
                      fontSize: '11px',
                      fontWeight: 600
                    }}
                    title="La duración guardada parece corresponder a una sesión desfasada en varios días"
                  >
                    Desfasado ({workoutDetail.duration_minutes}m)
                  </span>
                )}
                {isToday && <span className="badge done">Hoy</span>}
              </div>
            </div>
          </div>
        </div>

        {/* 3 Apple KPI Cards (Ejercicios · Series · Duración editable) */}
        <div className="nrc-metric-strip">
          {[
            { label: 'Ejercicios', value: workoutDetail.exercises?.length || 0, Icon: Dumbbell },
            { label: 'Series', value: totalSets, Icon: Flame },
            {
              label: 'Duración',
              value: formatDuration(workoutDetail.duration_minutes),
              Icon: Clock,
              clickable: true,
              onClick: () => setEditingDurationModal({
                isOpen: true,
                duration: isLongDuration ? 60 : (workoutDetail.duration_minutes || 60),
                isSaving: false
              })
            },
          ].map(({ label, value, Icon, clickable, onClick }, idx) => (
            <div
              key={idx}
              className="nrc-metric-strip-item is-kpi-card"
              onClick={onClick}
              style={{ cursor: clickable ? 'pointer' : 'default' }}
              title={clickable ? 'Toca para ajustar la duración' : undefined}
            >
              <div className="nrc-metric-strip-head">
                <span className="nrc-metric-strip-label">{label}</span>
                <Icon size={15} strokeWidth={1.75} className="nrc-metric-strip-icon" />
              </div>
              <div className="nrc-metric-strip-value" style={{ color: clickable ? 'var(--gold)' : undefined, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {value}
                {clickable && <Edit2 size={11} style={{ opacity: 0.7 }} />}
              </div>
            </div>
          ))}
        </div>

        {/* Exercise Breakdown Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {workoutDetail.exercises?.map((ex, i) => {
            const histCardio = (ex.exercise?.muscle_group || getExerciseMuscleGroup(ex.exercise_id)) === 'Cardio'
            const prevSetsForDelta = !histCardio
              ? getPrevPerformanceBeforeDate(ex.exercise_id ?? ex.exercise?.id, workoutDetail.date, workoutDetail.id)
              : null
            return (
              <div key={i} className="exercise-block">
                <div className="exercise-block-pad">
                <div className="exercise-head">
                  <div>
                    <div className="exercise-name" style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.015em' }}>
                      {ex.exercise?.name || getExerciseName(ex.exercise_id)}
                    </div>
                  </div>
                  <div className="sets-count" style={{ fontSize: 12, fontWeight: 600, textTransform: 'none' }}>
                    {histCardio ? `${ex.sets?.[0]?.reps || 0} min` : `${ex.sets?.length || 0} series`}
                  </div>
                </div>
                {histCardio ? (
                  <div style={{padding:'10px 0',fontSize:'14px',color:'var(--gray-300)'}}>
                    <Clock size={14} style={{display:'inline',marginRight:6,color:'var(--gold)'}} />
                    Duración completada: <strong style={{color:'var(--white)'}}>{ex.sets?.[0]?.reps || 0} min</strong>
                  </div>
                ) : (
                  <table className="set-table detail-set-table">
                    <thead>
                      <tr>
                        <th>Serie</th><th>Peso</th><th>Reps</th><th>RPE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ex.sets?.map((set, si) => {
                        const prevSetForDelta = prevSetsForDelta?.[si] || prevSetsForDelta?.[prevSetsForDelta.length - 1] || null
                        const weightDelta = (prevSetForDelta && set.weight !== undefined && set.weight !== null && set.weight !== '')
                          ? Math.round(((parseFloat(set.weight) || 0) - (parseFloat(prevSetForDelta.weight) || 0)) * 10) / 10
                          : null
                        return (
                        <tr key={si}>
                          <td style={{color:'var(--gray-500)',fontSize:12,fontWeight:600}}>{si+1}</td>
                          <td>
                            <span className="val">{set.weight}</span><span className="unit">kg</span>
                            {weightDelta > 0 && <span className="set-weight-delta">+{weightDelta}</span>}
                          </td>
                          <td><span className="val">{set.reps}</span><span className="unit">reps</span></td>
                          <td>
                            {set.rpe
                              ? <span className={`rpe-badge ${set.rpe>=8?'rpe-high':set.rpe>=6?'rpe-mid':'rpe-low'}`}>RPE {set.rpe}</span>
                              : <span style={{color:'var(--gray-600)'}}>—</span>}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Modal for editing duration of a past/saved workout */}
        {editingDurationModal.isOpen && (
          <div
            className="modal-overlay"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 99990,
              backgroundColor: 'rgba(0, 0, 0, 0.8)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '400px',
                background: 'var(--gray-900, #141414)',
                border: '1px solid var(--gray-700, #252525)',
                borderRadius: '16px',
                padding: '20px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{
                    width: '38px', height: '38px', borderRadius: '10px',
                    background: 'var(--gold-tint)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: 'var(--gold)'
                  }}>
                    <Clock size={18} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, color: 'var(--white)' }}>
                      Ajustar duración
                    </h3>
                    <div style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                      Corrige los minutos de este entrenamiento
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDurationModal({ isOpen: false, duration: 60, isSaving: false })}
                  style={{ background: 'transparent', border: 'none', color: 'var(--gray-400)', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              {isLongDuration && (
                <div style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  fontSize: '11.5px',
                  color: '#f87171',
                  lineHeight: 1.35
                }}>
                  Este entrenamiento quedó con <strong>{formatDuration(workoutDetail.duration_minutes)}</strong> ({workoutDetail.duration_minutes} min) debido al tiempo transcurrido entre que abriste la app y terminaste de registrarla.
                </div>
              )}

              <div style={{
                background: 'var(--gray-800, #1a1a1a)',
                border: '1px solid var(--gray-700, #252525)',
                borderRadius: '10px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--gray-300)' }}>
                    Minutos totales:
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setEditingDurationModal(prev => ({ ...prev, duration: Math.max(5, (parseInt(prev.duration, 10) || 60) - 5) }))}
                      style={{
                        width: '32px', height: '32px', borderRadius: '8px',
                        background: 'var(--gray-700, #2a2a2a)', border: '1px solid var(--gray-600)',
                        color: 'var(--white)', cursor: 'pointer', fontWeight: 700
                      }}
                    >
                      -5
                    </button>
                    <div style={{
                      display: 'flex', alignItems: 'center',
                      background: 'var(--gray-900, #111)', border: '1px solid rgba(234, 179, 8, 0.4)',
                      borderRadius: '8px', padding: '4px 10px', gap: '4px'
                    }}>
                      <input
                        type="number"
                        min="1"
                        max="480"
                        value={editingDurationModal.duration}
                        onChange={(e) => {
                          const v = e.target.value === '' ? '' : parseInt(e.target.value, 10)
                          setEditingDurationModal(prev => ({ ...prev, duration: v }))
                        }}
                        style={{
                          width: '50px', background: 'transparent', border: 'none',
                          color: 'var(--white)', fontSize: '16px', fontWeight: 800,
                          textAlign: 'center', outline: 'none'
                        }}
                      />
                      <span style={{ fontSize: '12px', color: 'var(--gold)', fontWeight: 700 }}>min</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingDurationModal(prev => ({ ...prev, duration: Math.min(360, (parseInt(prev.duration, 10) || 0) + 5) }))}
                      style={{
                        width: '32px', height: '32px', borderRadius: '8px',
                        background: 'var(--gray-700, #2a2a2a)', border: '1px solid var(--gray-600)',
                        color: 'var(--white)', cursor: 'pointer', fontWeight: 700
                      }}
                    >
                      +5
                    </button>
                  </div>
                </div>

                {/* Quick preset chips */}
                <div style={{ display: 'flex', gap: '6px' }}>
                  {[30, 45, 60, 75, 90, 120].map(mins => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setEditingDurationModal(prev => ({ ...prev, duration: mins }))}
                      style={{
                        flex: 1, padding: '5px 0', borderRadius: '6px', fontSize: '11px',
                        fontWeight: 700, cursor: 'pointer',
                        border: editingDurationModal.duration === mins ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
                        background: editingDurationModal.duration === mins ? 'rgba(234, 179, 8, 0.2)' : 'var(--gray-700)',
                        color: editingDurationModal.duration === mins ? 'var(--gold)' : 'var(--gray-300)'
                      }}
                    >
                      {mins >= 60 ? `${mins / 60 === 1 ? '1' : mins / 60 === 2 ? '2' : mins + 'm'}${mins % 60 === 0 ? 'h' : ''}` : `${mins}m`}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setEditingDurationModal({ isOpen: false, duration: 60, isSaving: false })}
                  disabled={editingDurationModal.isSaving}
                >
                  CANCELAR
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 1.2 }}
                  onClick={() => handleSaveDurationEdit(editingDurationModal.duration)}
                  disabled={editingDurationModal.isSaving}
                >
                  {editingDurationModal.isSaving ? 'GUARDANDO...' : 'GUARDAR CAMBIO'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── RENDER ACTIVE ─────────────────────────────────────────────────────────
  const renderActiveView = () => {
    if (!selectedRoutine) return null
    const activeDate = workoutTargetDate || new Date()
    const activeDayOfWeek = getDayOfWeek(activeDate)
    const todayEx = activeExercises.length > 0 ? activeExercises : (selectedRoutine.schedule?.[activeDayOfWeek] || [])
    const rawElapsed = workoutStartTime ? Math.floor((new Date() - workoutStartTime) / 60000) : 0
    const isOvernightOrLong = rawElapsed > 180 || (workoutStartTime && new Date(workoutStartTime).toDateString() !== new Date().toDateString())
    const isPastDay = activeDate.toDateString() !== new Date().toDateString()

    // Reloj en tiempo real del badge "ACTIVA" (cuenta en segundos mientras la sesión está en curso)
    const liveElapsedSec = workoutStartTime ? Math.max(0, Math.floor((liveNow - new Date(workoutStartTime).getTime()) / 1000)) : 0
    const lh = Math.floor(liveElapsedSec / 3600)
    const lm = Math.floor((liveElapsedSec % 3600) / 60)
    const ls = liveElapsedSec % 60
    const liveClock = lh > 0 ? `${lh}:${String(lm).padStart(2, '0')}:${String(ls).padStart(2, '0')}` : `${String(lm).padStart(2, '0')}:${String(ls).padStart(2, '0')}`

    // Real-time HUD & Focus Target calculations
    let totalSetsCount = 0
    let completedSetsCount = 0
    let totalVolumeKg = 0
    let completedExercisesCount = 0
    let firstPendingEi = -1
    let firstPendingSi = -1

    todayEx.forEach((ex, ei) => {
      const sets = exerciseSets[ei] || []
      const cardio = isCardioEx(ex.exercise_id)
      const done = sets.filter(s => s.completed).length
      totalSetsCount += sets.length
      completedSetsCount += done
      if (cardio ? sets[0]?.completed : (done > 0 && done >= (parseInt(ex.sets) || sets.length) && sets.every(s => s.completed))) {
        completedExercisesCount++
      }
      const volMult = getExerciseVolumeMultiplier(ex, ei)
      const exUnit = getExerciseUnit(ex)
      sets.forEach(s => {
        if (s.completed && !s.isWarmup && s.weight && s.reps) {
          totalVolumeKg += toKg(s.weight, exUnit) * (parseInt(s.reps) || 0) * volMult
        }
      })
      totalVolumeKg = Math.round(totalVolumeKg)

      if (firstPendingEi === -1) {
        const sIdx = sets.findIndex(s => !s.completed)
        if (sIdx !== -1) {
          firstPendingEi = ei
          firstPendingSi = sIdx
        }
      }
    })

    const workoutPct = totalSetsCount > 0 ? Math.round((completedSetsCount / totalSetsCount) * 100) : 0
    const remainingExercises = Math.max(0, todayEx.length - completedExercisesCount)
    const currentWeekWorkoutsCount = (workouts || []).length + (activeWorkout?.id ? 0 : 1)

    const filteredSwapExercises = exercises.filter(ex => {
      const searchMatch = !swapModal.search || ex.name.toLowerCase().includes(swapModal.search.toLowerCase())
      const groupMatch = !swapModal.selectedMuscleGroup || ex.muscle_group === swapModal.selectedMuscleGroup
      return searchMatch && groupMatch
    })

    const filteredAddExercises = exercises.filter(ex => {
      const searchMatch = !addExerciseModal.search || ex.name.toLowerCase().includes(addExerciseModal.search.toLowerCase())
      const groupMatch = !addExerciseModal.selectedMuscleGroup || ex.muscle_group === addExerciseModal.selectedMuscleGroup
      return searchMatch && groupMatch
    })

    return (
      <div className="active-workout-view">
        {/* Floating Active Toast Feedback */}
        {activeToast && (
          <div style={{
            position: 'fixed',
            top: '72px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1100,
            background: 'var(--gold)',
            color: 'var(--btn-text)',
            padding: '9px 18px',
            borderRadius: '999px',
            fontWeight: 700,
            fontSize: '12px',
            boxShadow: '0 6px 24px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            whiteSpace: 'nowrap',
            animation: 'fadeToastIn 0.25s ease'
          }}>
            <CheckCircle2 size={16} />
            <span>{activeToast}</span>
          </div>
        )}
        {/* ── Sticky Utility Bar: SESIONES · Timer · RPE + barra de progreso al minimizar ── */}
        <div className={`active-session-topbar${titleCollapsed ? ' is-compact' : ''}`}>
          <div className="active-session-topbar-row">
            <button
              type="button"
              onClick={pauseWorkout}
              title="Volver a sesiones"
              style={{
                background: 'none',
                border: 'none',
                padding: '6px 8px 6px 0',
                color: 'var(--gray-400)',
                fontSize: '12px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '2px',
                cursor: 'pointer',
              }}
            >
              <ChevronLeft size={15} strokeWidth={2.2} style={{ color: 'var(--gray-400)' }} />
              <span>SESIONES</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {isReorderingExercises ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_PRESS}
                  onClick={() => setIsReorderingExercises(false)}
                  style={{
                    height: '28px',
                    padding: '0 12px',
                    borderRadius: '999px',
                    border: '1px solid var(--gold-border)',
                    background: 'var(--gold)',
                    color: '#000000',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer',
                  }}
                >
                  <Check size={13} strokeWidth={2.6} />
                  <span>Listo</span>
                </motion.button>
              ) : (
                <>
              <button
                type="button"
                onClick={() => setShowManualTimer(true)}
                style={{
                  height: '28px',
                  padding: '0 10px',
                  borderRadius: '999px',
                  border: manualTimerRunning ? '1px solid var(--gold-border)' : '1px solid var(--card-border)',
                  background: manualTimerRunning ? 'var(--gold-tint)' : 'var(--surface-subtle)',
                  color: manualTimerRunning ? 'var(--gold)' : 'var(--gray-300)',
                  fontSize: '11px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  fontVariantNumeric: 'tabular-nums',
                }}
                title="Cronómetro manual"
              >
                <Timer size={12} />
                <span>
                  {manualTimerRunning
                    ? `${String(Math.floor(manualTimerElapsed / 60)).padStart(2, '0')}:${String(manualTimerElapsed % 60).padStart(2, '0')}`
                    : 'Timer'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowRpeGuide(true)}
                style={{
                  height: '28px',
                  padding: '0 9px',
                  borderRadius: '999px',
                  border: '1px solid var(--card-border)',
                  background: 'transparent',
                  color: 'var(--gray-400)',
                  fontSize: '11px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  cursor: 'pointer',
                }}
                title="Guía de escala RPE"
              >
                <HelpCircle size={11} />
                <span>RPE</span>
              </button>
                </>
              )}
            </div>
          </div>

          <div className="active-session-topbar-progress">
            <div className="active-session-progress-fill" style={{ width: `${workoutPct}%` }} />
          </div>
        </div>

        {/* ── Scrollable Session Hero (eyebrow + título + métricas + barra normal) ── */}
        <div className="active-session-hero">
          {/* Status eyebrow: EN DIRECTO / DESFASADA / RETRO (sin duplicados) */}
          {(!!workoutStartTime || isPastDay || (activeWorkout?.session_day && activeWorkout.session_day !== getDayOfWeek(workoutTargetDate || new Date()))) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', marginBottom: '3px' }}>
              {!!workoutStartTime && (
                <>
                  <span
                    className={isOvernightOrLong ? '' : 'nrc-live-dot'}
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: isOvernightOrLong ? 'var(--gray-500)' : 'var(--gold)',
                    }}
                  />
                  <span
                    title={isOvernightOrLong ? `Sesión desfasada (${formatDuration(rawElapsed)}). Al finalizar podrás elegir la duración real.` : undefined}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      letterSpacing: '0.8px',
                      color: 'var(--gray-400)',
                      textTransform: 'uppercase',
                    }}
                  >
                    {isOvernightOrLong ? 'DESFASADA' : 'EN DIRECTO'}
                  </span>
                  {!isOvernightOrLong && (
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--gray-400)',
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      · {liveClock}
                    </span>
                  )}
                </>
              )}
              {isPastDay && (
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: 600,
                  letterSpacing: '0.7px',
                  color: 'var(--gray-500)',
                  textTransform: 'uppercase',
                }}>
                  {workoutStartTime ? '· RETRO' : 'RETRO'}
                </span>
              )}
              {!isOvernightOrLong && activeWorkout?.session_day && activeWorkout.session_day !== getDayOfWeek(workoutTargetDate || new Date()) && !isPastDay && (
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: 600,
                  letterSpacing: '0.7px',
                  color: 'var(--gray-500)',
                  textTransform: 'uppercase',
                }}>
                  {workoutStartTime ? '· OTRO DÍA' : 'OTRO DÍA'}
                </span>
              )}
            </div>
          )}

          {/* Main title + clean Strava-style metrics strip */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginTop: '2px' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{
                fontFamily: 'var(--font-display)',
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--white)',
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
              }}>
                {selectedRoutine.name}{activeWorkout?.session_day ? ` · ${getDayLabel(activeWorkout.session_day)}` : ''}
              </div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
                color: 'var(--gray-400)',
                marginTop: '5px',
                fontVariantNumeric: 'tabular-nums'
              }}>
                <span><strong style={{ color: 'var(--white)', fontWeight: 600 }}>{totalVolumeKg.toLocaleString()}</strong> kg</span>
                <span style={{ color: 'var(--gray-600)' }}>·</span>
                <span><strong style={{ color: 'var(--white)', fontWeight: 600 }}>{completedSetsCount}</strong>/{totalSetsCount} series</span>
              </div>
            </div>
          </div>

          <div className={`active-session-progress-track${titleCollapsed ? ' is-hidden' : ''}`}>
            <div className="active-session-progress-fill" style={{ width: `${workoutPct}%` }} />
          </div>
        </div>

        {/* ── Reorder Mode Hint Banner (only while reordering) ── */}
        <AnimatePresence initial={false}>
          {isReorderingExercises && (
            <motion.div
              key="reorder-banner"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={SPRING_APPLE_UI}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '9px 12px',
                marginBottom: '6px',
                borderRadius: '12px',
                background: 'rgba(28, 28, 32, 0.72)',
                backdropFilter: 'blur(16px) saturate(180%)',
                WebkitBackdropFilter: 'blur(16px) saturate(180%)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
              }}
            >
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                fontSize: '12px',
                fontWeight: 500,
                color: 'var(--gray-300)',
              }}>
                <ArrowUpDown size={13} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Toca entre ejercicios para subir o bajar</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Exercise Cards List (Unified Liquid Glass Bento) ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: isReorderingExercises ? 0 : 12 }}>
          {(() => {
            let firstPendingEi = -1
            let firstPendingSi = -1
            for (let eIdx = 0; eIdx < todayEx.length; eIdx++) {
              const eSets = exerciseSets[eIdx] || []
              const sIdx = eSets.findIndex(s => !s.completed)
              if (sIdx !== -1) {
                firstPendingEi = eIdx
                firstPendingSi = sIdx
                break
              }
            }

            return todayEx.flatMap((ex, ei) => {
              const sets = exerciseSets[ei] || []
              const cardio = isCardioEx(ex.exercise_id)
              const done = sets.filter(s => s.completed).length
              const targetSetsCount = parseInt(ex.sets) || (sets.length > 0 ? sets.length : 1)
              const allDone = cardio ? (sets[0]?.completed) : (done >= targetSetsCount && done > 0 && sets.every(s => s.completed))
              const cardioEntry = sets[0] || { duration_minutes: ex.duration_minutes || 30, completed: false }
              const lastPerf = getLastPerformanceForExercise(ex.exercise_id)
              const prog = !cardio ? getProgressiveOverloadSuggestion(ex, lastPerf, sets) : null
              const exUnit = getExerciseUnit(ex)
              const volMult = getExerciseVolumeMultiplier(ex, ei)
              const todayVolKg = !cardio ? Math.round(sets.filter(s => s.completed && !s.isWarmup).reduce((acc, s) => acc + toKg(s.weight, exUnit) * (parseInt(s.reps) || 0) * volMult, 0)) : 0
              const lastVolKg = (!cardio && lastPerf?.sets?.length) ? Math.round(lastPerf.sets.reduce((acc, s) => acc + (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0) * volMult, 0)) : 0
              const volPct = lastVolKg > 0 && todayVolKg > 0 ? Math.round((todayVolKg / lastVolKg) * 100) : null
              const isExpanded = isReorderingExercises
                ? false
                : (manualExpandedEx[ei] !== undefined
                  ? manualExpandedEx[ei]
                  : (ei === firstPendingEi || (firstPendingEi === -1 && ei === 0)))

              const cardNode = (
                <motion.div
                  key={getExerciseRenderKey(ex, ei)}
                  layout={isReorderingExercises ? 'position' : false}
                  transition={SPRING_APPLE_UI}
                  className={`exercise-block${allDone ? ' exercise-completed' : ''}${isReorderingExercises ? ' is-reordering' : ''}`}
                >
                  {/* ── Flat Conquer-style Exercise Header (identical position open/closed) ── */}
                  <div
                    className="exercise-block-pad"
                    onClick={() => {
                      if (isReorderingExercises) return
                      setManualExpandedEx(() => {
                        const next = {}
                        todayEx.forEach((_, idx) => { next[idx] = false })
                        next[ei] = !isExpanded
                        return next
                      })
                    }}
                    style={{
                      cursor: isReorderingExercises ? 'default' : 'pointer',
                      userSelect: 'none',
                      paddingBottom: isExpanded ? '6px' : '12px',
                    }}
                  >
                    {/* Index label: 01 / 15 */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      marginBottom: '3px',
                    }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          letterSpacing: '0.6px',
                          color: isReorderingExercises ? 'var(--gold)' : 'var(--gray-500)',
                          fontVariantNumeric: 'tabular-nums',
                        }}>
                          {String(ei + 1).padStart(2, '0')} / {String(todayEx.length).padStart(2, '0')}
                        </span>
                        {!isExpanded && !isReorderingExercises && ei === firstPendingEi && (
                          <span className="exercise-running-badge">
                            <span className="exercise-running-dot" />
                            En ejecución
                          </span>
                        )}
                      </span>
                      {!isReorderingExercises && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setExerciseOptionsIndex(ei) }}
                        style={{
                          flexShrink: 0,
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--gray-500)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                        title="Más opciones"
                      >
                        <MoreHorizontal size={16} />
                      </button>
                      )}
                    </div>

                    {/* Row 1: Exercise title + Unit/x2/Sets Completed + Chevron */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span
                            className="exercise-name"
                            style={{
                              margin: 0,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              lineHeight: 1.2
                            }}
                          >
                            <span>{getExerciseName(ex.exercise_id)}</span>
                            <span
                              onClick={(e) => e.stopPropagation()}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  const exObj = exercises.find(item => parseInt(item.id) === parseInt(ex.exercise_id)) || {
                                    id: ex.exercise_id,
                                    name: getExerciseName(ex.exercise_id),
                                    muscle_group: getExerciseMuscleGroup(ex.exercise_id),
                                  }
                                  setTechModalExercise(exObj)
                                }}
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '5px',
                                  border: 'none',
                                  background: 'transparent',
                                  color: 'var(--gray-500)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  padding: 0,
                                  margin: 0,
                                  flexShrink: 0,
                                  opacity: 0.85,
                                }}
                                title="Información y técnica del ejercicio"
                              >
                                <Info size={13} />
                              </button>
                              <a
                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(getExerciseName(ex.exercise_id) + ' ejercicio gym tecnica')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '5px',
                                  border: 'none',
                                  background: 'transparent',
                                  color: 'var(--gray-500)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  textDecoration: 'none',
                                  padding: 0,
                                  margin: 0,
                                  flexShrink: 0,
                                  opacity: 0.85,
                                }}
                                title="Ver técnica en YouTube"
                              >
                                <Video size={13} />
                              </a>
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Bottom metadata left (4x10 · 60s · PR) + progress & chevron bottom-right */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      marginTop: '14px',
                      minHeight: '24px'
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        color: 'var(--gray-400)',
                        fontVariantNumeric: 'tabular-nums',
                        minWidth: 0,
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis'
                      }}>
                        {allDone && !isExpanded ? (
                          <span style={{ color: 'var(--green)', fontWeight: 600 }}>
                            Completado{todayVolKg > 0 ? ` · ${todayVolKg.toLocaleString()} kg vol.` : ''}
                          </span>
                        ) : (
                          <>
                            <span>
                              {cardio
                                ? `${ex.duration_minutes || 30} min objetivo`
                                : `${ex.sets || sets.length || 3}×${ex.reps || 10} · ${getExerciseRestSeconds(ex)}s`}
                            </span>
                            {!cardio && lastPerf && parseFloat(lastPerf.prWeight) > 0 && (
                              <>
                                <span style={{ color: 'var(--gray-600)' }}>·</span>
                                <span style={{ color: 'var(--gray-300)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                                  PR {fromKg(lastPerf.prWeight, exUnit)}{exUnit}
                                </span>
                              </>
                            )}
                            {ex.is_substituted && (
                              <>
                                <span style={{ color: 'var(--gray-600)' }}>·</span>
                                <span style={{ color: 'var(--gray-500)', whiteSpace: 'nowrap' }}>
                                  Sustituido
                                </span>
                              </>
                            )}
                            {!cardio && prog?.type === 'initial' && !allDone && (
                              <>
                                <span style={{ color: 'var(--gray-600)' }}>·</span>
                                <span style={{ color: 'var(--gray-500)', whiteSpace: 'nowrap' }}>
                                  1ª vez
                                </span>
                              </>
                            )}
                            {volPct !== null && (
                              <>
                                <span style={{ color: 'var(--gray-600)' }}>·</span>
                                <span
                                  title={`Volumen efectivo hoy: ${todayVolKg.toLocaleString()} kg vs ${lastVolKg.toLocaleString()} kg la última vez`}
                                  style={{
                                    color: volPct >= 100 ? 'var(--green)' : 'var(--gray-500)',
                                    fontWeight: 500,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {volPct > 100 ? `+${volPct - 100}% vol` : volPct === 100 ? '=100% vol' : `${volPct}% vol`}
                                </span>
                              </>
                            )}
                          </>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        {isExpanded && !cardio && isDumbbellExerciseName(getExerciseName(ex.exercise_id)) && (() => {
                          const isDouble = volMult === 2
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const nextDouble = !isDouble
                                setDoubleLoadOverrides(p => ({ ...p, [ei]: nextDouble }))
                                saveExercisePref(ex, { doubleLoad: nextDouble })
                              }}
                              title={isDouble
                                ? 'Peso por mancuerna (×2 en volumen total). Se recuerda para próximas sesiones'
                                : 'Carga simple (×1 en volumen total). Se recuerda para próximas sesiones'}
                              style={{
                                padding: '2px 7px',
                                borderRadius: '999px',
                                fontSize: '10.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: '1px solid var(--card-border)',
                                background: isDouble ? 'var(--surface-subtle)' : 'transparent',
                                color: isDouble ? 'var(--white)' : 'var(--gray-500)',
                                fontVariantNumeric: 'tabular-nums',
                                lineHeight: 1.3,
                              }}
                            >
                              ×{volMult}
                            </button>
                          )
                        })()}
                        <div className={`sets-count${allDone ? ' done' : ''}`} style={{ fontSize: '13.5px', fontVariantNumeric: 'tabular-nums' }}>
                          {cardio ? (
                            <strong>{cardioEntry.completed ? '✓' : '0/1'}</strong>
                          ) : (
                            <strong>{done}/{sets.length}</strong>
                          )}
                        </div>
                        <span style={{
                          color: 'var(--gray-400)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          transition: 'transform 0.25s ease',
                          transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                        }}>
                          <ChevronDown size={16} />
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ── Collapsible Body (Smooth slide-down accordion) ── */}
                  <div
                    className={`exercise-collapse ${isExpanded ? 'expanded' : ''}`}
                    style={{
                      display: 'grid',
                      gridTemplateRows: isExpanded ? '1fr' : '0fr',
                      transition: 'grid-template-rows 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    }}
                  >
                    <div
                      className="exercise-collapse-inner"
                      style={{
                        overflow: 'hidden',
                        minHeight: 0,
                        opacity: isExpanded ? 1 : 0,
                        transform: isExpanded ? 'translateY(0)' : 'translateY(-6px)',
                        transition: 'opacity 0.22s ease, transform 0.25s ease',
                      }}
                    >
                      <div className="exercise-block-pad" style={{ paddingTop: '2px', paddingBottom: '12px' }}>
                        {/* Persistent per-exercise quick note */}
                        {openNoteIndex === ei ? (
                          <div style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <input
                              type="text"
                              className="input"
                              autoFocus
                              maxLength={140}
                              placeholder="Ej: Asiento en 4 · subir a 18 kg próximo día"
                              value={getExerciseNote(ex)}
                              onChange={e => saveExercisePref(ex, { note: e.target.value })}
                              onKeyDown={e => { if (e.key === 'Enter') setOpenNoteIndex(null) }}
                              style={{
                                flex: 1,
                                height: '32px',
                                padding: '4px 10px',
                                fontSize: '12px',
                                borderRadius: '8px',
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => setOpenNoteIndex(null)}
                              style={{
                                height: '32px',
                                padding: '0 10px',
                                borderRadius: '8px',
                                border: '1px solid var(--gold-border)',
                                background: 'var(--gold-tint)',
                                color: 'var(--gold)',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              Listo
                            </button>
                          </div>
                        ) : getExerciseNote(ex).trim() ? (
                          <button
                            type="button"
                            onClick={() => setOpenNoteIndex(ei)}
                            style={{
                              marginBottom: '8px',
                              width: '100%',
                              textAlign: 'left',
                              padding: '5px 9px',
                              borderRadius: '8px',
                              border: '1px solid var(--gold-border)',
                              background: 'var(--gold-tint)',
                              color: 'var(--gray-200)',
                              fontSize: '11.5px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer',
                            }}
                          >
                            <StickyNote size={11} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {getExerciseNote(ex)}
                            </span>
                          </button>
                        ) : null}

                        {/* Inline Technical Guide Panel */}
                        {openTechIndex === ei && (() => {
                          const exObj = exercises.find(e => parseInt(e.id) === parseInt(ex.exercise_id)) || {
                            id: ex.exercise_id,
                            name: getExerciseName(ex.exercise_id),
                            muscle_group: getExerciseMuscleGroup(ex.exercise_id),
                          }
                          const guide = getExerciseGuideInfo(exObj)
                          const gif = exObj.gif_url || guide?.gifUrl
                          const steps = guide?.instructions?.slice(0, 3) || []
                          return (
                            <div style={{
                              marginBottom: '10px',
                              padding: '10px 12px',
                              borderRadius: '12px',
                              background: 'var(--surface-subtle)',
                              border: '1px solid var(--card-border)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                            }}>
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                {gif && (
                                  <img
                                    src={gif}
                                    alt={exObj.name}
                                    style={{
                                      width: '60px',
                                      height: '60px',
                                      borderRadius: '10px',
                                      objectFit: 'cover',
                                      background: '#fff',
                                      flexShrink: 0,
                                      border: '1px solid var(--card-border)',
                                    }}
                                  />
                                )}
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--white)', marginBottom: '2px' }}>
                                    Técnica · {exObj.muscle_group || 'General'}
                                  </div>
                                  {steps.length > 0 ? (
                                    <ul style={{ margin: 0, paddingLeft: '14px', fontSize: '11px', color: 'var(--gray-300)', lineHeight: 1.4 }}>
                                      {steps.map((st, idx) => <li key={idx}>{st}</li>)}
                                    </ul>
                                  ) : (
                                    <div style={{ fontSize: '11px', color: 'var(--gray-400)' }}>
                                      {exObj.description || 'Controla el movimiento en todo el rango y mantén la postura estable.'}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                <button
                                  type="button"
                                  onClick={() => setTechModalExercise(exObj)}
                                  style={{
                                    background: 'var(--gold-tint)',
                                    color: 'var(--gold)',
                                    border: '1px solid var(--gold-border)',
                                    borderRadius: '8px',
                                    padding: '4px 10px',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Ver ficha completa
                                </button>
                              </div>
                            </div>
                          )
                        })()}

                  {cardio ? (
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', padding: '6px 0 2px' }}>
                      <div style={{ flex: 1 }}>
                        <label className="label" style={{ fontSize: '11px' }}>Duración completada (min)</label>
                        <input
                          className="input"
                          type="number"
                          min="1"
                          disabled={cardioEntry.completed}
                          placeholder={ex.duration_minutes || 30}
                          value={cardioEntry.duration_minutes || ''}
                          onChange={e => updateSet(ei, 0, 'duration_minutes', e.target.value)}
                          style={{ cursor: cardioEntry.completed ? 'not-allowed' : 'text' }}
                        />
                      </div>
                      <button
                        className={`exercise-row-check-btn${cardioEntry.completed ? ' done' : ''}`}
                        style={{ width: '42px', height: '42px', marginBottom: '1px', flexShrink: 0 }}
                        onClick={() => toggleSetComplete(ei, 0)}
                      >
                        <Check size={20} strokeWidth={2.5} />
                      </button>
                    </div>
                  ) : (
                    <>
                      {sets.map((set, si) => {
                        const prevSet = lastPerf?.sets?.[si] || lastPerf?.sets?.[lastPerf.sets.length - 1] || null
                        const prevDisplayWeight = (prevSet?.weight !== undefined && prevSet?.weight !== null && prevSet.weight !== '')
                          ? fromKg(prevSet.weight, exUnit)
                          : null
                        const lastPerfDisplayWeight = (lastPerf?.lastWeight !== undefined && lastPerf?.lastWeight !== null && lastPerf.lastWeight !== '')
                          ? fromKg(lastPerf.lastWeight, exUnit)
                          : ''
                        const prevWeight = sets[si - 1]?.weight || (si === 0 ? (prog?.targetWeight ?? prevDisplayWeight ?? lastPerfDisplayWeight ?? '') : (prevDisplayWeight ?? ''))
                        const ghostWeight = set.weight !== '' ? '' : prevWeight
                        const ghostReps = set.reps !== '' ? '' : (sets[si - 1]?.reps || prog?.targetReps || prevSet?.reps || lastPerf?.lastReps || ex.reps || 10)
                        const isTargetSet = ei === firstPendingEi && si === firstPendingSi && !set.completed
                        const completedPrevWeight = prevDisplayWeight ?? (prevSet?.weight !== undefined && prevSet?.weight !== null && prevSet.weight !== '' ? parseFloat(prevSet.weight) : null)
                        const weightDelta = (set.completed && completedPrevWeight !== null && completedPrevWeight !== undefined)
                          ? Math.round(((parseFloat(set.weight) || 0) - parseFloat(completedPrevWeight)) * 10) / 10
                          : null

                        const curW = parseFloat(set.weight) || 0
                        const curWKg = toKg(curW, exUnit)
                        const curR = parseInt(set.reps) || 0
                        const hasInput = set.weight !== '' && curW > 0 && curR > 0
                        const isNewPR = !set.isWarmup && !!lastPerf && hasInput && curWKg > (parseFloat(lastPerf.prWeight) || 0)
                        const workingSetNum = sets.slice(0, si + 1).filter(s => !s.isWarmup).length

                        // ── Serie activa: única banda resaltada, a todo el ancho de pantalla, sin bordes, controles grandes ──
                        if (isTargetSet) {
                          return (
                            <Fragment key={si}>
                                <div className="set-active-band">
                                  <div className="set-active-top">
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                      <button
                                        type="button"
                                        className="set-active-label"
                                        onClick={() => toggleSetWarmup(ei, si)}
                                        title={set.isWarmup ? 'Serie de calentamiento (toca para cambiar a serie efectiva)' : 'Toca para marcar como calentamiento (C)'}
                                      >
                                        <span className="set-active-dot" />
                                        <span>{set.isWarmup ? 'Calentamiento' : `SET ${workingSetNum}`}</span>
                                      </button>
                                      {isNewPR && (
                                        <span style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          padding: '2px 8px',
                                          borderRadius: '999px',
                                          background: 'rgba(181, 255, 0, 0.18)',
                                          color: 'var(--fitness-lime)',
                                          fontSize: '11px',
                                          fontWeight: 700,
                                          letterSpacing: '0.01em',
                                        }}>
                                          Nuevo PR
                                        </span>
                                      )}
                                    </div>
                                    {prog && !allDone && prog.actionLabel && (
                                      <button
                                        type="button"
                                        className="set-active-suggest-btn"
                                        onClick={() => applySmartOverload(ei, prog)}
                                        title="Aplicar sugerencia a las series pendientes"
                                      >
                                        <Zap size={12} fill="currentColor" style={{ color: 'var(--fitness-lime)' }} />
                                        {prog.actionLabel}
                                      </button>
                                    )}
                                  </div>

                                  <div className="set-active-steppers-grid">
                                    <div className="ios-stepper">
                                      <button type="button" className="ios-stepper-btn" onClick={() => {
                                        const base = parseFloat(set.weight !== '' ? set.weight : ghostWeight) || 0
                                        const nextW = Math.max(0, Math.round((base - 2.5) * 100) / 100)
                                        updateSet(ei, si, 'weight', nextW === 0 ? '' : String(nextW))
                                      }} aria-label="Restar 2.5 kg">−</button>
                                      <div className="set-active-col">
                                        <input
                                          type="number"
                                          inputMode="decimal"
                                          step="0.5"
                                          className="ios-stepper-input"
                                          placeholder={ghostWeight !== '' && ghostWeight !== undefined ? String(ghostWeight) : '—'}
                                          value={set.weight}
                                          onChange={e => {
                                            if (digitCount(e.target.value) > 4) return
                                            updateSet(ei, si, 'weight', e.target.value)
                                          }}
                                        />
                                        <button
                                          type="button"
                                          className="set-active-unit"
                                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                                          onClick={() => toggleExerciseUnit(ex, ei)}
                                          title={exUnit === 'lb' ? 'Toca para cambiar a kilos (kg)' : 'Toca para cambiar a libras (lb)'}
                                        >
                                          {exUnit}
                                        </button>
                                      </div>
                                      <button type="button" className="ios-stepper-btn plus" onClick={() => {
                                        const base = parseFloat(set.weight !== '' ? set.weight : ghostWeight) || 0
                                        const nextW = Math.max(0, Math.round((base + 2.5) * 100) / 100)
                                        if (digitCount(nextW) > 4) return
                                        updateSet(ei, si, 'weight', String(nextW))
                                      }} aria-label="Sumar 2.5 kg">+</button>
                                    </div>

                                    <div className="ios-stepper">
                                      <button type="button" className="ios-stepper-btn" onClick={() => {
                                        const base = parseInt(set.reps !== '' ? set.reps : ghostReps, 10) || 0
                                        const nextR = Math.max(0, base - 1)
                                        updateSet(ei, si, 'reps', nextR === 0 ? '' : String(nextR))
                                      }} aria-label="Restar 1 repetición">−</button>
                                      <div className="set-active-col">
                                        <input
                                          type="number"
                                          inputMode="numeric"
                                          className="ios-stepper-input"
                                          placeholder={ghostReps !== '' && ghostReps !== undefined ? String(ghostReps) : '—'}
                                          value={set.reps}
                                          onChange={e => {
                                            if (digitCount(e.target.value) > 3) return
                                            updateSet(ei, si, 'reps', e.target.value)
                                          }}
                                        />
                                        <span className="set-active-unit">reps</span>
                                      </div>
                                      <button type="button" className="ios-stepper-btn plus" onClick={() => {
                                        const base = parseInt(set.reps !== '' ? set.reps : ghostReps, 10) || 0
                                        const nextR = base + 1
                                        if (digitCount(nextR) > 3) return
                                        updateSet(ei, si, 'reps', String(nextR))
                                      }} aria-label="Sumar 1 repetición">+</button>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    className="set-complete-cta-btn"
                                    onClick={() => toggleSetComplete(ei, si)}
                                  >
                                    <Check size={18} strokeWidth={2.8} />
                                    <span>{set.isWarmup ? 'Completar calentamiento' : 'Completar set'}</span>
                                  </button>
                                </div>
                            </Fragment>
                          )
                        }

                        // ── Series no activas: lista plana y calmada, sin resaltar ──
                        return (
                          <Fragment key={si}>
                            <SwipeableSetRow
                              canDelete={sets.length > 1 && !set.completed}
                              onDelete={() => removeSet(ei, si)}
                            >
                              <div className={`set-flat-row${set.completed ? ' done' : ' pending'}`}>
                                <button
                                  type="button"
                                  className="set-flat-num"
                                  disabled={set.completed}
                                  onClick={() => toggleSetWarmup(ei, si)}
                                  title={set.completed
                                    ? undefined
                                    : (set.isWarmup ? 'Serie de calentamiento (toca para cambiar a serie efectiva)' : 'Toca para marcar como calentamiento (C)')}
                                >
                                  {set.isWarmup ? 'C' : `SET ${workingSetNum}`}
                                </button>
                                <span className="set-flat-summary">
                                  {set.completed ? (
                                    <>
                                      {set.weight || 0} {exUnit} × {set.reps || 0}{set.isWarmup && <em> · calentamiento</em>}
                                      {!set.isWarmup && weightDelta > 0 && (
                                        <span className="set-weight-delta">+{weightDelta}</span>
                                      )}
                                    </>
                                  ) : prevSet ? (
                                    <>{prevDisplayWeight ?? prevSet.weight} {exUnit} × {prevSet.reps}{set.isWarmup && <em> · calentamiento</em>}</>
                                  ) : (
                                    <>{ghostWeight !== '' ? ghostWeight : '—'} {exUnit} × {ghostReps !== '' ? ghostReps : '—'}{set.isWarmup && <em> · calentamiento</em>}</>
                                  )}
                                </span>
                                {set.completed && (
                                  <button type="button" className="set-flat-check" onClick={() => toggleSetComplete(ei, si)} title="Desmarcar serie">
                                    <Check size={12} strokeWidth={3} />
                                  </button>
                                )}
                              </div>
                            </SwipeableSetRow>
                          </Fragment>
                        )
                      })}

                      {/* ── Exercise Footer: Add Set + Replicate Set 1 (Apple Fitness Pills) ── */}
                      <div className="fitness-ex-footer">
                        {sets.length >= 10 ? (
                          <div className="fitness-ex-footer-btn is-disabled">
                            Máximo 10 series
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="fitness-ex-footer-btn"
                            onClick={() => addSet(ei)}
                          >
                            <Plus size={15} strokeWidth={2.3} />
                            <span>Añadir serie</span>
                          </button>
                        )}

                        {sets.length > 1 && !allDone && (sets[0]?.weight !== '' || sets[0]?.reps !== '') && (
                          <button
                            type="button"
                            className="fitness-ex-footer-btn"
                            onClick={() => copyFirstSetToAll(ei)}
                            title="Copiar peso y repeticiones de la Serie 1 al resto"
                          >
                            <span>Replicar S1</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )

              if (isReorderingExercises && ei < todayEx.length - 1) {
                return [
                  cardNode,
                  <div
                    key={`reorder-seam-${ei}`}
                    className="exercise-reorder-seam"
                  >
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_PRESS}
                      onClick={() => swapExercisesInActive(ei, ei + 1)}
                      className="exercise-reorder-pill"
                      aria-label={`Intercambiar ejercicio ${ei + 1} con ${ei + 2}`}
                      title="Intercambiar orden"
                    >
                      <ArrowUpDown size={13} strokeWidth={2.2} />
                    </motion.button>
                  </div>
                ]
              }

              return [cardNode]
            })
          })()}

          {/* Botón para agregar nuevo ejercicio al final de la rutina */}
          {!isReorderingExercises && (
          <button
            type="button"
            onClick={openAddExerciseModal}
            className="btn btn-secondary"
            style={{
              width: '100%',
              padding: '13px 16px',
              borderRadius: '12px',
              border: '1px dashed var(--card-border)',
              background: 'transparent',
              color: 'var(--gray-400)',
              fontSize: '13px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              marginTop: '8px',
              marginBottom: '16px',
              transition: 'all 0.2s ease'
            }}
          >
            <Plus size={15} />
            <span>Agregar ejercicio a la rutina</span>
          </button>
          )}
        </div>

        {/* Exercise Options Menu: Nota / Reordenar / Sustituir / Eliminar */}
        {exerciseOptionsIndex !== null && (() => {
          const optEx = activeExercises[exerciseOptionsIndex]
          if (!optEx) return null
          return (
            <BottomSheet isOpen onClose={() => setExerciseOptionsIndex(null)} title={getExerciseName(optEx.exercise_id)}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <button
                  type="button"
                  className="exercise-menu-item"
                  onClick={() => {
                    const ei = exerciseOptionsIndex
                    setManualExpandedEx(p => ({ ...p, [ei]: true }))
                    setOpenNoteIndex(ei)
                    setExerciseOptionsIndex(null)
                  }}
                >
                  <StickyNote size={17} />
                  <span>{getExerciseNote(optEx).trim() ? 'Editar nota' : 'Añadir nota'}</span>
                </button>
                {activeExercises.length > 1 && (
                  <button
                    type="button"
                    className="exercise-menu-item"
                    onClick={() => {
                      setExerciseOptionsIndex(null)
                      setOpenNoteIndex(null)
                      setIsReorderingExercises(true)
                    }}
                  >
                    <ArrowUpDown size={17} />
                    <span>Reordenar ejercicios</span>
                  </button>
                )}
                <button
                  type="button"
                  className="exercise-menu-item"
                  onClick={() => {
                    openSwapModal(exerciseOptionsIndex)
                    setExerciseOptionsIndex(null)
                  }}
                >
                  <ArrowLeftRight size={17} />
                  <span>Sustituir ejercicio</span>
                </button>
                {optEx.is_substituted && (
                  <button
                    type="button"
                    className="exercise-menu-item"
                    onClick={() => {
                      handleRevertExercise(exerciseOptionsIndex)
                      setExerciseOptionsIndex(null)
                    }}
                  >
                    <RotateCcw size={17} />
                    <span>Restaurar ({getExerciseName(optEx.original_exercise_id)})</span>
                  </button>
                )}
                <button
                  type="button"
                  className="exercise-menu-item danger"
                  onClick={() => {
                    removeExerciseFromActive(exerciseOptionsIndex)
                    setExerciseOptionsIndex(null)
                  }}
                >
                  <Trash2 size={17} />
                  <span>Eliminar ejercicio</span>
                </button>
              </div>
            </BottomSheet>
          )
        })()}

        {/* Swap Exercise Modal — iOS 26 Grouped Sheet (exact match to ExtraWorkoutModal) */}
        {swapModal.isOpen && (
          <BottomSheet
            isOpen
            onClose={() => setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '', makePermanent: false })}
            title="Sustituir ejercicio"
            subtitle={swapModal.exerciseIndex !== null && activeExercises[swapModal.exerciseIndex]
              ? `Reemplazar · ${getExerciseName(activeExercises[swapModal.exerciseIndex].exercise_id)}`
              : undefined}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {/* Card 1: Toggle permanente con interruptor nativo iOS */}
              {selectedRoutine && !selectedRoutine.is_system && (
                <label className="sheet-inner-card" style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '14.5px', fontWeight: 500, color: 'var(--white)', lineHeight: 1.25 }}>
                      Guardar en la rutina
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '2px', lineHeight: 1.35 }}>
                      Actualizar «{selectedRoutine.name}» para próximas sesiones
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="extra-sheet-switch"
                    checked={!!swapModal.makePermanent}
                    onChange={e => setSwapModal(prev => ({ ...prev, makePermanent: e.target.checked }))}
                  />
                </label>
              )}

              {/* Card 2: Buscador + tira de grupos musculares agrupados */}
              <div className="sheet-inner-card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    className="sheet-search-pill"
                    placeholder="Buscar máquina, polea o variante..."
                    value={swapModal.search}
                    onChange={e => setSwapModal(prev => ({ ...prev, search: e.target.value }))}
                    autoFocus
                  />
                  {swapModal.search && (
                    <button
                      type="button"
                      onClick={() => setSwapModal(prev => ({ ...prev, search: '' }))}
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer', display: 'inline-flex' }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <div className="sheet-pill-strip" style={{ padding: 0 }}>
                  <button
                    type="button"
                    onClick={() => setSwapModal(prev => ({ ...prev, selectedMuscleGroup: '' }))}
                    className={`sheet-filter-pill is-inset${swapModal.selectedMuscleGroup === '' ? ' active' : ''}`}
                  >
                    Todos
                  </button>
                  {MUSCLE_GROUPS.map(mg => {
                    const isSel = swapModal.selectedMuscleGroup === mg
                    return (
                      <button
                        key={mg}
                        type="button"
                        onClick={() => setSwapModal(prev => ({ ...prev, selectedMuscleGroup: mg }))}
                        className={`sheet-filter-pill is-inset${isSel ? ' active' : ''}`}
                      >
                        {mg}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Card 3: Lista agrupada iOS 26 sin bordes externos por fila */}
              <div className="sheet-inner-card" style={{ padding: '4px 16px', maxHeight: '42vh', overflowY: 'auto' }}>
                {filteredSwapExercises.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--gray-400)', fontSize: 13.5 }}>
                    No se encontraron ejercicios alternativos.
                  </div>
                ) : (
                  filteredSwapExercises.map((ex, idx) => {
                    const lastPerf = getLastPerformanceForExercise(ex.id)
                    const isCurrentlySelected = swapModal.exerciseIndex !== null && parseInt(activeExercises[swapModal.exerciseIndex]?.exercise_id) === parseInt(ex.id)
                    const isElsewhereInSession = !isCurrentlySelected && activeExercises.some(ae => parseInt(ae.exercise_id) === parseInt(ex.id))
                    return (
                      <div
                        key={ex.id}
                        onClick={() => handleSwapExercise(ex)}
                        className="sheet-grouped-row"
                        style={{
                          borderBottom: idx === filteredSwapExercises.length - 1 ? 'none' : '1px solid var(--separator)',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 14.5, fontWeight: 500, color: 'var(--white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ex.name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                              {ex.muscle_group}
                            </span>
                            {isElsewhereInSession && (
                              <span style={{ fontSize: 11.5, color: 'var(--gold)', fontWeight: 500 }}>
                                · En sesión
                              </span>
                            )}
                            {lastPerf ? (
                              <span style={{ fontSize: 12, color: 'var(--gray-400)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                · {lastPerf.lastWeight} kg × {lastPerf.lastReps}
                              </span>
                            ) : (
                              <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                                · Sin historial
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`sheet-add-pill${isCurrentlySelected ? ' is-selected' : ''}`}
                        >
                          {isCurrentlySelected ? 'Actual' : 'Elegir'}
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </BottomSheet>
        )}

        {/* Add Exercise Modal */}
        {addExerciseModal.isOpen && (
          <div className="modal-overlay" onClick={() => setAddExerciseModal({ isOpen: false, search: '', selectedMuscleGroup: '', makePermanent: true })}>
            <div className="modal" style={{ maxWidth: 440, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
              <div className="modal-header" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16 }}>
                    <Plus size={18} color="var(--gold)" />
                    AGREGAR EJERCICIO
                  </h2>
                  <p style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
                    Añade un nuevo ejercicio a tu sesión
                  </p>
                </div>
                <button type="button" onClick={() => setAddExerciseModal({ isOpen: false, search: '', selectedMuscleGroup: '', makePermanent: true })} className="icon-btn">
                  <X size={16} />
                </button>
              </div>

              {/* Opción de guardar permanente en la rutina */}
              {selectedRoutine && !selectedRoutine.is_system && (
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: addExerciseModal.makePermanent ? '1px solid var(--gold)' : '1px solid var(--border-subtle)',
                  background: addExerciseModal.makePermanent ? 'rgba(var(--gold-rgb), 0.12)' : 'var(--surface-subtle)',
                  cursor: 'pointer',
                  marginBottom: '10px',
                  userSelect: 'none',
                  transition: 'all 0.15s ease'
                }}>
                  <input
                    type="checkbox"
                    checked={!!addExerciseModal.makePermanent}
                    onChange={e => setAddExerciseModal(prev => ({ ...prev, makePermanent: e.target.checked }))}
                    style={{ accentColor: 'var(--gold)', width: 16, height: 16, cursor: 'pointer' }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: addExerciseModal.makePermanent ? 'var(--gold)' : 'var(--white)' }}>
                      Guardar permanentemente en la rutina
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '1px' }}>
                      Se incluirá en "{selectedRoutine.name}" para cuando la vuelvas a hacer
                    </div>
                  </div>
                </label>
              )}

              {/* Search Bar */}
              <div style={{ position: 'relative', marginBottom: 10 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="Buscar ejercicio..."
                  value={addExerciseModal.search}
                  onChange={e => setAddExerciseModal(prev => ({ ...prev, search: e.target.value }))}
                  style={{ paddingLeft: 32, fontSize: 13 }}
                  autoFocus
                />
                {addExerciseModal.search && (
                  <button
                    type="button"
                    onClick={() => setAddExerciseModal(prev => ({ ...prev, search: '' }))}
                    style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer' }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Muscle Group Filter Chips */}
              <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 8, marginBottom: 8, scrollbarWidth: 'none' }}>
                <button
                  type="button"
                  onClick={() => setAddExerciseModal(prev => ({ ...prev, selectedMuscleGroup: '' }))}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 16,
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    border: '1px solid',
                    cursor: 'pointer',
                    background: addExerciseModal.selectedMuscleGroup === '' ? 'var(--gold)' : 'var(--gray-800)',
                    color: addExerciseModal.selectedMuscleGroup === '' ? 'var(--btn-text)' : 'var(--gray-300)',
                    borderColor: addExerciseModal.selectedMuscleGroup === '' ? 'var(--gold)' : 'var(--gray-700)'
                  }}
                >
                  Todos
                </button>
                {MUSCLE_GROUPS.map(mg => {
                  const isSel = addExerciseModal.selectedMuscleGroup === mg
                  return (
                    <button
                      key={mg}
                      type="button"
                      onClick={() => setAddExerciseModal(prev => ({ ...prev, selectedMuscleGroup: mg }))}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 16,
                        fontSize: 11,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        border: '1px solid',
                        cursor: 'pointer',
                        background: isSel ? 'var(--gold)' : 'var(--gray-800)',
                        color: isSel ? 'var(--btn-text)' : 'var(--gray-300)',
                        borderColor: isSel ? 'var(--gold)' : 'var(--gray-700)'
                      }}
                    >
                      {mg}
                    </button>
                  )
                })}
              </div>

              {/* Exercise List */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 180, maxHeight: 360, paddingRight: 4 }}>
                {filteredAddExercises.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--gray-400)', fontSize: 13 }}>
                    No se encontraron ejercicios.
                  </div>
                ) : (
                  filteredAddExercises.map(ex => {
                    const lastPerf = getLastPerformanceForExercise(ex.id)
                    const isInSession = activeExercises.some(ae => parseInt(ae.exercise_id) === parseInt(ex.id))
                    return (
                      <div
                        key={ex.id}
                        onClick={() => handleAddExerciseToSession(ex)}
                        style={{
                          padding: '10px 12px',
                          background: 'var(--gray-800)',
                          border: '1px solid var(--gray-700)',
                          borderRadius: 10,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {ex.name}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 10, color: 'var(--gray-400)', background: 'var(--gray-900)', padding: '1px 6px', borderRadius: 4 }}>
                              {ex.muscle_group}
                            </span>
                            {isInSession && (
                              <span style={{ fontSize: 10, color: 'var(--gold)', background: 'var(--gold-tint)', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                En sesión
                              </span>
                            )}
                            {lastPerf ? (
                              <span style={{ fontSize: 11, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 600 }}>
                                <Clock size={11} />
                                Último: {lastPerf.lastWeight} kg × {lastPerf.lastReps} reps
                              </span>
                            ) : (
                              <span style={{ fontSize: 11, color: 'var(--gray-500)' }}>
                                Sin historial previo
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          style={{
                            padding: '6px 12px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            background: 'rgba(var(--gold-rgb), 0.15)',
                            color: 'var(--gold)',
                            border: '1px solid var(--gold)',
                            cursor: 'pointer',
                            flexShrink: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Plus size={12} />
                          Añadir
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {showManualTimer && (
          <div className="modal-overlay" onClick={() => setShowManualTimer(false)}>
            <div
              className="modal"
              style={{
                maxWidth: 360,
                background: 'var(--black)',
                border: '1px solid var(--card-border)',
                borderRadius: 24,
                padding: '22px 20px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: 'var(--gray-400)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}>
                  <span style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: manualTimerRunning ? 'var(--gold)' : 'var(--gray-500)',
                  }} />
                  Cronómetro
                </span>
                <button
                  type="button"
                  onClick={() => setShowManualTimer(false)}
                  className="ios-rest-close-btn"
                  aria-label="Cerrar cronómetro"
                >
                  <X size={15} strokeWidth={2.2} />
                </button>
              </div>

              <div style={{ textAlign: 'center', padding: '6px 0 4px' }}>
                <div style={{
                  fontFamily: 'var(--font)',
                  fontSize: '56px',
                  fontWeight: 700,
                  lineHeight: 1,
                  color: 'var(--white)',
                  letterSpacing: '-0.04em',
                  fontVariantNumeric: 'tabular-nums',
                }}>
                  {String(Math.floor(manualTimerElapsed / 60)).padStart(2, '0')}:{String(manualTimerElapsed % 60).padStart(2, '0')}
                </div>
                <p style={{ fontSize: 12.5, color: 'var(--gray-500)', marginTop: 8 }}>
                  Planchas, isométricos o descansos libres
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setManualTimerRunning(p => !p)}
                  className={`nrc-pill-btn${manualTimerRunning ? ' secondary' : ''}`}
                  style={{ flex: 2, height: 44 }}
                >
                  {manualTimerRunning ? <><Pause size={15} /> Pausar</> : <><Play size={15} fill="currentColor" /> Iniciar</>}
                </button>
                <button
                  type="button"
                  onClick={() => { setManualTimerRunning(false); setManualTimerElapsed(0); }}
                  className="nrc-pill-btn secondary"
                  style={{ flex: 1, height: 44 }}
                >
                  <RotateCcw size={14} /> 00:00
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {[
                  { label: '30s', sec: 30 },
                  { label: '1m', sec: 60 },
                  { label: '2m', sec: 120 },
                  { label: '3m', sec: 180 },
                ].map(({ label, sec }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => { setManualTimerElapsed(sec); setManualTimerRunning(true); }}
                    style={{
                      cursor: 'pointer',
                      height: 34,
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--card-border)',
                      borderRadius: 9999,
                      color: 'var(--white)',
                      fontWeight: 600,
                      fontSize: 12.5,
                      textAlign: 'center',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {showRpeGuide && (
          <div className="modal-overlay" onClick={() => setShowRpeGuide(false)}>
            <div className="modal" style={{maxWidth:320}} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Escala RPE</h2>
                <button type="button" onClick={() => setShowRpeGuide(false)} className="icon-btn"><X size={16}/></button>
              </div>
              <p style={{fontSize:13,color:'var(--gray-400)',marginBottom:16}}>
                Puntúa del <strong style={{color:'var(--white)'}}>1 al 10</strong> qué tan cerca estuviste de tu límite en cada serie:
              </p>
              <div style={{display:'flex',flexDirection:'column',gap:10}}>
                <div style={{display:'flex',alignItems:'center',gap:12}}>
                  <span className="rpe-badge rpe-low" style={{minWidth:42,justifyContent:'center'}}>1–6</span>
                  <span style={{fontSize:13,color:'var(--gray-300)'}}>Fácil — quedan varias reps en el tanque</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:12}}>
                  <span className="rpe-badge rpe-mid" style={{minWidth:42,justifyContent:'center'}}>7–8</span>
                  <span style={{fontSize:13,color:'var(--gray-300)'}}>Difícil — quedan 1–3 reps</span>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:12}}>
                  <span className="rpe-badge rpe-high" style={{minWidth:42,justifyContent:'center'}}>9–10</span>
                  <span style={{fontSize:13,color:'var(--gray-300)'}}>Al límite — fallo técnico o muscular</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRpeGuide(false)}
                className="btn"
                style={{width:'100%',marginTop:20,fontSize:13}}
              >
                Entendido
              </button>
            </div>
          </div>
        )}

        <div className="footer-actions">
          {isPausedUI ? (
            <>
              <button
                type="button"
                className="nrc-pill-btn secondary"
                onClick={handleRequestFinish}
                disabled={saving}
                style={{ flex: 0.8 }}
              >
                {saving ? <RotateCcw size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle2 size={15} />}
                <span>{activeWorkout?.id ? 'Guardar' : 'Finalizar'}</span>
              </button>
              <button
                type="button"
                className="nrc-pill-btn"
                onClick={() => setIsPausedUI(false)}
                title="Reanudar entrenamiento"
                style={{ flex: 1.4 }}
              >
                <Play size={16} fill="currentColor" />
                <span>Reanudar</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="nrc-pill-btn secondary"
                onClick={() => setIsPausedUI(true)}
                title="Pausar entrenamiento"
                style={{ flex: 0.8 }}
              >
                <Pause size={15} />
                <span>Pausa</span>
              </button>
              <button
                type="button"
                className="nrc-pill-btn"
                onClick={handleRequestFinish}
                disabled={saving}
                style={{ flex: 1.4 }}
              >
                {saving ? <RotateCcw size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle2 size={16} />}
                <span>{activeWorkout?.id ? 'Guardar cambios' : 'Finalizar entreno'}</span>
              </button>
            </>
          )}
        </div>

        {techModalExercise && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10000,
              background: 'var(--black)',
              overflowY: 'auto',
              padding: '0 16px 40px',
            }}
          >
            <div style={{ maxWidth: '520px', margin: '0 auto' }}>
              <ExerciseDetailModal
                exercise={techModalExercise}
                onClose={() => setTechModalExercise(null)}
                onAskCoach={() => {
                  setTechModalExercise(null)
                  if (typeof navigateTo === 'function') navigateTo('coach')
                }}
              />
            </div>
          </div>
        )}

        {/* Floating Rest Countdown Bar (iOS 26 Live Activity Card) */}
        {(isRestActive || restSecondsLeft > 0) && (
          <div className="ios-rest-timer-bar ios-live-timer-pill">
            <div className="ios-live-timer-main-row">
              <div className="ios-live-timer-controls">
                <button
                  type="button"
                  className="ios-live-timer-circle is-accent"
                  onClick={() => {
                    restSyncReadyRef.current = true
                    const nextRunning = !isRestActive
                    setIsRestActive(nextRunning)
                    setRestEndTime(nextRunning && restSecondsLeft > 0 ? Date.now() + restSecondsLeft * 1000 : null)
                  }}
                  aria-label={isRestActive ? 'Pausar temporizador' : 'Reanudar temporizador'}
                  title={isRestActive ? 'Pausar' : 'Reanudar'}
                >
                  {isRestActive ? <Pause size={18} fill="currentColor" strokeWidth={0} /> : <Play size={18} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
                </button>
                <button
                  type="button"
                  className="ios-live-timer-circle is-close"
                  onClick={() => {
                    restSyncReadyRef.current = true
                    setIsRestActive(false)
                    setRestSecondsLeft(0)
                    setRestEndTime(null)
                  }}
                  aria-label="Cerrar temporizador"
                  title="Saltar descanso"
                >
                  <X size={18} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className="ios-live-timer-circle is-close"
                  onClick={() => {
                    restSyncReadyRef.current = true
                    const nextSecs = Math.max(0, restSecondsLeft - 15)
                    if (nextSecs <= 0) {
                      setIsRestActive(false)
                      setRestSecondsLeft(0)
                      setRestEndTime(null)
                    } else {
                      setRestSecondsLeft(nextSecs)
                      if (isRestActive) setRestEndTime(Date.now() + nextSecs * 1000)
                    }
                  }}
                  aria-label="Restar 15 segundos"
                  title="-15s"
                >
                  <ChevronsLeft size={18} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  className="ios-live-timer-circle is-close"
                  onClick={() => {
                    restSyncReadyRef.current = true
                    const nextSecs = restSecondsLeft + 15
                    setRestSecondsLeft(nextSecs)
                    setTotalRestSeconds(prev => Math.max(prev || 0, nextSecs))
                    if (isRestActive) setRestEndTime(Date.now() + nextSecs * 1000)
                  }}
                  aria-label="Sumar 15 segundos"
                  title="+15s"
                >
                  <ChevronsRight size={18} strokeWidth={2.2} />
                </button>
              </div>

              <div className="ios-live-timer-readout">
                <span
                  className="ios-live-timer-digits apple-tabular"
                  style={{ color: restSecondsLeft <= 5 ? 'var(--red)' : 'var(--fitness-lime)' }}
                >
                  {String(Math.floor(restSecondsLeft / 60)).padStart(2, '0')}:{String(restSecondsLeft % 60).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="ios-live-timer-hairline" aria-hidden="true">
              <div
                className="ios-live-timer-hairline-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, (restSecondsLeft / (totalRestSeconds || 1)) * 100))}%`,
                  background: restSecondsLeft <= 5 ? 'var(--red)' : 'var(--fitness-lime)',
                }}
              />
            </div>
          </div>
        )}

        {/* iOS Dynamic Island / Activity Alert when Rest finishes */}
        {restBurstEffect && (
          <div key={restBurstEffect.key} className="ios-rest-hud-overlay">
            <div className="ios-rest-hud-island">
              <div className="ios-rest-hud-icon">
                <Zap size={16} fill="var(--gold)" color="var(--gold)" />
              </div>
              <div style={{ minWidth: 0, flex: 1, textAlign: 'left' }}>
                <div className="ios-rest-hud-title">{restBurstEffect.title}</div>
                {restBurstEffect.subtitle && (
                  <div className="ios-rest-hud-subtitle">{restBurstEffect.subtitle}</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── MAIN RENDER ───────────────────────────────────────────────────────────
  return (
    <div
      ref={setMonoRoot}
      className={
        view === 'active'
          ? 'app-container nrc-mono fitness-active-theme'
          : (view === 'list' || view === 'detail')
            ? 'app-container nrc-mono'
            : 'app-container'
      }
      style={(view === 'list' || view === 'active' || view === 'detail') ? { margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' } : undefined}
    >
      {view === 'list' ? (
        <>
          <div
            className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}
          >
            <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
              {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
            </button>
            <span className="nrc-sticky-title">Entrenamientos</span>
            <div className="nrc-top-bar-actions">
              <HeaderSyncIndicator />
              <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
                {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
              </button>
            </div>
          </div>
          <HealthCategoryBar
            activeId="workouts"
            workoutsThisWeek={getWeeklyStats().totalWorkouts}
            onSelect={(targetPage) => {
              if (targetPage !== 'workouts') navigateTo(targetPage)
            }}
          />
          <div className="nrc-large-title-block">
            <h1 className="nrc-page-title">Entrenamientos</h1>
          </div>
        </>
      ) : view === 'detail' ? (
        <div className="exercise-detail-header workout-detail-sticky-header" style={{ alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => { setShowDetailMenu(false); setView('list') }}
            className="ios26-sheet-glass-btn"
            style={{ width: 40, height: 40 }}
            title="Volver a sesiones"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="exercise-detail-title-wrapper" style={{ textAlign: 'center' }}>
            <h2 className="exercise-detail-title" style={{ fontSize: 16, fontWeight: 600 }}>Detalle del entrenamiento</h2>
          </div>
          {workoutDetail ? (
            <button
              type="button"
              onClick={() => setShowDetailMenu(true)}
              className="ios26-sheet-glass-btn"
              style={{ width: 40, height: 40 }}
              title="Más opciones"
            >
              <MoreHorizontal size={18} />
            </button>
          ) : (
            <div style={{ width: 40, flexShrink: 0 }} />
          )}
        </div>
      ) : null}

      {showDetailMenu && workoutDetail && (() => {
        const isExtra = isExtraWorkout(workoutDetail)
        const isLongDuration = (workoutDetail.duration_minutes || 0) > 180
        const sheetTitle = isExtra ? getWorkoutDisplayTitle(workoutDetail, routines) : (workoutDetail.routine?.name || 'Entrenamiento')
        return (
          <BottomSheet isOpen onClose={() => setShowDetailMenu(false)} title={sheetTitle}>
            <div className="sheet-inner-card" style={{ padding: '4px 16px', display: 'flex', flexDirection: 'column' }}>
              <button
                type="button"
                className="exercise-menu-item"
                onClick={() => {
                  setShowDetailMenu(false)
                  if (isExtra) {
                    setEditingExtraWorkout(workoutDetail)
                    setExtraModalOpen(true)
                  } else {
                    startEditFromDetail()
                  }
                }}
              >
                <Edit2 size={17} /><span>{isExtra ? 'Editar actividad' : 'Editar entrenamiento'}</span>
              </button>
              {!isExtra && (
                <button
                  type="button"
                  className="exercise-menu-item"
                  onClick={() => {
                    setShowDetailMenu(false)
                    setEditingDurationModal({
                      isOpen: true,
                      duration: isLongDuration ? 60 : (workoutDetail.duration_minutes || 60),
                      isSaving: false
                    })
                  }}
                >
                  <Clock size={17} /><span>Ajustar tiempo</span>
                </button>
              )}
              <button
                type="button"
                className="exercise-menu-item danger"
                onClick={() => {
                  setShowDetailMenu(false)
                  promptDeleteWorkout(workoutDetail)
                }}
              >
                <Trash2 size={17} /><span>{isExtra ? 'Eliminar actividad' : 'Eliminar entrenamiento'}</span>
              </button>
            </div>
          </BottomSheet>
        )
      })()}

      <PullToRefresh onRefresh={loadData} disabled={view !== 'list'}>
      <main className={`main-container${view === 'active' ? ' active-workout-main' : ''}`} style={view === 'active' ? { paddingTop: 0 } : undefined}>

        {error && (
          <div className="error">
            <span>{error}</span>
            <button onClick={() => setError('')} className="error-close"><X size={14} /></button>
          </div>
        )}

        {loading
          ? <ScreenSkeleton variant="workouts" />
          : view === 'list'   ? renderListView()
          : view === 'active' ? renderActiveView()
          : view === 'detail' ? renderDetailView()
          : null}

        {/* Workout Complete Summary & Celebration Modal */}
        <WorkoutSummaryModal
          isOpen={workoutSummaryModal.isOpen}
          routineName={workoutSummaryModal.data?.routineName}
          durationMinutes={workoutSummaryModal.data?.durationMinutes}
          wasDurationAdjusted={workoutSummaryModal.data?.wasDurationAdjusted}
          rawElapsed={workoutSummaryModal.data?.rawElapsed}
          totalVolumeKg={workoutSummaryModal.data?.totalVolumeKg}
          totalSets={workoutSummaryModal.data?.totalSets}
          completedSets={workoutSummaryModal.data?.completedSets}
          completedExercises={workoutSummaryModal.data?.completedExercises}
          totalExercises={workoutSummaryModal.data?.totalExercises}
          exerciseBreakdown={workoutSummaryModal.data?.exerciseBreakdown || []}
          weekWorkoutCount={workoutSummaryModal.data?.weekWorkoutCount || 1}
          onConfirmSave={saveWorkout}
          onCancel={() => setWorkoutSummaryModal({ isOpen: false, data: null })}
          isSaving={saving}
        />

        {/* Extra Workout (Add/Edit) Modal */}
        <ExtraWorkoutModal
          isOpen={extraModalOpen}
          container={monoRoot}
          onClose={() => { setExtraModalOpen(false); setEditingExtraWorkout(null) }}
          onSaved={(savedWorkout) => {
            loadData(false, true)
            if (savedWorkout && workoutDetail && (workoutDetail.id === savedWorkout.id || !workoutDetail.id)) {
              setWorkoutDetail(savedWorkout)
            }
          }}
          userId={user?.id}
          weightKg={userWeightKg}
          initialWorkout={editingExtraWorkout}
        />

        {/* Session Selector Sheet (Desfases y Días de Descanso) */}
        <SessionSelectorSheet
          isOpen={sessionSelectorModal.isOpen}
          data={sessionSelectorModal}
          container={monoRoot}
          onClose={() => setSessionSelectorModal({ isOpen: false, routine: null, pendingSessions: [], todayDayName: '', todayEx: [], isTodayRest: false, isTodayCompleted: false, completedSessionDays: [] })}
          onSelectSession={(dayName) => {
            setSessionSelectorModal({ isOpen: false, routine: null, pendingSessions: [], todayDayName: '', todayEx: [], isTodayRest: false, isTodayCompleted: false, completedSessionDays: [] })
            startWorkout(sessionSelectorModal.routine, new Date(), dayName)
          }}
          getMuscleGroups={getMuscleGroups}
          getDayLabel={getDayLabel}
          daysOfWeek={DAYS_OF_WEEK}
        />

        {/* Modal de confirmación para eliminar sesión/entrenamiento */}
        {deleteConfirmModal.isOpen && (
          <div
            className="modal-overlay"
            onClick={() => {
              if (!deleteConfirmModal.isDeleting) {
                setDeleteConfirmModal(prev => ({ ...prev, isOpen: false }))
              }
            }}
          >
            <div
              className="modal"
              style={{ maxWidth: 360 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="modal-header">
                <h2 className="modal-title">
                  {deleteConfirmModal.isDiscardInProgress
                    ? 'DESCARTAR ENTRENAMIENTO'
                    : deleteConfirmModal.isExtra
                      ? 'ELIMINAR ACTIVIDAD'
                      : 'ELIMINAR ENTRENAMIENTO'}
                </h2>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setDeleteConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  disabled={deleteConfirmModal.isDeleting}
                >
                  <X size={18} />
                </button>
              </div>

              <p style={{ fontSize: 13, color: 'var(--gray-300)', marginBottom: 20, lineHeight: 1.5 }}>
                {deleteConfirmModal.isDiscardInProgress
                  ? '¿Descartar este entrenamiento en progreso? Se perderán las series marcadas en esta sesión.'
                  : '¿Estás seguro de que deseas borrar? Se perderán los datos de esta sesión.'}
              </p>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  disabled={deleteConfirmModal.isDeleting}
                  onClick={() => setDeleteConfirmModal(prev => ({ ...prev, isOpen: false }))}
                >
                  No
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{
                    flex: 1,
                    background: '#ef4444',
                    borderColor: '#ef4444',
                    color: '#ffffff',
                    fontWeight: 700
                  }}
                  disabled={deleteConfirmModal.isDeleting}
                  onClick={confirmDeleteWorkout}
                >
                  {deleteConfirmModal.isDeleting
                    ? 'Borrando...'
                    : deleteConfirmModal.isDiscardInProgress
                      ? 'Sí, descartar'
                      : 'Sí, borrar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
      </PullToRefresh>
    </div>
  )
}
