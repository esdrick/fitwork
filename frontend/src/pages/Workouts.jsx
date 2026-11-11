import { useState, useEffect, useCallback, Fragment } from 'react'
import { useAuth } from '../context/AuthContext'
import { workoutService, getWeekRange, formatDate, formatDuration } from '../services/workouts'
import { routineService, DAYS_OF_WEEK } from '../services/routines'
import { exerciseService, MUSCLE_GROUPS } from '../services/exercises'
import { cacheSet, cacheGet } from '../services/dataCache'
import {
  Dumbbell,
  Plus,
  Play,
  Pause,
  Square,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  Circle,
  Trophy,
  Flame,
  Calendar,
  ArrowLeft,
  LogOut,
  User,
  Timer,
  X,
  Edit2,
  Trash2,
  Sun,
  Moon,
  Video,
  HelpCircle,
  Lock,
  Unlock,
  Smartphone,
  ArrowLeftRight,
  Search,
  Sparkles,
  RefreshCw,
  Info,
  Zap
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import PullToRefresh from '../components/PullToRefresh'
import { useWakeLock } from '../hooks/useWakeLock'
import { useHaptic } from '../hooks/useHaptic'
import ExerciseDetailModal from '../components/ExerciseDetailModal'
import { ConfettiCanvas, WorkoutSummaryModal } from '../components/CelebrationEffects'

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

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function Workouts({ navigateTo, onLogout, onActiveWorkoutChange }) {
  const { user } = useAuth()
  const [workouts, setWorkouts] = useState([])
  const [routines, setRoutines] = useState([])
  const [exercises, setExercises] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [view, setView] = useState('list')
  const [selectedRoutine, setSelectedRoutine] = useState(null)
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [activeWorkout, setActiveWorkout] = useState(null)
  const [selectedWorkout, setSelectedWorkout] = useState(null)
  const [workoutDetail, setWorkoutDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [viewingExercise, setViewingExercise] = useState(null)

  const [activeRoutineId, setActiveRoutineId] = useState(() => {
    const stored = localStorage.getItem('activeRoutineId')
    return stored ? parseInt(stored) : null
  })

  const { isLocked, requestWakeLock, releaseWakeLock } = useWakeLock()
  const { vibrateTap, vibrateSuccess, vibrateTimerComplete, unlockAudio } = useHaptic()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    if (view === 'active') {
      requestWakeLock()
      unlockAudio?.()
      onActiveWorkoutChange?.(true)
    } else {
      releaseWakeLock()
      onActiveWorkoutChange?.(false)
    }
    return () => onActiveWorkoutChange?.(false)
  }, [view, requestWakeLock, releaseWakeLock, onActiveWorkoutChange, unlockAudio])

  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
    }
  }, [user?.active_routine_id])

  const { theme, toggleTheme } = useTheme()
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
  const [activeExercises, setActiveExercises] = useState([])
  const [allWorkoutsHistory, setAllWorkoutsHistory] = useState([])
  const [swapModal, setSwapModal] = useState({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '' })
  const [showRpeGuide, setShowRpeGuide] = useState(false)
  const [workoutStartTime, setWorkoutStartTime] = useState(null)
  const [saving, setSaving] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  // Map of dateString → progress object (supports multiple simultaneous in-progress workouts)
  const [savedProgressMap, setSavedProgressMap] = useState({})
  const [workoutTargetDate, setWorkoutTargetDate] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')

  // Rest countdown timer state
  const [restSecondsLeft, setRestSecondsLeft] = useState(0)
  const [totalRestSeconds, setTotalRestSeconds] = useState(60)
  const [isRestActive, setIsRestActive] = useState(false)
  const [restInfo, setRestInfo] = useState(null)
  const [restBurstEffect, setRestBurstEffect] = useState(null)

  // Celebration & Summary states
  const [workoutSummaryModal, setWorkoutSummaryModal] = useState({
    isOpen: false,
    data: null
  })

  const playRestEndAlert = () => {
    vibrateTimerComplete()
    try {
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([200, 100, 200, 100, 300])
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (AudioCtx) {
        let ctx = window.__sharedFitworkAudioCtx
        if (!ctx) {
          ctx = new AudioCtx()
          window.__sharedFitworkAudioCtx = ctx
        }
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {})
        }
        const playTone = (freq, start, duration) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(freq, ctx.currentTime + start)
          gain.gain.setValueAtTime(0.4, ctx.currentTime + start)
          gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + start + duration)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(ctx.currentTime + start)
          osc.stop(ctx.currentTime + start + duration)
        }
        playTone(587.33, 0, 0.15)
        playTone(880, 0.18, 0.25)
      }
    } catch (e) {
      console.warn('[AudioContext Alert Error]', e.message)
    }
  }

  useEffect(() => {
    let interval = null
    if (isRestActive && restSecondsLeft > 0) {
      interval = setInterval(() => {
        setRestSecondsLeft(prev => {
          if (prev <= 1) {
            setIsRestActive(false)
            playRestEndAlert()

            const phrases = [
              "LET'S GO!",
              "¡A DARLE!",
              "¡A POR TODAS!",
              "¡CON TODO!",
              "¡A ROMPERLA!"
            ]
            const randomPhrase = phrases[Math.floor(Math.random() * phrases.length)]
            const targetSubtitle = restInfo?.isBetweenExercises && restInfo?.nextExerciseName
              ? `Siguiente: ${restInfo.nextExerciseName}`
              : (restInfo?.exerciseName ? `${restInfo.exerciseName}${restInfo?.setNumber ? ` · Serie ${restInfo.setNumber}` : ''}` : '¡Tu turno!')

            setRestBurstEffect({
              title: randomPhrase,
              subtitle: targetSubtitle,
              key: Date.now()
            })

            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isRestActive, restSecondsLeft, restInfo])

  useEffect(() => {
    if (!restBurstEffect) return
    const timeout = setTimeout(() => {
      setRestBurstEffect(null)
    }, 1350)
    return () => clearTimeout(timeout)
  }, [restBurstEffect])

  useEffect(() => { loadData() }, [weekOffset])

  const persistProgress = (nextSets, targetDate = workoutTargetDate, routine = selectedRoutine, startTime = workoutStartTime, activeWkId = activeWorkout?.id, currentActiveExercises = activeExercises) => {
    if (!routine || !nextSets || Object.keys(nextSets).length === 0) return
    const dateKey = (targetDate || new Date()).toDateString()
    const saved = {
      routineId: routine.id,
      startTime: startTime ? (startTime instanceof Date ? startTime.toISOString() : startTime) : null,
      exerciseSets: nextSets,
      activeWorkoutId: activeWkId ?? null,
      targetDate: targetDate ? (targetDate instanceof Date ? targetDate.toISOString() : targetDate) : null,
      activeExercises: currentActiveExercises || []
    }
    const raw = localStorage.getItem('workoutInProgress')
    let all = {}
    try { all = JSON.parse(raw) || {} } catch {}
    all[dateKey] = saved
    localStorage.setItem('workoutInProgress', JSON.stringify(all))
    setSavedProgressMap(all)
  }

  // Load all in-progress workouts from localStorage after routines are ready
  useEffect(() => {
    if (routines.length === 0) return
    const raw = localStorage.getItem('workoutInProgress')
    if (!raw) return
    try {
      let all = JSON.parse(raw)
      // Migrate old single-object format to keyed-by-date format
      if (all && 'routineId' in all) {
        const dateKey = all.targetDate ? new Date(all.targetDate).toDateString() : new Date().toDateString()
        all = { [dateKey]: all }
        localStorage.setItem('workoutInProgress', JSON.stringify(all))
      }
      const valid = {}
      Object.entries(all).forEach(([key, p]) => {
        if (routines.find(r => String(r.id) === String(p.routineId))) valid[key] = p
      })
      setSavedProgressMap(valid)
      localStorage.setItem('workoutInProgress', JSON.stringify(valid))
    } catch { localStorage.removeItem('workoutInProgress') }
  }, [routines])

  // Auto-save active workout state keyed by its target date
  useEffect(() => {
    if (view !== 'active' || !selectedRoutine || Object.keys(exerciseSets).length === 0) return
    persistProgress(exerciseSets)
  }, [exerciseSets, activeExercises, view, selectedRoutine, workoutStartTime, activeWorkout, workoutTargetDate])

  const parseRoutines = (routinesData) => routinesData.map(r => {
    try {
      const s = JSON.parse(r.description)
      if (s?.schedule) return { ...r, schedule: s.schedule, description: s.description || '' }
    } catch {}
    return { ...r, schedule: {} }
  })

  const loadData = async () => {
    setLoading(true)
    try {
      const weekRange = getWeekRange(new Date())
      weekRange.startDate.setDate(weekRange.startDate.getDate() + weekOffset * 7)
      weekRange.endDate.setDate(weekRange.endDate.getDate() + weekOffset * 7)
      const [workoutsData, allWorkouts, routinesData, exercisesData] = await Promise.all([
        workoutService.getByDateRange(weekRange.startDate.toISOString(), weekRange.endDate.toISOString()),
        workoutService.getAll().catch(() => []),
        routineService.getAll(),
        exerciseService.getAll()
      ])
      setWorkouts(workoutsData)
      setAllWorkoutsHistory(allWorkouts || [])
      setRoutines(parseRoutines(routinesData))
      setExercises(exercisesData)
      cacheSet('workouts_w' + weekOffset, workoutsData)
      cacheSet('all_workouts_history', allWorkouts || [])
      cacheSet('routines_raw', routinesData)
      cacheSet('exercises', exercisesData)
    } catch {
      const cw = cacheGet('workouts_w' + weekOffset)
      const ca = cacheGet('all_workouts_history')
      const cr = cacheGet('routines_raw')
      const ce = cacheGet('exercises')
      if (cw) setWorkouts(cw)
      if (ca && ca.some(w => Array.isArray(w.exercises))) setAllWorkoutsHistory(ca)
      if (cr) setRoutines(parseRoutines(cr))
      if (ce) setExercises(ce)
      if (!cw && !cr) setError('Error al cargar datos')
    } finally { setLoading(false) }
  }

  const getExerciseName = id => exercises.find(e => e.id === parseInt(id))?.name || 'Ejercicio'
  const getExerciseMuscleGroup = id => exercises.find(e => e.id === parseInt(id))?.muscle_group || ''
  const getExerciseObj = id => exercises.find(e => e.id === parseInt(id)) || { id, name: getExerciseName(id), muscle_group: getExerciseMuscleGroup(id) || 'General' }
  const isCardioEx = id => getExerciseMuscleGroup(id) === 'Cardio'
  const getDayOfWeek = date => ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][date.getDay()]
  const getDayLabel = v => DAYS_OF_WEEK.find(d => d.value === v)?.label || v
  const getTodayWorkout = () => {
    const today = new Date()
    return workouts.find(w => new Date(w.date).toDateString() === today.toDateString())
  }

  // Get the most recent load / reps for an exercise from workout history
  const getLastPerformanceForExercise = useCallback((exerciseId, excludeWorkoutId = null) => {
    if (!exerciseId) return null
    const eid = parseInt(exerciseId)
    const historyList = (allWorkoutsHistory && allWorkoutsHistory.length > 0) ? allWorkoutsHistory : (workouts || [])
    const sorted = [...historyList].sort((a, b) => new Date(b.date) - new Date(a.date))
    for (const w of sorted) {
      if (excludeWorkoutId && String(w.id) === String(excludeWorkoutId)) continue
      const foundEx = w.exercises?.find(e => {
        const idToCheck = e.exercise_id ?? e.exercise?.id ?? e.id
        return parseInt(idToCheck) === eid
      })
      if (foundEx && foundEx.sets?.length > 0) {
        const validSets = foundEx.sets.filter(s => (s.weight !== undefined && s.weight !== null && s.weight !== '') || (s.reps && parseInt(s.reps) > 0))
        if (validSets.length > 0) {
          const maxWeightSet = validSets.reduce((max, s) => (parseFloat(s.weight) || 0) > (parseFloat(max.weight) || 0) ? s : max, validSets[0])
          const lastSet = validSets[validSets.length - 1]
          return {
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
    }
    return null
  }, [allWorkoutsHistory, workouts])

  const startWorkout = (routine, targetDate = new Date()) => {
    const dayOfWeek = getDayOfWeek(targetDate)
    const dayEx = routine.schedule?.[dayOfWeek] || []
    if (!dayEx.length) { setError(`Sin ejercicios para ${getDayLabel(dayOfWeek)}`); return }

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
      const mode = ex.execution_mode || (isCardioEx(ex.exercise_id) ? 'distance_time' : 'sets_reps')
      if (mode === 'time_based') {
        const count = parseInt(ex.sets) || 3
        const list = []
        for (let s = 0; s < count; s++) {
          list.push({ work_seconds: ex.work_seconds || 40, rest_seconds: ex.rest_seconds || 20, completed: false })
        }
        init[i] = list
      } else if (mode === 'distance_time' || isCardioEx(ex.exercise_id)) {
        init[i] = [{ duration_minutes: ex.duration_minutes || 30, distance_meters: ex.distance_meters || 0, completed: false }]
      } else {
        const lastPerf = getLastPerformanceForExercise(ex.exercise_id)
        const count = parseInt(ex.sets) || 1
        if (lastPerf && lastPerf.sets && lastPerf.sets.length > 0) {
          init[i] = Array.from({ length: count }, (_, si) => {
            const prevSet = lastPerf.sets[si] || lastPerf.sets[lastPerf.sets.length - 1]
            return {
              reps: prevSet?.reps || ex.reps || 10,
              weight: prevSet?.weight !== undefined && prevSet?.weight !== null && prevSet?.weight !== '' ? String(prevSet.weight) : '',
              rpe: '',
              completed: false
            }
          })
        } else {
          init[i] = Array.from({ length: count }, () => ({
            reps: ex.reps || 10,
            weight: '',
            rpe: '',
            completed: false
          }))
        }
      }
    })
    setExerciseSets(init)
    setActiveWorkout({ routine_id: routine.id, exercises: initialActiveExercises.map((ex,i) => ({ exercise_id: ex.exercise_id, order: i, sets: [] })) })
    persistProgress(init, targetDate, routine, sTime, null, initialActiveExercises)
    setView('active')
  }

  const handleStartWorkoutClick = (routine) => {
    if (getTodayWorkout()) { setError('Ya entrenaste hoy. Edita desde el historial.'); setTimeout(() => setError(''), 4000); return }
    const dateKey = new Date().toDateString()
    const existing = savedProgressMap[dateKey]
    if (existing && String(existing.routineId) === String(routine.id) && Object.keys(existing.exerciseSets || {}).length > 0) {
      restoreProgress(existing)
      return
    }
    startWorkout(routine, new Date())
  }

  const startEditFromDetail = async () => {
    if (!workoutDetail || !selectedRoutine) return
    const workoutDate = new Date(workoutDetail.date)
    if (workoutDate.toDateString() !== new Date().toDateString()) { setError('Solo puedes editar entrenamientos de hoy'); return }
    const workoutDayOfWeek = getDayOfWeek(workoutDate)
    const todayEx = selectedRoutine.schedule?.[workoutDayOfWeek] || []
    setWorkoutTargetDate(workoutDate)
    setActiveWorkout({ id: workoutDetail.id, routine_id: workoutDetail.routine_id, date: workoutDetail.date, duration_minutes: workoutDetail.duration_minutes, exercises: workoutDetail.exercises })
    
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
    setExerciseSets(progress.exerciseSets)
    setWorkoutStartTime(progress.startTime ? new Date(progress.startTime) : null)
    const targetD = progress.targetDate ? new Date(progress.targetDate) : null
    setWorkoutTargetDate(targetD)

    // Restore activeExercises if saved, otherwise fallback to routine schedule
    const dayOfWeek = getDayOfWeek(targetD || new Date())
    const dayEx = routine.schedule?.[dayOfWeek] || []
    if (progress.activeExercises && progress.activeExercises.length > 0) {
      setActiveExercises(progress.activeExercises)
    } else {
      setActiveExercises(dayEx.map((ex, i) => ({
        ...ex,
        exercise_id: parseInt(ex.exercise_id),
        original_exercise_id: parseInt(ex.exercise_id),
        is_substituted: false,
        order: i
      })))
    }

    setActiveWorkout(progress.activeWorkoutId
      ? { id: progress.activeWorkoutId, routine_id: routine.id }
      : { routine_id: routine.id, exercises: [] })
    setView('active')
  }

  const discardProgress = (progress) => {
    const dateKey = progress?.targetDate
      ? new Date(progress.targetDate).toDateString()
      : new Date().toDateString()
    setSavedProgressMap(prev => {
      const next = { ...prev }
      delete next[dateKey]
      localStorage.setItem('workoutInProgress', JSON.stringify(next))
      return next
    })
  }

  const pauseWorkout = () => {
    if (selectedRoutine && Object.keys(exerciseSets).length > 0) {
      persistProgress(exerciseSets)
    }
    setView('list')
    setActiveWorkout(null)
  }

  const deleteWorkout = async (id) => {
    if (!confirm('¿Eliminar este entrenamiento?')) return
    if (!navigator.onLine) { setError('Sin conexión — no se puede eliminar ahora'); return }
    try { await workoutService.delete(id); await loadData(); setView('list'); setWorkoutDetail(null); setSelectedWorkout(null) }
    catch { setError('Error al eliminar') }
  }

  const openSwapModal = (ei) => {
    const currentEx = activeExercises[ei]
    const currentMuscleGroup = getExerciseMuscleGroup(currentEx?.exercise_id) || ''
    setSwapModal({
      isOpen: true,
      exerciseIndex: ei,
      search: '',
      selectedMuscleGroup: currentMuscleGroup
    })
  }

  const handleSwapExercise = (newExercise) => {
    if (swapModal.exerciseIndex === null) return
    const ei = swapModal.exerciseIndex
    const currentActive = activeExercises[ei]
    const newExId = parseInt(newExercise.id)
    const origId = currentActive.original_exercise_id || currentActive.exercise_id
    const isSubstituted = newExId !== parseInt(origId)

    const updatedExercise = {
      ...currentActive,
      exercise_id: newExId,
      original_exercise_id: origId,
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
    setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '' })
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
              resolvedWeight = String(lastPerf.lastWeight)
            }
          }

          let resolvedReps = s.reps
          if (resolvedReps === '' || resolvedReps === undefined || resolvedReps === null) {
            resolvedReps = list[si - 1]?.reps || lastPerf?.lastReps || ex?.reps || 10
          }

          return {
            ...s,
            weight: resolvedWeight,
            reps: resolvedReps,
            completed: true
          }
        }
        return { ...s, completed: false }
      })
      const next = { ...p, [ei]: updated }
      persistProgress(next)
      return next
    })

    if (nextCompleted) {
      vibrateSuccess()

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

        const nextEx = nextEi !== -1 ? activeExercises[nextEi] : null
        const nextExName = nextEx ? getExerciseName(nextEx.exercise_id) : null
        const randomQuote = MOTIVATIONAL_REST_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_REST_QUOTES.length)]

        if (nextEx) {
          // ⏱️ 2 minutos (120s) de descanso entre ejercicios
          const targetRest = 120
          setTotalRestSeconds(targetRest)
          setRestSecondsLeft(targetRest)
          setIsRestActive(true)
          setRestInfo({
            exerciseName: getExerciseName(ex?.exercise_id) || 'Ejercicio',
            setNumber: null,
            totalSets: null,
            isBetweenExercises: true,
            motivationalQuote: randomQuote,
            nextExerciseName: nextExName,
            targetExerciseIndex: nextEi
          })
        } else {
          // 🎉 ¡Último set del último ejercicio completado! Todo el entrenamiento ha concluido.
          // No se inicia cronómetro de descanso porque ya se finalizó.
          setIsRestActive(false)
          setRestSecondsLeft(0)
        }
      } else {
        // Serie completada dentro del mismo ejercicio (descanso normal)
        const targetRest = parseInt(ex?.rest_seconds) || 60
        setTotalRestSeconds(targetRest)
        setRestSecondsLeft(targetRest)
        setIsRestActive(true)
        setRestInfo({
          exerciseName: getExerciseName(ex?.exercise_id) || 'Ejercicio',
          setNumber: si + 1,
          totalSets: Math.max(parseInt(ex?.sets) || 0, cur.length),
          isBetweenExercises: false
        })
      }
    } else {
      vibrateTap()
    }
  }
  const removeSet = (ei, si) => {
    setExerciseSets(p => {
      const cur = p[ei] || []
      const next = { ...p, [ei]: cur.filter((_, i) => i !== si) }
      persistProgress(next)
      return next
    })
  }

  const getProgressiveOverloadSuggestion = (ex, lastPerf) => {
    if (!lastPerf || ((lastPerf.lastWeight === undefined || lastPerf.lastWeight === null || lastPerf.lastWeight === '') && !lastPerf.lastReps)) {
      return {
        type: 'initial',
        title: 'Primera sesión',
        text: 'Empieza con una carga moderada para calibrar tu esfuerzo (RPE 7–8).',
        targetWeight: null,
        targetReps: parseInt(ex.reps) || 10,
        actionLabel: null,
      }
    }
    const targetReps = parseInt(ex.reps) || 10
    const lastWeight = parseFloat(lastPerf.lastWeight) || 0
    const lastReps = parseInt(lastPerf.lastReps) || 0
    const lastRpe = parseFloat(lastPerf.lastRpe || lastPerf.rpe) || 8

    if (lastReps >= targetReps) {
      const step = lastWeight < 20 ? (lastWeight < 10 ? 1 : 1.25) : 2.5
      const nextWeight = Math.round((lastWeight + step) * 10) / 10
      if (lastRpe <= 8 && lastWeight > 0) {
        return {
          type: 'increase_weight',
          title: 'Sobrecarga sugerida',
          text: `Meta hoy: ${nextWeight} kg × ${targetReps} reps (+${step} kg vs última sesión).`,
          targetWeight: nextWeight,
          targetReps: targetReps,
          actionLabel: `Aplicar ${nextWeight}kg`,
        }
      } else {
        return {
          type: 'increase_reps',
          title: 'Sobrecarga en reps',
          text: `Mantén ${lastWeight} kg y busca ${lastReps + 1} reps con técnica limpia.`,
          targetWeight: lastWeight > 0 ? lastWeight : null,
          targetReps: lastReps + 1,
          actionLabel: `Meta: ${lastReps + 1} reps`,
        }
      }
    } else {
      return {
        type: 'consolidate',
        title: 'Consolidar carga',
        text: `Última vez: ${lastWeight} kg × ${lastReps}. Hoy busca alcanzar ${targetReps} reps.`,
        targetWeight: lastWeight > 0 ? lastWeight : null,
        targetReps: targetReps,
        actionLabel: lastWeight > 0 ? `Usar ${lastWeight}kg × ${targetReps}` : null,
      }
    }
  }

  const applySmartOverload = (ei, prog) => {
    if (!prog) return
    setExerciseSets(p => {
      const cur = p[ei] || []
      const updated = cur.map(s => {
        if (s.completed) return s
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
    const targetDay = getDayOfWeek(targetDate)
    const isEditing = activeWorkout?.id != null
    const exercisesToSave = activeExercises.length > 0 ? activeExercises : (selectedRoutine?.schedule?.[targetDay] || [])

    let totalCompletedSets = 0
    let totalSetsCount = 0
    let totalVolKg = 0
    let completedExCount = 0
    const breakdown = []

    exercisesToSave.forEach((ex, i) => {
      const sets = exerciseSets[i] || []
      const cardio = isCardioEx(ex.exercise_id)
      const completedList = isEditing ? sets : sets.filter(s => s.completed)
      totalSetsCount += sets.length
      totalCompletedSets += completedList.length

      const allDone = cardio ? (sets[0]?.completed || isEditing) : (sets.length > 0 && sets.every(s => s.completed))
      if (allDone) completedExCount++

      let maxWeight = 0
      let maxReps = 0
      let exVol = 0

      completedList.forEach(s => {
        const w = parseFloat(s.weight) || 0
        const r = parseInt(s.reps) || 0
        if (w > maxWeight) {
          maxWeight = w
          maxReps = r
        }
        exVol += (w * r)
        totalVolKg += (w * r)
      })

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

    const duration = workoutStartTime ? Math.max(1, Math.round((new Date() - workoutStartTime) / 60000)) : (activeWorkout?.duration_minutes || 0)
    const currentWeekCount = (workouts || []).length + (isEditing ? 0 : 1)

    vibrateSuccess?.()

    setWorkoutSummaryModal({
      isOpen: true,
      data: {
        routineName: selectedRoutine?.name || 'Entrenamiento',
        durationMinutes: duration,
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

  const saveWorkout = async () => {
    const targetDate = workoutTargetDate || new Date()
    const targetDay = getDayOfWeek(targetDate)
    const isEditing = activeWorkout?.id != null
    const exercisesToSave = activeExercises.length > 0 ? activeExercises : (selectedRoutine.schedule[targetDay] || [])

    const wkExercises = exercisesToSave.map((ex, i) => {
      const sets = exerciseSets[i] || []
      let toInclude
      const mode = ex.execution_mode || (isCardioEx(ex.exercise_id) ? 'distance_time' : 'sets_reps')
      if (mode === 'time_based') {
        const filtered = isEditing ? sets : sets.filter(s => s.completed)
        toInclude = filtered.map(s => ({
          duration_seconds: parseInt(s.work_seconds || ex.work_seconds || 40),
          rest_seconds: parseInt(s.rest_seconds || ex.rest_seconds || 20),
          reps: null,
          weight: null,
          rpe: s.rpe ? parseInt(s.rpe) : null
        }))
      } else if (mode === 'distance_time' || isCardioEx(ex.exercise_id)) {
        const entry = sets[0]
        toInclude = entry?.completed || isEditing
          ? [{
              duration_seconds: (parseInt(entry?.duration_minutes || ex.duration_minutes || 30)) * 60,
              distance_meters: parseFloat(entry?.distance_meters || ex.distance_meters || 0),
              reps: parseInt(entry?.duration_minutes || ex.duration_minutes || 30),
              weight: null,
              rpe: null
            }]
          : []
      } else {
        const filtered = isEditing ? sets.filter(s => s.weight !== '' || s.reps !== '') : sets.filter(s => s.completed)
        toInclude = filtered.map(s => ({
          reps: s.reps ? parseInt(s.reps) : null,
          weight: s.weight ? parseFloat(s.weight) : null,
          rpe: s.rpe ? parseInt(s.rpe) : null
        }))
      }
      return { exercise_id: parseInt(ex.exercise_id), order: i, sets: toInclude }
    }).filter(ex => ex.sets.length > 0)

    if (!wkExercises.length) { setError('Completa al menos un set para guardar'); return }
    setSaving(true)
    try {
      const duration = workoutStartTime ? Math.round((new Date() - workoutStartTime) / 60000) : (activeWorkout?.duration_minutes || 0)
      if (isEditing) await workoutService.update(activeWorkout.id, { routine_id: selectedRoutine.id, duration_minutes: duration, exercises: wkExercises })
      else await workoutService.create({
        routine_id: selectedRoutine.id,
        duration_minutes: duration,
        exercises: wkExercises,
        ...(workoutTargetDate && { date: toLocalISOString(workoutTargetDate) })
      })
      const dateKey = (workoutTargetDate || new Date()).toDateString()
      setSavedProgressMap(prev => {
        const next = { ...prev }
        delete next[dateKey]
        localStorage.setItem('workoutInProgress', JSON.stringify(next))
        return next
      })
      await loadData()
      setWorkoutSummaryModal({ isOpen: false, data: null })
      setView('list'); setActiveWorkout(null); setActiveExercises([]); setExerciseSets({}); setWorkoutStartTime(null)
      const newCount = (workouts.length || 0) + (isEditing ? 0 : 1)
      const msg = getCompletionMsg(newCount)
      setSuccessMessage(msg)
      setTimeout(() => setSuccessMessage(''), 5000)
    } catch (err) {
      if (err.queued) {
        const dateKey = (workoutTargetDate || new Date()).toDateString()
        setSavedProgressMap(prev => {
          const next = { ...prev }
          delete next[dateKey]
          localStorage.setItem('workoutInProgress', JSON.stringify(next))
          return next
        })
        setWorkoutSummaryModal({ isOpen: false, data: null })
        setView('list'); setActiveWorkout(null); setActiveExercises([]); setExerciseSets({}); setWorkoutStartTime(null)
      } else {
        setError(err.response?.data?.detail || 'Error al guardar')
      }
    }
    finally { setSaving(false) }
  }

  const loadWorkoutDetail = async (workout) => {
    setSelectedWorkout(workout); setLoadingDetail(true)
    try {
      const detail = await workoutService.getById(workout.id)
      setWorkoutDetail(detail)
      const assoc = routines.find(r => r.id === detail.routine_id)
      if (assoc) setSelectedRoutine(assoc)
      setView('detail')
    } catch { setError('Error al cargar detalle') }
    finally { setLoadingDetail(false) }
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
    if (!activeRoutineId) return []
    const routine = routines.find(r => r.id === parseInt(activeRoutineId))
    if (!routine) return []
    const weekStart = new Date()
    const day = weekStart.getDay()
    weekStart.setDate(weekStart.getDate() - (day === 0 ? 6 : day - 1) + weekOffset * 7)
    weekStart.setHours(0, 0, 0, 0)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const missed = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart)
      d.setDate(d.getDate() + i)
      if (d >= today) continue
      const dayName = getDayOfWeek(d)
      const dayEx = routine.schedule?.[dayName] || []
      if (!dayEx.length) continue
      const hasWorkout = workouts.some(w => new Date(w.date).toDateString() === d.toDateString())
      if (!hasWorkout) missed.push({ date: d, dayName, count: dayEx.length, routine })
    }
    return missed
  }

  // ── MENSAJES PERSONALIZADOS ───────────────────────────────────────────────────
  const getMuscleGroups = (exList) => {
    if (!exList?.length) return []
    const seen = new Set()
    exList.forEach(ex => {
      const mg = getExerciseMuscleGroup(ex.exercise_id)
      if (mg) seen.add(mg)
    })
    return [...seen]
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

        {/* Banner de éxito tras guardar */}
        {successMessage && (
          <div className="alert" style={{borderColor:'var(--green,#4caf50)',background:'rgba(76,175,80,0.08)',margin:0}}>
            <div className="alert-title" style={{color:'var(--green,#4caf50)'}}>
              <CheckCircle2 size={14} style={{display:'inline',marginRight:6}} />
              ¡Listo!
            </div>
            <p className="alert-text">{successMessage}</p>
          </div>
        )}

        {/* Banner de pausa solo si es el entrenamiento de HOY */}
        {todayProgress && (() => {
          const pausedRoutine = routines.find(r => String(r.id) === String(todayProgress.routineId))
          if (!pausedRoutine) return null
          const pausedDay = getDayOfWeek(new Date())
          const pausedExList = pausedRoutine.schedule?.[pausedDay] || []
          const pausedMuscles = getMuscleGroups(pausedExList)
          const setsMap = todayProgress.exerciseSets || {}
          const completedSets = Object.values(setsMap).reduce((acc, sets) => acc + sets.filter(s => s.completed).length, 0)
          const totalSets = Object.values(setsMap).reduce((acc, sets) => acc + sets.length, 0)
          const elapsed = todayProgress.startTime
            ? Math.floor((Date.now() - new Date(todayProgress.startTime)) / 60000)
            : null
          return (
            <div className="alert" style={{borderColor:'var(--gold)',padding:'16px',position:'relative',margin:0}}>
              {/* X para descartar — esquina superior derecha */}
              <button
                onClick={() => discardProgress(todayProgress)}
                className="icon-btn"
                style={{position:'absolute',top:10,right:10,color:'var(--gray-500)',width:24,height:24}}
                title="Descartar progreso"
              >
                <X size={15} />
              </button>

              <div style={{display:'flex',alignItems:'center',gap:14,paddingRight:28}}>
                {/* Botón continuar — icono Play */}
                <button
                  onClick={() => restoreProgress(todayProgress)}
                  className="play-btn"
                  style={{flexShrink:0,width:48,height:48}}
                  title="Continuar entrenamiento"
                >
                  <Play size={22} />
                </button>

                <div style={{flex:1,minWidth:0}}>
                  <div className="alert-title" style={{color:'var(--gold)',marginBottom:4,fontSize:14}}>
                    Entrenamiento en progreso
                  </div>
                  <div className="routine-name" style={{fontSize:16,marginBottom:6}}>
                    {pausedRoutine.name}
                  </div>
                  <div className="routine-meta" style={{display:'flex',flexWrap:'wrap',gap:'2px 12px',marginBottom:pausedMuscles.length > 0 ? 6 : 0}}>
                    <span>{getDayLabel(pausedDay)}</span>
                    <span>{pausedExList.length} ejerc.</span>
                    <span>
                      <strong style={{color:'var(--gold)'}}>{completedSets}</strong>/{totalSets} series
                    </span>
                    {elapsed !== null && (
                      <span><Clock size={10} style={{display:'inline',marginRight:2}} />{elapsed}min</span>
                    )}
                  </div>
                  {pausedMuscles.length > 0 && (
                    <div style={{display:'flex',flexWrap:'wrap',gap:4}}>
                      {pausedMuscles.map(mg => (
                        <span key={mg} style={{fontSize:10,padding:'2px 7px',borderRadius:4,background:'rgba(212,175,55,0.12)',color:'var(--gold)',border:'1px solid rgba(212,175,55,0.3)',fontWeight:600}}>
                          {mg}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })()}

        {/* Stats */}
        <div className="grid-4">
          {[
            { icon: <Dumbbell size={12} />, label: 'Entrenos', value: stats.totalWorkouts, unit: 'esta semana' },
            { icon: <Flame size={12} />, label: 'Series', value: stats.totalSets, unit: 'completadas' },
            { icon: <Clock size={12} />, label: 'Tiempo', value: formatDuration(stats.totalDuration), unit: 'total' },
          ].map((s, i) => (
            <div key={i} className="stat-card">
              <div className="stat-label">{s.icon}{s.label}</div>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.unit}</div>
            </div>
          ))}
        </div>

        {/* Iniciar */}
        <div className="card">
          <div className="card-header" style={{marginBottom:'16px'}}>
            <div className="card-title" style={{marginBottom:0}}><Play size={16} />INICIAR ENTRENAMIENTO</div>
            <button className="btn btn-secondary btn-sm" onClick={() => navigateTo('routines')} style={{padding:'6px 12px',fontSize:'12px'}}>
              <ChevronLeft size={13} style={{transform:'rotate(180deg)'}} />
              Gestionar
            </button>
          </div>
          {routines.length === 0 ? (
            <div className="empty"><p>Sin rutinas creadas</p><button className="btn" onClick={() => navigateTo('routines')}>CREAR RUTINA</button></div>
          ) : !activeRoutineId ? (
            <div className="empty">
              <p>Sin rutina activa</p>
              <p className="empty-sub">Ve a Rutinas y activa una para esta semana</p>
              <button className="btn" style={{marginTop:16}} onClick={() => navigateTo('routines')}>SELECCIONAR RUTINA</button>
            </div>
          ) : (() => {
            const routine = routines.find(r => r.id === parseInt(activeRoutineId))
            if (!routine) return <div className="empty"><p>Rutina activa no encontrada</p></div>
            const today = getDayOfWeek(new Date())
            const todayExList = routine.schedule?.[today] || []
            const cnt = todayExList.length
            const todayWorkout = getTodayWorkout()
            const done = !!todayWorkout
            const isRestDay = cnt === 0
            const muscleGroups = getMuscleGroups(todayExList)
            const motivation = getDayMotivation(workouts.length, isRestDay)

            // When done, show the routine that was actually completed (may differ from active)
            const completedRoutine = done ? routines.find(r => r.id === todayWorkout.routine_id) : null
            const displayName = done ? (completedRoutine?.name || todayWorkout.routine?.name || 'Entrenamiento') : routine.name
            const displayDesc = done ? (completedRoutine?.description || '') : routine.description

            return (
              <div
                className={`routine-card${done ? ' completed' : ''}`}
                onClick={() => done ? loadWorkoutDetail(todayWorkout) : handleStartWorkoutClick(routine)}
              >
                <div className="routine-top">
                  <div>
                    <div style={{marginBottom:8,display:'flex',gap:6,flexWrap:'wrap'}}>
                      {done
                        ? <span className="badge done">✓ COMPLETADO HOY</span>
                        : <>
                            <span className="badge active">ACTIVA</span>
                            {isRestDay && <span className="badge rest">DESCANSO</span>}
                          </>
                      }
                    </div>
                    <div className="routine-name">{displayName}</div>
                    {displayDesc && <div className="routine-desc">{displayDesc}</div>}
                    <div className="routine-meta" style={{marginTop:12}}>
                      {done
                        ? <><strong>{todayWorkout.exercise_count || 0}</strong> ejercicios completados · {formatDuration(todayWorkout.duration_minutes)}</>
                        : cnt > 0 ? <><strong>{cnt}</strong> ejercicios programados para hoy</> : 'Sin ejercicios — día de descanso'
                      }
                    </div>
                    {/* Grupos musculares del día */}
                    {!done && muscleGroups.length > 0 && (
                      <div style={{display:'flex',flexWrap:'wrap',gap:4,marginTop:8}}>
                        {muscleGroups.map(mg => (
                          <span key={mg} style={{fontSize:10,padding:'2px 7px',borderRadius:4,background:'var(--gray-800)',color:'var(--gray-300)',border:'1px solid var(--gray-700)',fontWeight:600,letterSpacing:'0.5px'}}>
                            {mg}
                          </span>
                        ))}
                      </div>
                    )}
                    {/* Mensaje motivacional */}
                    {!done && (
                      <div style={{
                        marginTop:12,
                        padding:'8px 12px',
                        borderRadius:6,
                        background:'var(--gray-800)',
                        borderLeft:'3px solid var(--gold)',
                        fontSize:12,
                        color:'var(--gray-200)',
                        lineHeight:1.5,
                        fontWeight:500
                      }}>
                        {motivation}
                      </div>
                    )}
                  </div>
                  <button
                    className={`play-btn${done ? ' done' : ''}`}
                    onClick={e => { e.stopPropagation(); done ? loadWorkoutDetail(todayWorkout) : handleStartWorkoutClick(routine) }}
                  >
                    {done ? <CheckCircle2 size={20} /> : <Play size={20} />}
                  </button>
                </div>
              </div>
            )
          })()}
        </div>

        {/* Historial */}
        <div className="card">
          <div className="card-header" style={{marginBottom:'16px'}}>
            <div className="card-title" style={{marginBottom:0}}><Calendar size={16} />HISTORIAL SEMANAL</div>
            <div className="week-nav">
              <button onClick={() => setWeekOffset(p => p - 1)}><ChevronLeft size={14} /></button>
              <span>{weekOffset === 0 ? 'ESTA SEMANA' : `${Math.abs(weekOffset)}w ${weekOffset < 0 ? 'ATRÁS' : 'ADELANTE'}`}</span>
              <button onClick={() => setWeekOffset(p => p + 1)}><ChevronRight size={14} /></button>
            </div>
          </div>
          {(() => {
            const missedDays = getMissedDays()
            return (
              <>
                {!workouts.length && !missedDays.length ? (
                  <div className="empty"><p>Sin entrenamientos esta semana</p></div>
                ) : (
                  <div style={{margin:'0 -16px'}}>
                    {workouts.map(w => (
                      <div key={w.id} className="workout-row" onClick={() => loadWorkoutDetail(w)}>
                        <div className="workout-icon"><Trophy /></div>
                        <div className="workout-info">
                          <div className="exercise-row-name">{w.routine?.name || 'Entrenamiento'}</div>
                          <div className="workout-meta">{formatDate(w.date)} · {formatDuration(w.duration_minutes)}</div>
                        </div>
                        <div className="exercise-row-stats">
                          <div className="workout-sets">{w.total_sets || 0}</div>
                          <div className="workout-excount">{w.exercise_count || 0} ejerc.</div>
                        </div>
                        <button className="exercise-row-delete" onClick={e => { e.stopPropagation(); deleteWorkout(w.id) }}><Trash2 size={14} /></button>
                      </div>
                    ))}
                    {missedDays.length > 0 && (
                      <>
                        {workouts.length > 0 && (
                          <div style={{padding:'10px 16px 4px',fontSize:'10px',color:'var(--gray-500)',letterSpacing:'1.5px',fontWeight:700}}>
                            DÍAS SIN REGISTRAR
                          </div>
                        )}
                        {missedDays.map((missed, i) => {
                          const missedDateKey = missed.date.toDateString()
                          const missedProgress = savedProgressMap[missedDateKey]
                          const hasSavedForDay = !!missedProgress
                          const missedMuscles = getMuscleGroups(missed.routine.schedule?.[missed.dayName] || [])
                          return (
                            <div key={i} className="workout-row" style={{opacity: hasSavedForDay ? 1 : 0.75, alignItems:'flex-start', paddingTop:10, paddingBottom:10}}>
                              <div className="workout-icon" style={{color: hasSavedForDay ? 'var(--gold)' : 'var(--gray-600)', marginTop:2}}>
                                {hasSavedForDay ? <Play /> : <Calendar />}
                              </div>
                              <div className="workout-info">
                                <div className="exercise-row-name" style={{color: hasSavedForDay ? 'var(--gray-200)' : 'var(--gray-400)'}}>
                                  {getDayLabel(missed.dayName)}
                                  {hasSavedForDay && <span style={{fontSize:10,color:'var(--gold)',marginLeft:6,fontWeight:700}}>EN PROCESO</span>}
                                </div>
                                <div className="workout-meta">{formatDate(missed.date.toISOString())} · {missed.count} ejerc. programados</div>
                                {missedMuscles.length > 0 && (
                                  <div style={{display:'flex',flexWrap:'wrap',gap:3,marginTop:4}}>
                                    {missedMuscles.map(mg => (
                                      <span key={mg} style={{fontSize:9,padding:'1px 5px',borderRadius:3,background:'var(--gray-800)',color:'var(--gray-500)',border:'1px solid var(--gray-700)',fontWeight:600}}>
                                        {mg}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div style={{display:'flex',flexDirection:'column',gap:4,flexShrink:0,marginRight:8}}>
                                <button
                                  className="btn"
                                  style={{padding:'4px 12px',fontSize:11}}
                                  onClick={() => hasSavedForDay ? restoreProgress(missedProgress) : startWorkout(missed.routine, missed.date)}
                                >
                                  {hasSavedForDay ? 'Continuar' : 'Registrar'}
                                </button>
                                {hasSavedForDay && (
                                  <button
                                    className="btn btn-secondary"
                                    style={{padding:'4px 10px',fontSize:11}}
                                    onClick={() => discardProgress(missedProgress)}
                                  >
                                    Descartar
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </>
                    )}
                  </div>
                )}
              </>
            )
          })()}
        </div>

      </div>
    )
  }

  // ── RENDER DETAIL ─────────────────────────────────────────────────────────
  const renderDetailView = () => {
    if (loadingDetail) return <div className="loading"><RotateCcw size={28} /></div>
    if (!workoutDetail) return null
    const isToday = new Date(workoutDetail.date).toDateString() === new Date().toDateString()
    const totalSets = workoutDetail.exercises?.reduce((a,ex) => a + (ex.sets?.length||0), 0)

    return (
      <div>
        <button className="back-btn" onClick={() => setView('list')}><ArrowLeft size={12} /> HISTORIAL</button>
        <div className="detail-header">
          <div>
            <div className="detail-title">{workoutDetail.routine?.name || 'ENTRENAMIENTO'}</div>
            <div className="detail-date">
              <Clock size={11} />
              {formatDate(workoutDetail.date)} · {formatDuration(workoutDetail.duration_minutes)}
              {isToday && <span className="badge done" style={{marginLeft:8}}>HOY</span>}
            </div>
          </div>
          <div className="detail-right">
            <div className="detail-count">{totalSets}</div>
            <div className="detail-count-label">SERIES</div>
            {isToday && (
              <div className="detail-actions">
                <button className="btn btn-secondary" style={{padding:'6px 14px',fontSize:12,letterSpacing:'1.5px'}} onClick={startEditFromDetail}>
                  <Edit2 size={12} /> EDITAR
                </button>
                <button className="action-icon delete" onClick={() => deleteWorkout(workoutDetail.id)}>
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          {workoutDetail.exercises?.map((ex, i) => {
            const histCardio = (ex.exercise?.muscle_group || getExerciseMuscleGroup(ex.exercise_id)) === 'Cardio'
            return (
              <div key={i} className="exercise-block">
                <div className="exercise-head">
                  <div>
                    <div
                      className="exercise-name"
                      style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      onClick={() => setViewingExercise(ex.exercise || getExerciseObj(ex.exercise_id))}
                    >
                      {ex.exercise?.name || getExerciseName(ex.exercise_id)}
                      <Info size={13} style={{ color: 'var(--gold)', opacity: 0.8 }} />
                    </div>
                  </div>
                  <div className="sets-count">
                    {histCardio ? `${ex.sets?.[0]?.reps || 0} MIN` : `${ex.sets?.length || 0} SERIES`}
                  </div>
                </div>
                {histCardio ? (
                  <div style={{padding:'10px 0',fontSize:'14px',color:'var(--gray-300)'}}>
                    <Clock size={14} style={{display:'inline',marginRight:6,color:'var(--gold)'}} />
                    Duración completada: <strong style={{color:'var(--white)'}}>{ex.sets?.[0]?.reps || 0} min</strong>
                  </div>
                ) : (
                  <table className="set-table">
                    <thead>
                      <tr>
                        <th>SET</th><th>PESO</th><th>REPS</th><th>RPE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ex.sets?.map((set, si) => (
                        <tr key={si}>
                          <td style={{color:'var(--gray-600)',fontSize:11,fontWeight:600}}>{si+1}</td>
                          <td><span className="val">{set.weight}</span><span className="unit">kg</span></td>
                          <td><span className="val">{set.reps}</span><span className="unit">reps</span></td>
                          <td>
                            {set.rpe
                              ? <span className={`rpe-badge ${set.rpe>=8?'rpe-high':set.rpe>=6?'rpe-mid':'rpe-low'}`}>RPE {set.rpe}</span>
                              : <span style={{color:'var(--gray-700)'}}>—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )
          })}
        </div>

        <div className="summary">
          {[
            { val: workoutDetail.exercises?.length || 0, label: 'EJERCICIOS' },
            { val: totalSets, label: 'SERIES' },
            { val: `${workoutDetail.duration_minutes || 0}m`, label: 'DURACIÓN' },
          ].map((s,i) => (
            <div key={i} className="summary-item">
              <div className="summary-val">{s.val}</div>
              <div className="summary-label">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ── RENDER ACTIVE ─────────────────────────────────────────────────────────
  const renderActiveView = () => {
    if (!selectedRoutine) return null
    const activeDate = workoutTargetDate || new Date()
    const activeDayOfWeek = getDayOfWeek(activeDate)
    const todayEx = activeExercises.length > 0 ? activeExercises : (selectedRoutine.schedule?.[activeDayOfWeek] || [])
    const elapsed = workoutStartTime ? Math.floor((new Date() - workoutStartTime) / 60000) : 0
    const isPastDay = activeDate.toDateString() !== new Date().toDateString()

    // Real-time HUD & Focus Target calculations
    let totalSetsCount = 0
    let completedSetsCount = 0
    let totalVolumeKg = 0
    let completedExercisesCount = 0
    let firstPendingEi = -1
    let firstPendingSi = -1

    todayEx.forEach((ex, ei) => {
      const sets = exerciseSets[ei] || []
      const mode = ex.execution_mode || (isCardioEx(ex.exercise_id) ? 'distance_time' : 'sets_reps')
      const done = sets.filter(s => s.completed).length
      totalSetsCount += sets.length
      completedSetsCount += done
      const isCardio = mode === 'distance_time'
      if (isCardio ? sets[0]?.completed : (done > 0 && done >= (parseInt(ex.sets) || sets.length) && sets.every(s => s.completed))) {
        completedExercisesCount++
      }
      sets.forEach(s => {
        if (s.completed && s.weight && s.reps) {
          totalVolumeKg += (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0)
        }
      })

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

    return (
      <div className="active-workout-view">
        <div className="active-header">
          <div>
            <div className="active-title">{selectedRoutine.name}</div>
            <div className="active-meta">
              <Clock size={12} />
              {elapsed}min · {getDayLabel(activeDayOfWeek)}
              {isPastDay && <span className="badge" style={{marginLeft:8,background:'var(--gray-700)',color:'var(--gray-300)',fontSize:'9px'}}>REGISTRO RETROACTIVO</span>}
              {isLocked && (
                <span className="badge" style={{marginLeft:8,background:'var(--gold-tint)',color:'var(--gold)',border:'1px solid var(--gold-dim)',fontSize:'10px',display:'inline-flex',alignItems:'center',gap:3}}>
                  <Lock size={10} /> PANTALLA SIEMPRE ENCENDIDA
                </span>
              )}
            </div>
          </div>
          <button className="icon-btn" onClick={pauseWorkout} title="Pausar entrenamiento">
            <X size={18} />
          </button>
        </div>

        {/* Live Progress & Stats HUD */}
        <div style={{
          background: 'var(--gray-900, #161922)',
          border: '1px solid var(--gray-800)',
          borderRadius: '12px',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--white)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Trophy size={14} style={{ color: 'var(--gold)' }} />
              <span>{workoutPct}% COMPLETADO</span>
              <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--gray-400)' }}>
                ({completedSetsCount}/{totalSetsCount} series)
              </span>
            </div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--gold)' }}>
              {remainingExercises === 0 ? '🎉 ¡Completado!' : `${remainingExercises} ej. restante${remainingExercises > 1 ? 's' : ''}`}
            </div>
          </div>

          {/* Progress Bar */}
          <div style={{ height: '6px', background: 'var(--gray-800)', borderRadius: '3px', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${workoutPct}%`,
              background: workoutPct === 100 ? '#4caf50' : 'linear-gradient(90deg, #c8a96e, #e2c88f)',
              borderRadius: '3px',
              transition: 'width 0.4s ease'
            }} />
          </div>

          {/* Live Metrics Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', paddingTop: '2px' }}>
            <div style={{
              background: 'var(--gray-800)',
              borderRadius: '8px',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Flame size={15} style={{ color: '#ff7043', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '9px', color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase' }}>Volumen Total</div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--white)' }}>
                  {totalVolumeKg > 0 ? `${totalVolumeKg.toLocaleString()} kg` : '0 kg'}
                </div>
              </div>
            </div>

            <div style={{
              background: 'var(--gray-800)',
              borderRadius: '8px',
              padding: '6px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Calendar size={15} style={{ color: 'var(--gold)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '9px', color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase' }}>Racha Semanal</div>
                <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--white)' }}>
                  Día {currentWeekWorkoutsCount} de la semana 🔥
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Helper Action Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 8px' }}>
          <button
            type="button"
            onClick={() => setShowManualTimer(true)}
            style={{
              background: manualTimerRunning ? 'rgba(200, 169, 110, 0.15)' : 'var(--gray-800)',
              border: manualTimerRunning ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
              color: manualTimerRunning ? 'var(--gold)' : 'var(--gray-300)',
              borderRadius: '8px',
              padding: '6px 12px',
              fontSize: '12px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer'
            }}
          >
            <Timer size={13} style={{ color: manualTimerRunning ? 'var(--gold)' : 'var(--gray-400)' }} />
            <span>
              {manualTimerRunning
                ? `Cronómetro: ${String(Math.floor(manualTimerElapsed / 60)).padStart(2, '0')}:${String(manualTimerElapsed % 60).padStart(2, '0')}`
                : 'Cronómetro manual'
              }
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowRpeGuide(true)}
            style={{ background: 'none', border: 'none', color: 'var(--gray-400)', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 0' }}
          >
            <HelpCircle size={13} />
            ¿Qué es RPE?
          </button>
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:12}}>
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

            return todayEx.map((ex, ei) => {
            const sets = exerciseSets[ei] || []
            const mode = ex.execution_mode || (isCardioEx(ex.exercise_id) ? 'distance_time' : 'sets_reps')
            const done = sets.filter(s => s.completed).length
            const targetSetsCount = parseInt(ex.sets) || (sets.length > 0 ? sets.length : 1)
            const allDone = mode === 'distance_time' ? (sets[0]?.completed) : (done >= targetSetsCount && done > 0 && sets.every(s => s.completed))
            const cardioEntry = sets[0] || { duration_minutes: ex.duration_minutes || 30, distance_meters: ex.distance_meters || 0, completed: false }
            const lastPerf = getLastPerformanceForExercise(ex.exercise_id)
            const prog = mode !== 'distance_time' && mode !== 'time_based' ? getProgressiveOverloadSuggestion(ex, lastPerf) : null

            let headerSpec = `${ex.sets || 3} series × ${ex.reps || 10} reps · ${ex.rest_seconds || 60}s descanso`
            if (mode === 'time_based') {
              headerSpec = `${ex.sets || 3} rondas · ${ex.work_seconds || 40}s trabajo / ${ex.rest_seconds || 20}s descanso`
            } else if (mode === 'distance_time') {
              headerSpec = `${ex.duration_minutes || 30} min · ${ex.distance_meters || 0} m objetivo`
            }

            return (
              <div key={ei} className={`exercise-block${allDone ? ' exercise-completed' : ''}`}>
                <div className="exercise-head" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{display:'flex',alignItems:'center',gap:'8px',flexWrap:'wrap'}}>
                      <span
                        className="exercise-name"
                        style={{marginBottom:0, cursor:'pointer'}}
                        onClick={() => setViewingExercise(getExerciseObj(ex.exercise_id))}
                      >
                        {getExerciseName(ex.exercise_id)}
                      </span>
                      {allDone && (
                        <span className="exercise-completion-badge">
                          <CheckCircle2 size={12} />
                          COMPLETADO
                        </span>
                      )}
                      {ex.is_substituted && (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: 'rgba(200, 169, 110, 0.15)',
                          color: 'var(--gold)',
                          border: '1px solid rgba(200, 169, 110, 0.3)',
                          padding: '2px 7px',
                          borderRadius: '6px'
                        }}>
                          <ArrowLeftRight size={10} />
                          Sustituto
                        </span>
                      )}
                    </div>

                    {ex.is_substituted && (
                      <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span>Original: <strong style={{ color: 'var(--gray-300)' }}>{getExerciseName(ex.original_exercise_id)}</strong></span>
                        <button
                          type="button"
                          onClick={() => handleRevertExercise(ei)}
                          style={{
                            background: 'none', border: 'none', color: 'var(--gold)',
                            fontSize: '11px', textDecoration: 'underline', cursor: 'pointer', padding: 0
                          }}
                        >
                          Restaurar
                        </button>
                      </div>
                    )}

                    {lastPerf && mode !== 'distance_time' && mode !== 'time_based' && (
                      <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11px',
                        color: 'var(--gray-400)',
                        marginTop: '4px',
                        background: 'rgba(255,255,255,0.04)',
                        padding: '2px 7px',
                        borderRadius: '4px'
                      }}>
                        <Clock size={11} style={{ color: 'var(--gold)' }} />
                        <span>Último: <strong style={{ color: 'var(--white)' }}>{lastPerf.lastWeight} kg</strong> × {lastPerf.lastReps} reps</span>
                      </div>
                    )}

                    <div className="exercise-rowspec" style={{ marginTop: '3px' }}>
                      {headerSpec}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => openSwapModal(ei)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          fontWeight: 600,
                          color: 'var(--gold)',
                          background: 'var(--gold-tint)',
                          border: '1px solid var(--gold-border)',
                          padding: '3px 7px',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                        title="Sustituir por máquina, polea u otro ejercicio"
                      >
                        <ArrowLeftRight size={11} />
                        Cambiar
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewingExercise(getExerciseObj(ex.exercise_id))}
                        style={{
                          display:'inline-flex',
                          alignItems:'center',
                          gap:'4px',
                          fontSize:'11px',
                          color:'var(--gold)',
                          background:'var(--gold-tint)',
                          border:'1px solid var(--gold-border)',
                          borderRadius:'10px',
                          padding:'2px 8px',
                          cursor:'pointer',
                          flexShrink:0
                        }}
                      >
                        <Video size={11} />
                        Técnica
                      </button>
                    </div>
                    <div className={`sets-count${allDone ? ' done' : ''}`}>
                      {mode === 'distance_time' ? (cardioEntry.completed ? '✓' : '—') : `${done}/${sets.length} ${allDone ? '✓' : ''}`}
                    </div>
                  </div>
                </div>

                {prog && (
                  <div style={{
                    marginTop: '8px',
                    marginBottom: '10px',
                    padding: '9px 12px',
                    background: 'var(--gold-tint)',
                    border: '1px solid var(--gold-border)',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                      <Sparkles size={14} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                        <strong style={{ color: 'var(--gold)', marginRight: '4px' }}>{prog.title}:</strong>
                        <span style={{ color: 'var(--gray-300)' }}>{prog.text}</span>
                      </div>
                    </div>
                    {prog.actionLabel && !allDone && (
                      <button
                        type="button"
                        onClick={() => applySmartOverload(ei, prog)}
                        style={{
                          flexShrink: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '5px 10px',
                          borderRadius: '999px',
                          background: 'var(--gold)',
                          color: 'var(--btn-text)',
                          border: 'none',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                        title="Aplicar sugerencia de sobrecarga a las series pendientes"
                      >
                        <Zap size={11} fill="currentColor" />
                        {prog.actionLabel}
                      </button>
                    )}
                  </div>
                )}

                {mode === 'distance_time' ? (
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 44px',gap:'12px',alignItems:'flex-end',padding:'8px 0 4px'}}>
                    <div>
                      <label className="label" style={{fontSize:'11px'}}>Duración (min)</label>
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
                    <div>
                      <label className="label" style={{fontSize:'11px'}}>Distancia (m)</label>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        disabled={cardioEntry.completed}
                        placeholder={ex.distance_meters || 0}
                        value={cardioEntry.distance_meters || ''}
                        onChange={e => updateSet(ei, 0, 'distance_meters', e.target.value)}
                        style={{ cursor: cardioEntry.completed ? 'not-allowed' : 'text' }}
                      />
                    </div>
                    <button
                      className={`exercise-row-check-btn${cardioEntry.completed ? ' done' : ''}`}
                      style={{width:'44px',height:'44px',marginBottom:'1px',flexShrink:0}}
                      onClick={() => toggleSetComplete(ei, 0)}
                    >
                      {cardioEntry.completed ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                    </button>
                  </div>
                ) : (
                  <>
                    {sets.length > 0 && (
                      <div className="exercise-set-header">
                        <span className="col-num">SET</span>
                        <span className="col-inp">KG</span>
                        <span className="col-inp">REPS</span>
                        <span className="col-inp">RPE</span>
                        <span className="col-act"></span>
                      </div>
                    )}
                    {sets.map((set, si) => {
                      const prevWeight = sets[si - 1]?.weight || (si === 0 ? (prog?.targetWeight ?? lastPerf?.lastWeight ?? '') : '')
                      const ghostWeight = set.weight !== '' ? '' : prevWeight
                      const ghostReps = set.reps !== '' ? '' : (sets[si - 1]?.reps || prog?.targetReps || lastPerf?.lastReps || ex.reps || 10)
                      const isTargetSet = ei === firstPendingEi && si === firstPendingSi && !set.completed

                      return (
                      <Fragment key={si}>
                      <div
                        className={`exercise-row${set.completed ? ' done' : ''}${isTargetSet ? ' active-target-set' : ''}`}
                        style={{
                          borderRadius: isTargetSet ? '12px' : undefined,
                          padding: isTargetSet ? '10px 10px' : '8px 0',
                          margin: isTargetSet ? '6px 0' : undefined,
                          border: isTargetSet ? '2px solid var(--gold)' : undefined,
                          boxShadow: isTargetSet ? '0 6px 24px rgba(0, 0, 0, 0.55), 0 0 18px rgba(253, 210, 9, 0.35), inset 0 0 14px rgba(253, 210, 9, 0.08)' : undefined,
                          background: isTargetSet ? 'linear-gradient(135deg, rgba(253, 210, 9, 0.16) 0%, rgba(253, 210, 9, 0.05) 100%)' : undefined,
                          transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                        }}
                      >
                        <div className="exercise-row-num" style={{
                          color: isTargetSet ? 'var(--gold)' : undefined,
                          fontWeight: isTargetSet ? 800 : undefined,
                          fontSize: isTargetSet ? '15px' : undefined,
                          width: isTargetSet ? '22px' : undefined
                        }}>
                          {si+1}
                        </div>
                        {/* Stepper KG */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'stretch',
                          height: isTargetSet ? '42px' : '36px',
                          background: set.completed ? 'var(--gray-900, #14171d)' : (isTargetSet ? 'rgba(0, 0, 0, 0.35)' : 'var(--gray-800)'),
                          border: set.completed ? '1px solid rgba(255,255,255,0.08)' : (isTargetSet ? '1px solid rgba(253, 210, 9, 0.4)' : '1px solid var(--gray-700)'),
                          borderRadius: 'var(--radius-sm)',
                          overflow: 'hidden',
                          flex: 1,
                          minWidth: 0
                        }}>
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseFloat(set.weight || ghostWeight) || 0
                              const newVal = Math.max(0, Math.round((val - 2.5) * 10) / 10)
                              updateSet(ei, si, 'weight', newVal === 0 ? '' : String(newVal))
                            }}
                            style={{
                              flex: 1, height: '100%', minWidth: 0,
                              background: set.completed ? 'rgba(0,0,0,0.3)' : 'var(--gold-tint)',
                              border: 'none',
                              borderRight: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
                              cursor: set.completed ? 'not-allowed' : 'pointer',
                              color: set.completed ? 'var(--gray-600)' : 'var(--gold)',
                              fontSize: isTargetSet ? '18px' : '16px', fontWeight: 'bold',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              userSelect: 'none', padding: 0
                            }}
                            title={set.completed ? "Desmarca la serie para modificar" : "Restar 2.5 kg"}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            step="0.5"
                            placeholder={ghostWeight !== '' && ghostWeight !== undefined ? String(ghostWeight) : '—'}
                            disabled={set.completed}
                            value={set.weight}
                            onChange={e => updateSet(ei, si, 'weight', e.target.value)}
                            title={set.weight === '' && ghostWeight ? `Sugerido: ${ghostWeight} kg (Toca ✓ para confirmar)` : undefined}
                            style={{
                              textAlign: 'center', flex: 1.15, width: '100%', minWidth: 0,
                              background: 'transparent', border: 'none',
                              color: set.completed ? 'var(--gray-400)' : 'var(--white)',
                              fontSize: isTargetSet ? '14px' : '13px', fontWeight: 700, padding: 0, outline: 'none',
                              cursor: set.completed ? 'not-allowed' : 'text'
                            }}
                          />
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseFloat(set.weight || ghostWeight) || 0
                              const newVal = Math.round((val + 2.5) * 10) / 10
                              updateSet(ei, si, 'weight', String(newVal))
                            }}
                            style={{
                              flex: 1, height: '100%', minWidth: 0,
                              background: set.completed ? 'rgba(0,0,0,0.3)' : 'var(--gold-tint)',
                              border: 'none',
                              borderLeft: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
                              cursor: set.completed ? 'not-allowed' : 'pointer',
                              color: set.completed ? 'var(--gray-600)' : 'var(--gold)',
                              fontSize: isTargetSet ? '18px' : '16px', fontWeight: 'bold',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              userSelect: 'none', padding: 0
                            }}
                            title={set.completed ? "Desmarca la serie para modificar" : "Sumar 2.5 kg"}
                          >
                            +
                          </button>
                        </div>

                        {/* Stepper REPS */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'stretch',
                          height: isTargetSet ? '42px' : '36px',
                          background: set.completed ? 'var(--gray-900, #14171d)' : (isTargetSet ? 'rgba(0, 0, 0, 0.35)' : 'var(--gray-800)'),
                          border: set.completed ? '1px solid rgba(255,255,255,0.08)' : (isTargetSet ? '1px solid rgba(253, 210, 9, 0.4)' : '1px solid var(--gray-700)'),
                          borderRadius: 'var(--radius-sm)',
                          overflow: 'hidden',
                          flex: 1,
                          minWidth: 0
                        }}>
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseInt(set.reps || ghostReps) || 0
                              const newVal = Math.max(1, val - 1)
                              updateSet(ei, si, 'reps', String(newVal))
                            }}
                            style={{
                              flex: 1, height: '100%', minWidth: 0,
                              background: set.completed ? 'rgba(0,0,0,0.3)' : 'var(--gold-tint)',
                              border: 'none',
                              borderRight: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
                              cursor: set.completed ? 'not-allowed' : 'pointer',
                              color: set.completed ? 'var(--gray-600)' : 'var(--gold)',
                              fontSize: isTargetSet ? '18px' : '16px', fontWeight: 'bold',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              userSelect: 'none', padding: 0
                            }}
                            title={set.completed ? "Desmarca la serie para modificar" : "Restar 1 rep"}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            placeholder={ghostReps !== '' && ghostReps !== undefined ? String(ghostReps) : '—'}
                            disabled={set.completed}
                            value={set.reps}
                            onChange={e => updateSet(ei, si, 'reps', e.target.value)}
                            title={set.reps === '' && ghostReps ? `Sugerido: ${ghostReps} reps` : undefined}
                            style={{
                              textAlign: 'center', flex: 1.15, width: '100%', minWidth: 0,
                              background: 'transparent', border: 'none',
                              color: set.completed ? 'var(--gray-400)' : 'var(--white)',
                              fontSize: isTargetSet ? '14px' : '13px', fontWeight: 700, padding: 0, outline: 'none',
                              cursor: set.completed ? 'not-allowed' : 'text'
                            }}
                          />
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseInt(set.reps || ghostReps) || 0
                              const newVal = val + 1
                              updateSet(ei, si, 'reps', String(newVal))
                            }}
                            style={{
                              flex: 1, height: '100%', minWidth: 0,
                              background: set.completed ? 'rgba(0,0,0,0.3)' : 'var(--gold-tint)',
                              border: 'none',
                              borderLeft: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
                              cursor: set.completed ? 'not-allowed' : 'pointer',
                              color: set.completed ? 'var(--gray-600)' : 'var(--gold)',
                              fontSize: isTargetSet ? '18px' : '16px', fontWeight: 'bold',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              userSelect: 'none', padding: 0
                            }}
                            title={set.completed ? "Desmarca la serie para modificar" : "Sumar 1 rep"}
                          >
                            +
                          </button>
                        </div>
                        <input
                          className="input-small"
                          type="number"
                          placeholder="—"
                          min="1"
                          max="10"
                          disabled={set.completed}
                          value={set.rpe}
                          onChange={e => updateSet(ei,si,'rpe',e.target.value)}
                          style={{
                            cursor: set.completed ? 'not-allowed' : 'text',
                            height: isTargetSet ? '42px' : undefined,
                            fontSize: isTargetSet ? '13px' : undefined
                          }}
                        />
                        <button
                          className={`exercise-row-check-btn${set.completed ? ' done' : ''}`}
                          style={{
                            width: isTargetSet ? '38px' : '34px',
                            height: isTargetSet ? '38px' : '34px'
                          }}
                          onClick={() => toggleSetComplete(ei,si)}
                        >
                          {set.completed ? <CheckCircle2 size={isTargetSet ? 22 : 20} /> : <Circle size={isTargetSet ? 22 : 20} />}
                        </button>
                        {sets.length > 1 && !set.completed && (
                          <button className="exercise-row-remove-btn" onClick={() => removeSet(ei,si)} title="Eliminar serie">
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {/* One-Hand Quick Bar for the Active Target Set */}
                      {isTargetSet && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                          flexWrap: 'wrap',
                          padding: '4px 8px 8px',
                          marginTop: '-2px',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', marginRight: '2px' }}>Carga:</span>
                            {[+1.25, +2.5, +5].map(inc => (
                              <button
                                key={inc}
                                type="button"
                                onClick={() => {
                                  const base = parseFloat(set.weight || ghostWeight) || 0
                                  const nextW = Math.round((base + inc) * 100) / 100
                                  updateSet(ei, si, 'weight', String(nextW))
                                }}
                                style={{
                                  padding: '3px 7px',
                                  borderRadius: '999px',
                                  border: '1px solid var(--card-border)',
                                  background: 'var(--surface-subtle)',
                                  color: 'var(--white)',
                                  fontSize: '10.5px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  fontVariantNumeric: 'tabular-nums',
                                }}
                              >
                                +{inc}kg
                              </button>
                            ))}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', marginRight: '2px' }}>RPE:</span>
                            {['7', '8', '9', '10'].map(rpe => {
                              const activeRpe = String(set.rpe) === rpe
                              return (
                                <button
                                  key={rpe}
                                  type="button"
                                  onClick={() => updateSet(ei, si, 'rpe', activeRpe ? '' : rpe)}
                                  style={{
                                    padding: '3px 8px',
                                    borderRadius: '999px',
                                    border: activeRpe ? '1px solid var(--gold)' : '1px solid var(--card-border)',
                                    background: activeRpe ? 'var(--gold)' : 'var(--surface-subtle)',
                                    color: activeRpe ? 'var(--btn-text)' : 'var(--gray-300)',
                                    fontSize: '10.5px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                  title={`Marcar RPE ${rpe}`}
                                >
                                  {rpe}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      )}
                      </Fragment>
                    )})}

                    {/* Quick Actions Bar */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '6px', marginBottom: '8px' }}>
                      {sets.length > 1 && (sets[0]?.weight !== '' || sets[0]?.reps !== '') && (
                        <button
                          type="button"
                          onClick={() => copyFirstSetToAll(ei)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: 'var(--gold)',
                            background: 'var(--gold-tint)',
                            border: '1px solid rgba(200, 169, 110, 0.25)',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            cursor: 'pointer'
                          }}
                          title="Copiar el peso y reps del Set 1 a todas las series"
                        >
                          <Sparkles size={11} />
                          Replicar Serie 1
                        </button>
                      )}

                      {lastPerf && (
                        <button
                          type="button"
                          onClick={() => applyLastPerformanceToAll(ei, lastPerf, ex.reps)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            color: 'var(--gray-300)',
                            background: 'var(--gray-800)',
                            border: '1px solid var(--gray-700)',
                            borderRadius: '6px',
                            padding: '4px 8px',
                            cursor: 'pointer'
                          }}
                          title={`Cargar cargas de la última sesión (${lastPerf.lastWeight} kg)`}
                        >
                          <Clock size={11} />
                          Usar última sesión ({lastPerf.lastWeight} kg)
                        </button>
                      )}
                    </div>

                    {allDone && (
                      <div className="exercise-completion-banner">
                        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                        <span>Ejercicio completado ({done}/{sets.length} series)</span>
                      </div>
                    )}

                    {sets.length >= 10 ? (
                      <div className="add-set add-set-limit">Límite de 10 series alcanzado</div>
                    ) : (
                      <button
                        type="button"
                        className="add-set"
                        onClick={() => addSet(ei)}
                      >
                        + AGREGAR SERIE
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          })})()}
        </div>

        {/* Swap Exercise Modal */}
        {swapModal.isOpen && (
          <div className="modal-overlay" onClick={() => setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '' })}>
            <div className="modal" style={{ maxWidth: 440, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
              <div className="modal-header" style={{ marginBottom: 12 }}>
                <div>
                  <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16 }}>
                    <ArrowLeftRight size={16} color="var(--gold)" />
                    SUSTITUIR EJERCICIO
                  </h2>
                  {swapModal.exerciseIndex !== null && activeExercises[swapModal.exerciseIndex] && (
                    <p style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 2 }}>
                      Reemplazar: <strong style={{ color: 'var(--white)' }}>{getExerciseName(activeExercises[swapModal.exerciseIndex].exercise_id)}</strong>
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => setSwapModal({ isOpen: false, exerciseIndex: null, search: '', selectedMuscleGroup: '' })} className="icon-btn">
                  <X size={16} />
                </button>
              </div>

              {/* Search Bar */}
              <div style={{ position: 'relative', marginBottom: 10 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input
                  type="text"
                  className="input"
                  placeholder="Buscar máquina, polea o variante..."
                  value={swapModal.search}
                  onChange={e => setSwapModal(prev => ({ ...prev, search: e.target.value }))}
                  style={{ paddingLeft: 32, fontSize: 13 }}
                  autoFocus
                />
                {swapModal.search && (
                  <button
                    type="button"
                    onClick={() => setSwapModal(prev => ({ ...prev, search: '' }))}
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
                  onClick={() => setSwapModal(prev => ({ ...prev, selectedMuscleGroup: '' }))}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 16,
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    border: '1px solid',
                    cursor: 'pointer',
                    background: swapModal.selectedMuscleGroup === '' ? 'var(--gold)' : 'var(--gray-800)',
                    color: swapModal.selectedMuscleGroup === '' ? '#000' : 'var(--gray-300)',
                    borderColor: swapModal.selectedMuscleGroup === '' ? 'var(--gold)' : 'var(--gray-700)'
                  }}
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
                      style={{
                        padding: '4px 10px',
                        borderRadius: 16,
                        fontSize: 11,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        border: '1px solid',
                        cursor: 'pointer',
                        background: isSel ? 'var(--gold)' : 'var(--gray-800)',
                        color: isSel ? '#000' : 'var(--gray-300)',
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
                {filteredSwapExercises.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--gray-400)', fontSize: 13 }}>
                    No se encontraron ejercicios alternativos.
                  </div>
                ) : (
                  filteredSwapExercises.map(ex => {
                    const lastPerf = getLastPerformanceForExercise(ex.id)
                    const isCurrentlySelected = swapModal.exerciseIndex !== null && activeExercises[swapModal.exerciseIndex]?.exercise_id === ex.id
                    return (
                      <div
                        key={ex.id}
                        onClick={() => handleSwapExercise(ex)}
                        style={{
                          padding: '10px 12px',
                          background: isCurrentlySelected ? 'var(--gold-tint)' : 'var(--gray-800)',
                          border: isCurrentlySelected ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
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
                            background: isCurrentlySelected ? 'var(--gold)' : 'var(--gold-tint)',
                            color: isCurrentlySelected ? '#000' : 'var(--gold)',
                            border: '1px solid var(--gold)',
                            cursor: 'pointer',
                            flexShrink: 0
                          }}
                        >
                          {isCurrentlySelected ? 'Actual' : 'Elegir'}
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
            <div className="modal" style={{ maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 16 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header" style={{ marginBottom: 0 }}>
                <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16 }}>
                  <Timer size={16} color="var(--gold)" />
                  CRONÓMETRO MANUAL
                </h2>
                <button type="button" onClick={() => setShowManualTimer(false)} className="icon-btn"><X size={18} /></button>
              </div>

              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 52, fontWeight: 700, color: manualTimerRunning ? 'var(--gold)' : 'var(--white)', letterSpacing: 2 }}>
                  {String(Math.floor(manualTimerElapsed / 60)).padStart(2, '0')}:{String(manualTimerElapsed % 60).padStart(2, '0')}
                </div>
                <p style={{ fontSize: 12, color: 'var(--gray-400)', marginTop: 4 }}>
                  Útil para planchas, isométricos, descansos libres o cardio
                </p>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setManualTimerRunning(p => !p)}
                  className="btn"
                  style={{
                    flex: 2,
                    background: manualTimerRunning ? 'rgba(200, 169, 110, 0.2)' : 'var(--gold)',
                    color: manualTimerRunning ? 'var(--gold)' : 'var(--black)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                >
                  {manualTimerRunning ? <><Pause size={16} /> Pausar</> : <><Play size={16} fill="currentColor" /> Iniciar</>}
                </button>
                <button
                  type="button"
                  onClick={() => { setManualTimerRunning(false); setManualTimerElapsed(0); }}
                  className="btn btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                >
                  <RotateCcw size={15} /> 00:00
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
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
                      background: 'var(--gray-800)',
                      border: '1px solid var(--gray-700)',
                      borderRadius: 6,
                      padding: '6px 4px',
                      color: 'var(--gold)',
                      fontWeight: 700,
                      fontSize: 12,
                      textAlign: 'center'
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
                <h2 className="modal-title">ESCALA RPE</h2>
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
          <button className="btn btn-secondary" onClick={pauseWorkout}>
            <Pause size={16} />
            PAUSAR
          </button>
          <button className="btn" onClick={handleRequestFinish} disabled={saving}>
            {saving ? <RotateCcw size={16} style={{animation:'spin 1s linear infinite'}} /> : <CheckCircle2 size={16} />}
            {activeWorkout?.id ? 'GUARDAR CAMBIOS' : 'FINALIZAR'}
          </button>
        </div>

        {/* Floating Rest Countdown Bar */}
        {(isRestActive || restSecondsLeft > 0) && (
          <div style={{
            position: 'fixed',
            bottom: 'calc(80px + env(safe-area-inset-bottom, 0px))',
            left: 0,
            right: 0,
            margin: '0 auto',
            zIndex: 999,
            width: 'calc(100% - 24px)',
            maxWidth: '440px',
            boxSizing: 'border-box',
            background: 'rgba(18, 18, 22, 0.96)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: restInfo?.isBetweenExercises ? '1.5px solid var(--gold)' : '1px solid var(--gold)',
            borderRadius: '16px',
            padding: '12px 16px',
            boxShadow: restInfo?.isBetweenExercises ? '0 12px 36px rgba(0, 0, 0, 0.7), 0 0 22px rgba(253, 210, 9, 0.28)' : '0 8px 32px rgba(0, 0, 0, 0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'fadeToastIn 0.3s ease'
          }}>
            {/* Progress Line */}
            <div style={{ height: '4px', background: 'var(--gray-800)', borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${Math.min(100, Math.max(0, (restSecondsLeft / (totalRestSeconds || 1)) * 100))}%`,
                background: restSecondsLeft <= 5 ? '#e57373' : 'var(--gold)',
                transition: 'width 1s linear, background 0.3s ease'
              }} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  {restInfo?.isBetweenExercises ? (
                    <span className="rest-between-badge">
                      <Sparkles size={11} /> ¡Ejercicio completado!
                    </span>
                  ) : (
                    <>
                      <Timer size={13} />
                      <span>Descanso {restInfo?.setNumber ? `· Serie ${restInfo.setNumber} de ${restInfo.totalSets}` : ''}</span>
                    </>
                  )}
                </div>
                {restInfo?.isBetweenExercises && restInfo?.motivationalQuote && (
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--gold)', marginTop: '3px', lineHeight: 1.25 }}>
                    {restInfo.motivationalQuote}
                  </div>
                )}
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: '2px' }}>
                  {restInfo?.isBetweenExercises && restInfo?.nextExerciseName
                    ? `Siguiente: ${restInfo.nextExerciseName}`
                    : (!restInfo?.isBetweenExercises ? (restInfo?.exerciseName || 'En curso') : '')
                  }
                </div>
              </div>

              <div style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 700, color: restSecondsLeft <= 5 ? '#e57373' : 'var(--gold)', letterSpacing: '1px', flexShrink: 0 }}>
                {String(Math.floor(restSecondsLeft / 60)).padStart(2, '0')}:{String(restSecondsLeft % 60).padStart(2, '0')}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <button
                type="button"
                onClick={() => setRestSecondsLeft(prev => prev + 30)}
                style={{ flex: 1, padding: '6px 8px', background: 'var(--gold-tint)', border: '1px solid var(--gray-700)', borderRadius: '6px', color: 'var(--gold)', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
              >
                +30s
              </button>
              <button
                type="button"
                onClick={() => setRestSecondsLeft(prev => Math.max(0, prev - 15))}
                style={{ flex: 1, padding: '6px 8px', background: 'var(--gray-800)', border: '1px solid var(--gray-700)', borderRadius: '6px', color: 'var(--gray-300)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => setIsRestActive(prev => !prev)}
                style={{ flex: 1, padding: '6px 8px', background: 'var(--gray-800)', border: '1px solid var(--gray-700)', borderRadius: '6px', color: 'var(--white)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
              >
                {isRestActive ? 'Pausar' : 'Reanudar'}
              </button>
              <button
                type="button"
                onClick={() => { setIsRestActive(false); setRestSecondsLeft(0) }}
                style={{ padding: '6px 12px', background: 'rgba(229,115,115,0.15)', border: '1px solid rgba(229,115,115,0.3)', borderRadius: '6px', color: '#e57373', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
              >
                Saltar
              </button>
            </div>
          </div>
        )}

        {/* Athletic Center HUD Overlay ("LET'S GO!") */}
        {restBurstEffect && (
          <div key={restBurstEffect.key} className="rest-hud-overlay">
            <div className="rest-hud-backdrop" />
            <div className="rest-hud-stage">
              <div className="rest-hud-shockwave" />
              <div className="rest-hud-eyebrow">
                <Zap size={13} color="var(--gold)" fill="var(--gold)" />
                <span>READY</span>
                <Zap size={13} color="var(--gold)" fill="var(--gold)" />
              </div>
              <h2 className="rest-hud-title">{restBurstEffect.title}</h2>
              {restBurstEffect.subtitle && (
                <div className="rest-hud-subtag">
                  <Flame size={13} color="var(--gold)" />
                  <span>{restBurstEffect.subtitle}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── MAIN RENDER ───────────────────────────────────────────────────────────
  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button className="icon-btn" onClick={() => view === 'list' ? navigateTo('dashboard') : setView('list')}>
            <ArrowLeft size={18} />
          </button>
          <Dumbbell size={20} color="var(--gold)" />
          <span className="app-logo-text">FITNESS</span>
        </div>
        <div className="app-header-actions">
          <button className="icon-btn" onClick={toggleTheme} title="Cambiar tema">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer', border: 'none' }} title="Mi perfil">
            <User size={11} />
            {user?.username}
          </button>
          <button className="icon-btn danger" onClick={onLogout}>
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={loadData} disabled={view !== 'list'}>
      <main className="main-container">
        {view === 'list' && (
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
            <div>
              <h1 className="page-title">ENTRENAMIENTOS</h1>
              <p className="page-subtitle">Registra y sigue tu progreso</p>
            </div>
            <button
              onClick={() => navigateTo('muscle_map')}
              className="btn btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                fontSize: '11px',
                letterSpacing: '1px',
                borderColor: 'var(--gold-border)',
                color: 'var(--gold)'
              }}
              title="Ver progreso y activación por músculo"
            >
              <Sparkles size={14} />
              MAPA MUSCULAR
            </button>
          </div>
        )}

        {error && (
          <div className="error">
            <span>{error}</span>
            <button onClick={() => setError('')} className="error-close"><X size={14} /></button>
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="skeleton-box" style={{ height: '100px', borderRadius: 'var(--radius-md)' }} />
            <div className="skeleton-box" style={{ height: '160px', borderRadius: 'var(--radius-md)' }} />
            <div className="skeleton-box" style={{ height: '120px', borderRadius: 'var(--radius-md)' }} />
          </div>
        ) : view === 'list'   ? renderListView()
          : view === 'active' ? renderActiveView()
          : view === 'detail' ? renderDetailView()
          : null}

        {viewingExercise && (
          <ExerciseDetailModal
            exercise={viewingExercise}
            onClose={() => setViewingExercise(null)}
            onAskCoach={() => {
              setViewingExercise(null)
              navigateTo('coach')
            }}
          />
        )}



        {/* Workout Complete Summary & Celebration Modal */}
        <WorkoutSummaryModal
          isOpen={workoutSummaryModal.isOpen}
          routineName={workoutSummaryModal.data?.routineName}
          durationMinutes={workoutSummaryModal.data?.durationMinutes}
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
      </main>
      </PullToRefresh>
    </div>
  )
}
