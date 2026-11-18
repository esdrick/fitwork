// lib/routineQueue.js
// Gestor unificado del estado de la rutina semanal, desfases y sesiones en cola.

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Lunes' },
  { value: 'tuesday', label: 'Martes' },
  { value: 'wednesday', label: 'Miércoles' },
  { value: 'thursday', label: 'Jueves' },
  { value: 'friday', label: 'Viernes' },
  { value: 'saturday', label: 'Sábado' },
  { value: 'sunday', label: 'Domingo' },
]

export const DAY_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export function getDayOfWeek(date) {
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  return days[date.getDay()]
}

export function getDayLabel(dayValue) {
  const found = DAYS_OF_WEEK.find(d => d.value === dayValue)
  return found?.label || dayValue
}

export function isExtraWorkout(w) {
  return !!(w?.is_extra || w?.activity_type)
}

/**
 * Identifica con precisión a qué día de la rutina corresponde un entrenamiento ejecutado.
 * 1. Prioriza w.session_day si fue guardado explícitamente.
 * 2. Si no existe, compara los exercise_id realizados con los de cada día en routine.schedule.
 * 3. Si no hay rutina o coincidencia, usa el día de la semana de la fecha del entrenamiento.
 */
export function getWorkoutSessionDay(workout, routine) {
  if (!workout) return null
  if (workout.session_day) return workout.session_day
  if (!routine?.schedule) {
    return getDayOfWeek(new Date(workout.date))
  }

  // Extraer IDs de ejercicios realizados en el entrenamiento
  const rawList = workout.exercises || workout.workout_exercises || []
  const performedExIds = new Set(
    rawList
      .map(e => parseInt(e.exercise_id || e.exercise?.id || e.id))
      .filter(id => !isNaN(id) && id > 0)
  )

  if (performedExIds.size === 0) {
    return getDayOfWeek(new Date(workout.date))
  }

  let bestDay = null
  let maxMatches = 0

  for (const day of DAY_ORDER) {
    const planned = routine.schedule[day] || []
    if (!planned.length) continue

    let matches = 0
    for (const p of planned) {
      const pid = parseInt(p.exercise_id || p.id)
      if (performedExIds.has(pid)) {
        matches++
      }
    }

    if (matches > maxMatches) {
      maxMatches = matches
      bestDay = day
    }
  }

  if (bestDay && maxMatches > 0) {
    return bestDay
  }

  return getDayOfWeek(new Date(workout.date))
}

/**
 * Calcula el estado de cada día de la semana, las sesiones completadas y las sesiones en cola.
 */
export function getWeeklyRoutineQueue(routine, workouts = [], weekOffset = 0, referenceDate = new Date()) {
  if (!routine || !routine.schedule) {
    return {
      days: [],
      completedSessionDays: new Set(),
      queuedSessions: [],
      nextQueuedSession: null,
      todayDisplacedSession: null,
      todayWorkout: null,
      todaySessionDay: null,
    }
  }

  const today = new Date(referenceDate)
  today.setHours(0, 0, 0, 0)
  const todayDayName = getDayOfWeek(today)

  // Calcular inicio de semana (Lunes)
  const weekStart = new Date(today)
  const currentDayIdx = weekStart.getDay()
  const daysFromMonday = currentDayIdx === 0 ? 6 : currentDayIdx - 1
  weekStart.setDate(weekStart.getDate() - daysFromMonday + (weekOffset * 7))
  weekStart.setHours(0, 0, 0, 0)

  // Mapear entrenamientos regulares de esta semana
  const completedSessionDays = new Set()
  const workoutsBySessionDay = {}
  let todayWorkout = null

  workouts.forEach(w => {
    if (isExtraWorkout(w)) return
    const wDate = new Date(w.date)
    const wDateOnly = new Date(wDate)
    wDateOnly.setHours(0, 0, 0, 0)

    // Si coincide con hoy
    if (wDateOnly.getTime() === today.getTime() && weekOffset === 0) {
      todayWorkout = w
    }

    const sessionDay = getWorkoutSessionDay(w, routine)
    if (sessionDay) {
      completedSessionDays.add(sessionDay)
      workoutsBySessionDay[sessionDay] = w
    }
  })

  const todaySessionDay = todayWorkout ? getWorkoutSessionDay(todayWorkout, routine) : null

  const days = []
  const queuedSessions = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    d.setHours(0, 0, 0, 0)

    const dayName = getDayOfWeek(d)
    const plannedExercises = routine.schedule[dayName] || []
    const isRestDay = plannedExercises.length === 0
    const isToday = d.getTime() === today.getTime()
    const isPast = d < today
    const isFuture = d > today

    const isCompleted = completedSessionDays.has(dayName)
    const completingWorkout = workoutsBySessionDay[dayName] || null

    // ¿Queda en cola?
    // Una sesión queda en cola si:
    // 1. Tenía ejercicios planificados y no ha sido completada aún
    // 2. Y es de un día pasado, o es de HOY pero hoy ya se completó otra sesión distinta (desfase)
    let isQueued = false
    if (!isRestDay && !isCompleted) {
      if (isPast) {
        isQueued = true
      } else if (isToday && todayWorkout) {
        // Hoy se entrenó pero se hizo otra sesión (desplazando la de hoy)
        isQueued = true
      }
    }

    const dayStatus = {
      date: d,
      dayName,
      label: getDayLabel(dayName),
      plannedExercises,
      exerciseCount: plannedExercises.length,
      isRestDay,
      isToday,
      isPast,
      isFuture,
      isCompleted,
      completingWorkout,
      isQueued,
    }

    days.push(dayStatus)

    if (isQueued) {
      queuedSessions.push(dayStatus)
    }
  }

  // Identificar si la sesión de HOY fue desplazada
  let todayDisplacedSession = null
  if (todayWorkout && todaySessionDay && todaySessionDay !== todayDayName) {
    const todayPlan = routine.schedule[todayDayName] || []
    if (todayPlan.length > 0 && !completedSessionDays.has(todayDayName)) {
      todayDisplacedSession = {
        dayName: todayDayName,
        label: getDayLabel(todayDayName),
        plannedExercises: todayPlan,
        exerciseCount: todayPlan.length,
      }
    }
  }

  // Próxima sesión en cola: la más antigua que no se haya realizado
  const nextQueuedSession = queuedSessions.length > 0 ? queuedSessions[0] : null

  return {
    days,
    completedSessionDays,
    queuedSessions,
    nextQueuedSession,
    todayDisplacedSession,
    todayWorkout,
    todaySessionDay,
  }
}
