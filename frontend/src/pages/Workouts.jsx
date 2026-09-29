import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { workoutService, getWeekRange, formatDate, formatDuration } from '../services/workouts'
import { routineService, DAYS_OF_WEEK } from '../services/routines'
import { exerciseService } from '../services/exercises'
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
  Smartphone
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import PullToRefresh from '../components/PullToRefresh'
import { useWakeLock } from '../hooks/useWakeLock'
import { useHaptic } from '../hooks/useHaptic'
import ExerciseDetailModal from '../components/ExerciseDetailModal'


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
  const { vibrateTap, vibrateSuccess, vibrateTimerComplete } = useHaptic()

  useEffect(() => {
    if (view === 'active') {
      requestWakeLock()
      onActiveWorkoutChange?.(true)
    } else {
      releaseWakeLock()
      onActiveWorkoutChange?.(false)
    }
    return () => onActiveWorkoutChange?.(false)
  }, [view, requestWakeLock, releaseWakeLock, onActiveWorkoutChange])

  useEffect(() => {
    if (user?.active_routine_id !== undefined) {
      setActiveRoutineId(user.active_routine_id)
    }
  }, [user?.active_routine_id])

  const { theme, toggleTheme } = useTheme()
  const [timerRunning, setTimerRunning] = useState(false)
  const [exerciseSets, setExerciseSets] = useState({})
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

  const playRestEndAlert = () => {
    vibrateTimerComplete()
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
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isRestActive, restSecondsLeft])

  useEffect(() => { loadData() }, [weekOffset])

  const persistProgress = (nextSets, targetDate = workoutTargetDate, routine = selectedRoutine, startTime = workoutStartTime, activeWkId = activeWorkout?.id) => {
    if (!routine || !nextSets || Object.keys(nextSets).length === 0) return
    const dateKey = (targetDate || new Date()).toDateString()
    const saved = {
      routineId: routine.id,
      startTime: startTime ? (startTime instanceof Date ? startTime.toISOString() : startTime) : null,
      exerciseSets: nextSets,
      activeWorkoutId: activeWkId ?? null,
      targetDate: targetDate ? (targetDate instanceof Date ? targetDate.toISOString() : targetDate) : null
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
  }, [exerciseSets, view, selectedRoutine, workoutStartTime, activeWorkout, workoutTargetDate])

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
      const [workoutsData, routinesData, exercisesData] = await Promise.all([
        workoutService.getByDateRange(weekRange.startDate.toISOString(), weekRange.endDate.toISOString()),
        routineService.getAll(),
        exerciseService.getAll()
      ])
      setWorkouts(workoutsData)
      setRoutines(parseRoutines(routinesData))
      setExercises(exercisesData)
      cacheSet('workouts_w' + weekOffset, workoutsData)
      cacheSet('routines_raw', routinesData)
      cacheSet('exercises', exercisesData)
    } catch {
      const cw = cacheGet('workouts_w' + weekOffset)
      const cr = cacheGet('routines_raw')
      const ce = cacheGet('exercises')
      if (cw) setWorkouts(cw)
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
    const init = {}
    dayEx.forEach((ex, i) => {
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
        const count = parseInt(ex.sets) || 1
        const list = []
        for (let s = 0; s < count; s++) {
          list.push({ reps: ex.reps || 10, weight: '', rpe: '', completed: false })
        }
        init[i] = list
      }
    })
    setExerciseSets(init)
    setActiveWorkout({ routine_id: routine.id, exercises: dayEx.map((ex,i) => ({ exercise_id: ex.exercise_id, order: i, sets: [] })) })
    persistProgress(init, targetDate, routine, sTime, null)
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
    const loaded = {}
    workoutDetail.exercises?.forEach((ex, exIdx) => {
      const eid = ex.exercise_id || ex.exercise?.id
      const ri = todayEx.findIndex(re => parseInt(re.exercise_id) === parseInt(eid))
      if (ri !== -1) {
        loaded[ri] = isCardioEx(eid)
          ? [{ duration_minutes: ex.sets?.[0]?.reps || todayEx[ri]?.duration_minutes || 30, completed: false }]
          : ex.sets?.map(s => ({ reps: s.reps, weight: s.weight, rpe: s.rpe || '', completed: false })) || []
      }
    })
    todayEx.forEach((ex, i) => {
      if (!loaded[i]) {
        const count = parseInt(ex.sets) || 1
        loaded[i] = isCardioEx(ex.exercise_id)
          ? [{ duration_minutes: ex.duration_minutes || 30, completed: false }]
          : Array.from({ length: count }, () => ({ reps: ex.reps || 10, weight: '', rpe: '', completed: false }))
      }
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
    setWorkoutTargetDate(progress.targetDate ? new Date(progress.targetDate) : null)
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
    const wasCompleted = !!cur[si]?.completed
    const nextCompleted = !wasCompleted
    updateSet(ei, si, 'completed', nextCompleted)
    if (nextCompleted) {
      vibrateSuccess()
      const activeDayOfWeek = getDayOfWeek(workoutTargetDate || new Date())
      const ex = selectedRoutine?.schedule?.[activeDayOfWeek]?.[ei]

      // Iniciar cronómetro de descanso dinámico
      const targetRest = parseInt(ex?.rest_seconds) || 60
      setTotalRestSeconds(targetRest)
      setRestSecondsLeft(targetRest)
      setIsRestActive(true)
      setRestInfo({
        exerciseName: getExerciseName(ex?.exercise_id) || 'Ejercicio',
        setNumber: si + 1,
        totalSets: Math.max(parseInt(ex?.sets) || 0, cur.length)
      })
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

  // Converts a Date to a local datetime string without timezone offset
  // so PostgreSQL TIMESTAMP WITHOUT TIME ZONE stores the correct local day.
  const toLocalISOString = (date) => {
    const pad = n => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  }

  const saveWorkout = async () => {
    const targetDate = workoutTargetDate || new Date()
    const targetDay = getDayOfWeek(targetDate)
    const todayEx = selectedRoutine.schedule[targetDay]
    const isEditing = activeWorkout?.id != null
    const wkExercises = todayEx.map((ex, i) => {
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
      setView('list'); setActiveWorkout(null); setExerciseSets({}); setWorkoutStartTime(null)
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
        setView('list'); setActiveWorkout(null); setExerciseSets({}); setWorkoutStartTime(null)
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
    const todayEx = selectedRoutine.schedule?.[activeDayOfWeek] || []
    const elapsed = workoutStartTime ? Math.floor((new Date() - workoutStartTime) / 60000) : 0
    const isPastDay = activeDate.toDateString() !== new Date().toDateString()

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

        <RestTimer
          isRunning={timerRunning}
          onToggle={() => setTimerRunning(p => !p)}
          onReset={() => setTimerRunning(false)}
        />

        <div style={{textAlign:'right',marginBottom:4}}>
          <button
            type="button"
            onClick={() => setShowRpeGuide(true)}
            style={{background:'none',border:'none',color:'var(--gray-400)',fontSize:'12px',cursor:'pointer',display:'inline-flex',alignItems:'center',gap:4,padding:'4px 0'}}
          >
            <HelpCircle size={13} />
            ¿Qué es RPE?
          </button>
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          {todayEx.map((ex, ei) => {
            const sets = exerciseSets[ei] || []
            const mode = ex.execution_mode || (isCardioEx(ex.exercise_id) ? 'distance_time' : 'sets_reps')
            const done = sets.filter(s => s.completed).length
            const targetSetsCount = parseInt(ex.sets) || (sets.length > 0 ? sets.length : 1)
            const allDone = mode === 'distance_time' ? (sets[0]?.completed) : (done >= targetSetsCount && done > 0 && sets.every(s => s.completed))
            const cardioEntry = sets[0] || { duration_minutes: ex.duration_minutes || 30, distance_meters: ex.distance_meters || 0, completed: false }

            let headerSpec = `${ex.sets || 3} series × ${ex.reps || 10} reps · ${ex.rest_seconds || 60}s descanso`
            if (mode === 'time_based') {
              headerSpec = `${ex.sets || 3} rondas · ${ex.work_seconds || 40}s trabajo / ${ex.rest_seconds || 20}s descanso`
            } else if (mode === 'distance_time') {
              headerSpec = `${ex.duration_minutes || 30} min · ${ex.distance_meters || 0} m objetivo`
            }

            return (
              <div key={ei} className={`exercise-block${allDone ? ' exercise-completed' : ''}`}>
                <div className="exercise-head">
                  <div>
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
                    <div className="exercise-rowspec">
                      {headerSpec}
                    </div>
                  </div>
                  <div className={`sets-count${allDone ? ' done' : ''}`}>
                    {mode === 'distance_time' ? (cardioEntry.completed ? '✓' : '—') : `${done}/${sets.length} ${allDone ? '✓' : ''}`}
                  </div>
                </div>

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
                    {sets.map((set, si) => (
                      <div key={si} className={`exercise-row${set.completed ? ' done' : ''}`}>
                        <div className="exercise-row-num">{si+1}</div>
                        {/* Stepper KG */}
                        <div style={{
                          display: 'flex',
                          alignItems: 'stretch',
                          height: '36px',
                          background: set.completed ? 'var(--gray-900, #14171d)' : 'var(--gray-800)',
                          border: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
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
                              const val = parseFloat(set.weight) || 0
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
                              fontSize: '16px', fontWeight: 'bold',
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
                            placeholder="—"
                            disabled={set.completed}
                            value={set.weight}
                            onChange={e => updateSet(ei, si, 'weight', e.target.value)}
                            style={{
                              textAlign: 'center', flex: 1.15, width: '100%', minWidth: 0,
                              background: 'transparent', border: 'none',
                              color: set.completed ? 'var(--gray-400)' : 'var(--white)',
                              fontSize: '13px', fontWeight: 700, padding: 0, outline: 'none',
                              cursor: set.completed ? 'not-allowed' : 'text'
                            }}
                          />
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseFloat(set.weight) || 0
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
                              fontSize: '16px', fontWeight: 'bold',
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
                          height: '36px',
                          background: set.completed ? 'var(--gray-900, #14171d)' : 'var(--gray-800)',
                          border: set.completed ? '1px solid rgba(255,255,255,0.08)' : '1px solid var(--gray-700)',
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
                              const val = parseInt(set.reps) || 0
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
                              fontSize: '16px', fontWeight: 'bold',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              userSelect: 'none', padding: 0
                            }}
                            title={set.completed ? "Desmarca la serie para modificar" : "Restar 1 rep"}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            placeholder="—"
                            disabled={set.completed}
                            value={set.reps}
                            onChange={e => updateSet(ei, si, 'reps', e.target.value)}
                            style={{
                              textAlign: 'center', flex: 1.15, width: '100%', minWidth: 0,
                              background: 'transparent', border: 'none',
                              color: set.completed ? 'var(--gray-400)' : 'var(--white)',
                              fontSize: '13px', fontWeight: 700, padding: 0, outline: 'none',
                              cursor: set.completed ? 'not-allowed' : 'text'
                            }}
                          />
                          <button
                            type="button"
                            disabled={set.completed}
                            onClick={() => {
                              if (set.completed) return
                              const val = parseInt(set.reps) || 0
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
                              fontSize: '16px', fontWeight: 'bold',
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
                          style={{ cursor: set.completed ? 'not-allowed' : 'text' }}
                        />
                        <button className={`exercise-row-check-btn${set.completed ? ' done' : ''}`} onClick={() => toggleSetComplete(ei,si)}>
                          {set.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                        </button>
                        {sets.length > 1 && !set.completed && (
                          <button className="exercise-row-remove-btn" onClick={() => removeSet(ei,si)} title="Eliminar serie">
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    ))}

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
          })}
        </div>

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
          <button className="btn" onClick={saveWorkout} disabled={saving}>
            {saving ? <RotateCcw size={16} style={{animation:'spin 1s linear infinite'}} /> : <CheckCircle2 size={16} />}
            {activeWorkout?.id ? 'GUARDAR CAMBIOS' : 'FINALIZAR'}
          </button>
        </div>

        {/* Floating Rest Countdown Bar */}
        {(isRestActive || restSecondsLeft > 0) && (
          <div style={{
            position: 'fixed', bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))', left: '50%', transform: 'translateX(-50%)',
            zIndex: 999, width: 'calc(100% - 32px)', maxWidth: '480px',
            background: 'rgba(18, 18, 18, 0.95)', backdropFilter: 'blur(12px)',
            border: '1px solid var(--gold)', borderRadius: '16px',
            padding: '12px 16px', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
            display: 'flex', flexDirection: 'column', gap: '8px'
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
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Timer size={13} />
                  Descanso {restInfo?.setNumber ? `· Serie ${restInfo.setNumber} de ${restInfo.totalSets}` : ''}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {restInfo?.exerciseName || 'En curso'}
                </div>
              </div>

              <div style={{ fontFamily: 'var(--font-display)', fontSize: '24px', fontWeight: 700, color: restSecondsLeft <= 5 ? '#e57373' : 'var(--white)', letterSpacing: '1px', flexShrink: 0 }}>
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
          <div style={{ marginBottom: '24px' }}>
            <h1 className="page-title">ENTRENAMIENTOS</h1>
            <p className="page-subtitle">Registra y sigue tu progreso</p>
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
      </main>
      </PullToRefresh>
    </div>
  )
}
