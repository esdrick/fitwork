// lib/weeklySummary.js
// Cálculo integral del resumen semanal (tanto para la semana actual en curso como para semanas finalizadas):
// adherencia, ejercicios faltantes/restantes, carga de trabajo, grupos musculares, comparativa semanal,
// evaluación de impacto y generación de contexto para FitCoach IA.

import { getWeekRange, formatDuration } from '@/services/workouts'
import {
  getWorkoutCalories,
  isExtraWorkout,
  getActivityMeta,
  formatPace,
  calculateCaloriesBurned,
  DEFAULT_WEIGHT_KG,
} from '@/lib/calories'
import { getWeeklyRoutineQueue, getDayLabel, getDayOfWeek } from '@/lib/routineQueue'

const DAY_SHORT_MAP = {
  monday: 'L',
  tuesday: 'M',
  wednesday: 'X',
  thursday: 'J',
  friday: 'V',
  saturday: 'S',
  sunday: 'D',
}

function formatDayMonth(date) {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
  })
    .format(date)
    .replace('.', '')
}

export function formatWeekSpanLabel(startDate, endDate) {
  const sameMonth = startDate.getMonth() === endDate.getMonth() && startDate.getFullYear() === endDate.getFullYear()
  const currentYear = new Date().getFullYear()
  const yearSuffix = endDate.getFullYear() !== currentYear ? ` ${endDate.getFullYear()}` : ''

  if (sameMonth) {
    const monthShort = new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(endDate).replace('.', '')
    return `Semana del ${startDate.getDate()} al ${endDate.getDate()} ${monthShort}${yearSuffix}`
  }
  return `Semana del ${formatDayMonth(startDate)} al ${formatDayMonth(endDate)}${yearSuffix}`
}

export function getOffsetWeekRange(weekOffset, referenceDate = new Date()) {
  const base = getWeekRange(referenceDate)
  const startDate = new Date(base.startDate)
  const endDate = new Date(base.endDate)
  startDate.setDate(startDate.getDate() + weekOffset * 7)
  endDate.setDate(endDate.getDate() + weekOffset * 7)
  startDate.setHours(0, 0, 0, 0)
  endDate.setHours(23, 59, 59, 999)
  return { startDate, endDate }
}

function getWeekTitle(weekOffset) {
  if (weekOffset === 0) return 'Semana actual'
  if (weekOffset === -1) return 'Semana pasada'
  if (weekOffset < -1) return `Hace ${Math.abs(weekOffset)} semanas`
  return 'Semana actual'
}

const INTENSITY_ORDER = { low: 1, moderate: 2, high: 3, max: 4 }
const INTENSITY_LABELS = { low: 'Suave', moderate: 'Moderada', high: 'Intensa', max: 'Máxima' }

function inferCardioActivityTypeFromName(name = '') {
  const n = String(name).toLowerCase()
  if (/camin|andar|walk|sender/.test(n)) return 'walking'
  if (/bici|cicl|spin|cycle|bike/.test(n)) return 'cycling'
  if (/corr|trot|run|cinta|sprint/.test(n)) return 'running'
  if (/nad|swim|piscin/.test(n)) return 'swimming'
  if (/hiit|tabata|interval|burpee/.test(n)) return 'hiit'
  if (/yoga|estir|movil|pilates/.test(n)) return 'mobility'
  return 'other'
}

function computeWorkoutsAggregate(list = [], exercisesCatalog = [], userWeightKg = DEFAULT_WEIGHT_KG) {
  const exById = new Map()
  for (const e of exercisesCatalog) {
    if (e?.id != null) exById.set(parseInt(e.id), e)
  }

  let totalSets = 0
  let totalVolumeKg = 0
  let totalDurationMin = 0
  let totalCalories = 0
  let rpeSum = 0
  let rpeCount = 0
  let regularCount = 0
  let extraCount = 0
  let loggedExercisesCount = 0
  const muscleStats = {}
  const strengthExMap = {}

  // Métricas específicas de cardio y actividades extra / entrenamientos cortos
  const cardioEntries = []
  const activityMap = {}
  const intensityCounts = { low: 0, moderate: 0, high: 0, max: 0 }
  let cardioTotalMinutes = 0
  let cardioTotalDistanceKm = 0
  let cardioTotalCalories = 0
  let cardioSpeedDistKm = 0
  let cardioSpeedMinutes = 0
  let routineCardioCount = 0

  const addCardioEntry = ({
    date,
    title,
    activityType,
    minutes,
    distanceKm = 0,
    intensity = 'moderate',
    calories = 0,
    source = 'extra',
    notes = '',
  }) => {
    const mins = Math.max(0, Math.round(Number(minutes) || 0))
    const dist = Number(distanceKm) > 0 ? Math.round(Number(distanceKm) * 100) / 100 : 0
    const kcal = Math.max(0, Math.round(Number(calories) || 0))
    const actType = activityType || 'other'
    const meta = getActivityMeta(actType)
    const intKey = INTENSITY_ORDER[intensity] ? intensity : 'moderate'
    const speedKmh = dist > 0 && mins > 0 ? Math.round((dist / (mins / 60)) * 10) / 10 : null
    const paceMinPerKm = dist > 0 && mins > 0 ? mins / dist : null

    cardioTotalMinutes += mins
    cardioTotalDistanceKm += dist
    cardioTotalCalories += kcal
    if (dist > 0 && mins > 0) {
      cardioSpeedDistKm += dist
      cardioSpeedMinutes += mins
    }
    intensityCounts[intKey] = (intensityCounts[intKey] || 0) + 1

    cardioEntries.push({
      date: date || null,
      title: title || meta.defaultTitle,
      activityType: actType,
      label: meta.shortLabel || meta.label,
      minutes: mins,
      distanceKm: dist,
      speedKmh,
      paceMinPerKm,
      paceFormatted: paceMinPerKm ? formatPace(paceMinPerKm) : null,
      intensity: intKey,
      intensityLabel: INTENSITY_LABELS[intKey] || 'Moderada',
      calories: kcal,
      source,
      notes: notes ? String(notes).slice(0, 120) : '',
    })

    if (!activityMap[actType]) {
      activityMap[actType] = {
        type: actType,
        label: meta.label,
        shortLabel: meta.shortLabel,
        count: 0,
        minutes: 0,
        distanceKm: 0,
        calories: 0,
        _distForSpeed: 0,
        _minForSpeed: 0,
        _intensitySum: 0,
      }
    }
    const bucket = activityMap[actType]
    bucket.count++
    bucket.minutes += mins
    bucket.distanceKm += dist
    bucket.calories += kcal
    bucket._intensitySum += INTENSITY_ORDER[intKey] || 2
    if (dist > 0 && mins > 0) {
      bucket._distForSpeed += dist
      bucket._minForSpeed += mins
    }
  }

  for (const w of list) {
    if (!w) continue
    const extra = isExtraWorkout(w)
    if (extra) extraCount++
    else regularCount++

    const wDuration = parseInt(w.duration_minutes) || 0
    const wCalories = getWorkoutCalories(w, userWeightKg) || 0
    totalDurationMin += wDuration
    totalCalories += wCalories

    if (extra) {
      addCardioEntry({
        date: w.date,
        title: w.title || getActivityMeta(w.activity_type || 'other').defaultTitle,
        activityType: w.activity_type || 'other',
        minutes: wDuration,
        distanceKm: parseFloat(w.distance_km) || 0,
        intensity: w.intensity || 'moderate',
        calories: wCalories,
        source: 'extra',
        notes: typeof w.notes === 'string' ? w.notes.replace(/\n?<!--FITWORK_META:[\s\S]*?-->/g, '').trim() : '',
      })
    }

    const wExercises = w.exercises || w.workout_exercises || []
    if (wExercises.length > 0) {
      loggedExercisesCount += wExercises.length
      for (const we of wExercises) {
        const sets = we.sets || we.workout_sets || []
        const catalogEx = we.exercise || exById.get(parseInt(we.exercise_id))
        const exName = catalogEx?.name || 'Ejercicio'
        const muscleGroup = catalogEx?.muscle_group || ''
        const isCardioEx = muscleGroup === 'Cardio'

        if (isCardioEx) {
          let exCardioMins = 0
          for (const s of sets) {
            if (s.duration_seconds && parseInt(s.duration_seconds) > 0) {
              exCardioMins += Math.max(1, Math.round(parseInt(s.duration_seconds) / 60))
            } else {
              exCardioMins += parseInt(s.reps) || 0
            }
          }
          routineCardioCount++
          const inferredType = inferCardioActivityTypeFromName(exName)
          const estCardioKcal = exCardioMins > 0
            ? calculateCaloriesBurned({
                activityType: inferredType,
                durationMinutes: exCardioMins,
                intensity: 'moderate',
                weightKg: userWeightKg,
              }).calories
            : 0

          addCardioEntry({
            date: w.date,
            title: exName,
            activityType: inferredType,
            minutes: exCardioMins,
            distanceKm: 0,
            intensity: 'moderate',
            calories: estCardioKcal,
            source: 'routine',
          })

          if (!muscleStats[muscleGroup]) {
            muscleStats[muscleGroup] = { name: muscleGroup, sets: 0, volumeKg: 0, cardioMinutes: 0, isCardio: true }
          }
          muscleStats[muscleGroup].sets += sets.length
          muscleStats[muscleGroup].cardioMinutes = (muscleStats[muscleGroup].cardioMinutes || 0) + exCardioMins
          continue
        }

        let exSetsCount = 0
        let exVol = 0
        let exMaxWeight = 0
        let exRpeSum = 0
        let exRpeCount = 0

        for (const s of sets) {
          exSetsCount++
          const reps = parseInt(s.reps) || 0
          const weight = parseFloat(s.weight) || 0
          if (weight > exMaxWeight) exMaxWeight = weight
          if (reps > 0 && weight > 0) {
            exVol += reps * weight
          }
          const rpe = parseFloat(s.rpe)
          if (!isNaN(rpe) && rpe > 0) {
            rpeSum += rpe
            rpeCount++
            exRpeSum += rpe
            exRpeCount++
          }
        }

        totalSets += exSetsCount
        totalVolumeKg += exVol

        if (exSetsCount > 0) {
          const exKey = `${we.exercise_id || exName}`
          if (!strengthExMap[exKey]) {
            strengthExMap[exKey] = {
              id: we.exercise_id ? parseInt(we.exercise_id) : null,
              name: exName,
              muscleGroup,
              sets: 0,
              volumeKg: 0,
              maxWeightKg: 0,
              _rpeSum: 0,
              _rpeCount: 0,
            }
          }
          const entry = strengthExMap[exKey]
          entry.sets += exSetsCount
          entry.volumeKg += exVol
          if (exMaxWeight > entry.maxWeightKg) entry.maxWeightKg = exMaxWeight
          entry._rpeSum += exRpeSum
          entry._rpeCount += exRpeCount
        }

        if (muscleGroup) {
          if (!muscleStats[muscleGroup]) {
            muscleStats[muscleGroup] = { name: muscleGroup, sets: 0, volumeKg: 0, cardioMinutes: 0, isCardio: false }
          }
          muscleStats[muscleGroup].sets += exSetsCount
          muscleStats[muscleGroup].volumeKg += exVol
        }
      }
    } else if (!extra) {
      totalSets += parseInt(w.total_sets) || 0
      loggedExercisesCount += parseInt(w.exercise_count) || 0
    }
  }

  const musclesTrained = Object.values(muscleStats)
    .map(m => ({ ...m, volumeKg: Math.round(m.volumeKg) }))
    .sort((a, b) => b.sets - a.sets || b.volumeKg - a.volumeKg || (b.cardioMinutes || 0) - (a.cardioMinutes || 0))

  const strengthExercises = Object.values(strengthExMap)
    .map(e => ({
      id: e.id,
      name: e.name,
      muscleGroup: e.muscleGroup,
      sets: e.sets,
      volumeKg: Math.round(e.volumeKg),
      maxWeightKg: Math.round(e.maxWeightKg * 10) / 10,
      avgRpe: e._rpeCount > 0 ? Math.round((e._rpeSum / e._rpeCount) * 10) / 10 : null,
    }))
    .sort((a, b) => b.volumeKg - a.volumeKg || b.sets - a.sets)

  const byActivity = Object.values(activityMap)
    .map(a => {
      const avgIntNum = a.count > 0 ? Math.round(a._intensitySum / a.count) : 2
      const intKey = avgIntNum <= 1 ? 'low' : avgIntNum === 2 ? 'moderate' : avgIntNum === 3 ? 'high' : 'max'
      const avgSpeedKmh = a._distForSpeed > 0 && a._minForSpeed > 0
        ? Math.round((a._distForSpeed / (a._minForSpeed / 60)) * 10) / 10
        : null
      const avgPaceMinPerKm = a._distForSpeed > 0 && a._minForSpeed > 0
        ? a._minForSpeed / a._distForSpeed
        : null
      return {
        type: a.type,
        label: a.label,
        shortLabel: a.shortLabel,
        count: a.count,
        minutes: a.minutes,
        distanceKm: Math.round(a.distanceKm * 10) / 10,
        calories: Math.round(a.calories),
        avgSpeedKmh,
        avgPaceMinPerKm,
        avgPaceFormatted: avgPaceMinPerKm ? formatPace(avgPaceMinPerKm) : null,
        dominantIntensity: intKey,
        dominantIntensityLabel: INTENSITY_LABELS[intKey],
      }
    })
    .sort((a, b) => b.minutes - a.minutes || b.calories - a.calories)

  const avgSpeedKmh = cardioSpeedDistKm > 0 && cardioSpeedMinutes > 0
    ? Math.round((cardioSpeedDistKm / (cardioSpeedMinutes / 60)) * 10) / 10
    : null
  const avgPaceMinPerKm = cardioSpeedDistKm > 0 && cardioSpeedMinutes > 0
    ? cardioSpeedMinutes / cardioSpeedDistKm
    : null

  return {
    totalWorkouts: list.length,
    regularCount,
    extraCount,
    totalSets,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalDurationMin,
    totalCalories: Math.round(totalCalories),
    avgRpe: rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : null,
    loggedExercisesCount,
    musclesTrained,
    strengthExercises,
    cardio: {
      sessionsCount: cardioEntries.length,
      extraWorkoutsCount: extraCount,
      routineCardioCount,
      totalMinutes: cardioTotalMinutes,
      totalDistanceKm: Math.round(cardioTotalDistanceKm * 10) / 10,
      totalCalories: Math.round(cardioTotalCalories),
      avgSpeedKmh,
      avgPaceMinPerKm,
      avgPaceFormatted: avgPaceMinPerKm ? formatPace(avgPaceMinPerKm) : null,
      intensityCounts,
      byActivity,
      entries: cardioEntries,
    },
  }
}

function detectTargetRoutine(weekWorkouts, routines = [], activeRoutineId = null) {
  if (!routines.length) return null

  const counts = {}
  for (const w of weekWorkouts) {
    if (isExtraWorkout(w) || !w.routine_id) continue
    const rid = parseInt(w.routine_id)
    counts[rid] = (counts[rid] || 0) + 1
  }

  let bestId = null
  let maxCount = 0
  for (const [rid, cnt] of Object.entries(counts)) {
    if (cnt > maxCount) {
      maxCount = cnt
      bestId = parseInt(rid)
    }
  }

  if (bestId != null) {
    const found = routines.find(r => parseInt(r.id) === bestId)
    if (found) return found
  }

  if (activeRoutineId != null) {
    const active = routines.find(r => parseInt(r.id) === parseInt(activeRoutineId))
    if (active) return active
  }

  return null
}

function pctChange(current, previous) {
  if (!previous || previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export function computeWeeklySummary({
  weekOffset = 0,
  workouts = [],
  allWorkoutsHistory = [],
  routines = [],
  activeRoutineId = null,
  exercises = [],
  userWeightKg = DEFAULT_WEIGHT_KG,
  referenceDate = new Date(),
}) {
  const safeOffset = Math.min(0, Number(weekOffset) || 0)
  const isCurrentWeek = safeOffset === 0
  const isPastWeek = safeOffset < 0

  const { startDate, endDate } = getOffsetWeekRange(safeOffset, referenceDate)
  const rangeLabel = `${formatDayMonth(startDate)} – ${formatDayMonth(endDate)}`
  const weekSpanLabel = formatWeekSpanLabel(startDate, endDate)
  const weekTitle = getWeekTitle(safeOffset)

  const exById = new Map()
  for (const e of exercises) {
    if (e?.id != null) exById.set(parseInt(e.id), e)
  }

  const getExName = (id) => exById.get(parseInt(id))?.name || 'Ejercicio'
  const getExMuscle = (id) => exById.get(parseInt(id))?.muscle_group || ''

  const agg = computeWorkoutsAggregate(workouts, exercises, userWeightKg)

  // Semana inmediatamente anterior (safeOffset - 1) desde allWorkoutsHistory
  const prevRange = getOffsetWeekRange(safeOffset - 1, referenceDate)
  const prevWeekWorkouts = (allWorkoutsHistory || []).filter(w => {
    if (!w?.date) return false
    const d = new Date(w.date)
    return d >= prevRange.startDate && d <= prevRange.endDate
  })
  const prevAgg = computeWorkoutsAggregate(prevWeekWorkouts, exercises, userWeightKg)
  const hasPrevData = prevWeekWorkouts.length > 0

  const prevStrengthByKey = new Map()
  for (const e of (prevAgg.strengthExercises || [])) {
    prevStrengthByKey.set(e.id != null ? `id:${e.id}` : `name:${e.name.toLowerCase()}`, e)
  }

  const exerciseProgression = (agg.strengthExercises || []).map(e => {
    const prev = prevStrengthByKey.get(e.id != null ? `id:${e.id}` : `name:${e.name.toLowerCase()}`)
    return {
      ...e,
      prevMaxWeightKg: prev ? prev.maxWeightKg : null,
      prevVolumeKg: prev ? prev.volumeKg : null,
      weightDiffKg: prev && prev.maxWeightKg > 0 ? Math.round((e.maxWeightKg - prev.maxWeightKg) * 10) / 10 : null,
      volumeDiffPct: prev && prev.volumeKg > 0 ? pctChange(e.volumeKg, prev.volumeKg) : null,
    }
  })

  const deltas = {
    hasPrevData,
    sessionsDiff: hasPrevData ? agg.totalWorkouts - prevAgg.totalWorkouts : null,
    setsPct: hasPrevData ? pctChange(agg.totalSets, prevAgg.totalSets) : null,
    volumePct: hasPrevData ? pctChange(agg.totalVolumeKg, prevAgg.totalVolumeKg) : null,
    durationDiff: hasPrevData ? agg.totalDurationMin - prevAgg.totalDurationMin : null,
    caloriesPct: hasPrevData ? pctChange(agg.totalCalories, prevAgg.totalCalories) : null,
    cardioMinutesDiff: hasPrevData ? agg.cardio.totalMinutes - prevAgg.cardio.totalMinutes : null,
    cardioMinutesPct: hasPrevData ? pctChange(agg.cardio.totalMinutes, prevAgg.cardio.totalMinutes) : null,
    cardioDistanceDiffKm: hasPrevData ? Math.round((agg.cardio.totalDistanceKm - prevAgg.cardio.totalDistanceKm) * 10) / 10 : null,
    cardioDistancePct: hasPrevData ? pctChange(agg.cardio.totalDistanceKm, prevAgg.cardio.totalDistanceKm) : null,
    cardioSessionsDiff: hasPrevData ? agg.cardio.sessionsCount - prevAgg.cardio.sessionsCount : null,
    extraCountDiff: hasPrevData ? agg.extraCount - prevAgg.extraCount : null,
  }

  // Rutina objetivo de esa semana
  const targetRoutine = detectTargetRoutine(workouts, routines, activeRoutineId)
  const queueStatus = targetRoutine
    ? getWeeklyRoutineQueue(targetRoutine, workouts, safeOffset, referenceDate)
    : null

  // Mapa de actividades extra por día de semana
  const extrasByDay = {}
  for (const w of workouts) {
    if (!isExtraWorkout(w) || !w.date) continue
    const dn = getDayOfWeek(new Date(w.date))
    if (!extrasByDay[dn]) extrasByDay[dn] = []
    extrasByDay[dn].push(w)
  }

  let plannedSessionsCount = 0
  let completedSessionsCount = 0
  let remainingSessionsCount = 0
  let elapsedPlannedSessionsCount = 0 // sesiones de días ya pasados (o completadas hoy)
  let plannedExercisesCount = 0
  let completedExercisesCount = 0
  let plannedSetsCount = 0
  let missedExercisesCount = 0
  let remainingExercisesCount = 0
  const plannedMusclesSet = new Set()
  const elapsedMusclesSet = new Set()
  const missedDays = []
  const upcomingDays = []
  const dayBreakdown = []

  if (queueStatus && queueStatus.days.length > 0) {
    for (const d of queueStatus.days) {
      const planned = d.plannedExercises || []
      const dayExtras = extrasByDay[d.dayName] || []
      const dayMuscles = [...new Set(planned.map(e => getExMuscle(e.exercise_id)).filter(Boolean))]
      dayMuscles.forEach(m => plannedMusclesSet.add(m))

      const dayPlannedSets = planned.reduce((acc, e) => acc + (parseInt(e.sets) || 3), 0)

      if (!d.isRestDay) {
        plannedSessionsCount++
        plannedExercisesCount += planned.length
        plannedSetsCount += dayPlannedSets

        if (d.isCompleted) {
          completedSessionsCount++
          elapsedPlannedSessionsCount++
          dayMuscles.forEach(m => elapsedMusclesSet.add(m))
          const w = d.completingWorkout
          const loggedExList = w?.exercises || w?.workout_exercises || []
          const loggedCount = loggedExList.length || parseInt(w?.exercise_count) || planned.length
          completedExercisesCount += loggedCount
          const missingInSession = Math.max(0, planned.length - loggedCount)
          missedExercisesCount += missingInSession

          dayBreakdown.push({
            dayName: d.dayName,
            shortLabel: DAY_SHORT_MAP[d.dayName] || d.label.slice(0, 1),
            label: d.label,
            date: d.date,
            isToday: d.isToday,
            status: 'completed',
            plannedCount: planned.length,
            completedCount: loggedCount,
            hasExtra: dayExtras.length > 0,
            muscleGroups: dayMuscles,
            workout: w,
          })
        } else if (isCurrentWeek && (d.isToday || d.isFuture) && !d.isQueued) {
          // Día de hoy aún pendiente (sin desfase) o día futuro de la semana actual
          remainingSessionsCount++
          remainingExercisesCount += planned.length
          upcomingDays.push({
            dayName: d.dayName,
            label: d.label,
            date: d.date,
            isToday: d.isToday,
            plannedExercisesCount: planned.length,
            muscleGroups: dayMuscles,
          })

          dayBreakdown.push({
            dayName: d.dayName,
            shortLabel: DAY_SHORT_MAP[d.dayName] || d.label.slice(0, 1),
            label: d.label,
            date: d.date,
            isToday: d.isToday,
            status: d.isToday ? 'today_pending' : 'upcoming',
            plannedCount: planned.length,
            completedCount: 0,
            hasExtra: dayExtras.length > 0,
            muscleGroups: dayMuscles,
            workout: null,
          })
        } else {
          // Día pasado no completado o sesión de hoy desplazada a cola por desfase
          elapsedPlannedSessionsCount++
          dayMuscles.forEach(m => elapsedMusclesSet.add(m))
          missedExercisesCount += planned.length
          const missedNames = planned.map(e => getExName(e.exercise_id))
          const isDisplacedToday = Boolean(isCurrentWeek && d.isToday && d.isQueued)
          missedDays.push({
            dayName: d.dayName,
            label: d.label,
            date: d.date,
            isQueued: Boolean(d.isQueued),
            isDisplacedToday,
            missedExercisesCount: planned.length,
            missedExercisesNames: missedNames,
            muscleGroups: dayMuscles,
          })

          dayBreakdown.push({
            dayName: d.dayName,
            shortLabel: DAY_SHORT_MAP[d.dayName] || d.label.slice(0, 1),
            label: d.label,
            date: d.date,
            isToday: d.isToday,
            status: isCurrentWeek ? 'overdue' : 'missed',
            isQueued: Boolean(d.isQueued),
            isDisplacedToday,
            plannedCount: planned.length,
            completedCount: 0,
            hasExtra: dayExtras.length > 0,
            muscleGroups: dayMuscles,
            workout: null,
          })
        }
      } else {
        dayBreakdown.push({
          dayName: d.dayName,
          shortLabel: DAY_SHORT_MAP[d.dayName] || d.label.slice(0, 1),
          label: d.label,
          date: d.date,
          isToday: d.isToday,
          status: dayExtras.length > 0 ? 'extra' : 'rest',
          plannedCount: 0,
          completedCount: 0,
          hasExtra: dayExtras.length > 0,
          muscleGroups: [],
          workout: dayExtras[0] || null,
        })
      }
    }
  } else {
    const workoutsByDay = {}
    for (const w of workouts) {
      if (!w?.date) continue
      const dn = getDayOfWeek(new Date(w.date))
      if (!workoutsByDay[dn]) workoutsByDay[dn] = []
      workoutsByDay[dn].push(w)
    }

    const todayZero = new Date(referenceDate)
    todayZero.setHours(0, 0, 0, 0)

    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate)
      d.setDate(d.getDate() + i)
      d.setHours(0, 0, 0, 0)
      const dn = getDayOfWeek(d)
      const dayWs = workoutsByDay[dn] || []
      const hasRegular = dayWs.some(w => !isExtraWorkout(w))
      const hasExtra = dayWs.some(w => isExtraWorkout(w))
      const isToday = d.getTime() === todayZero.getTime()

      dayBreakdown.push({
        dayName: dn,
        shortLabel: DAY_SHORT_MAP[dn] || getDayLabel(dn).slice(0, 1),
        label: getDayLabel(dn),
        date: d,
        isToday,
        status: hasRegular ? 'completed' : hasExtra ? 'extra' : 'rest',
        plannedCount: 0,
        completedCount: dayWs.reduce((acc, w) => acc + (w.exercise_count || (w.exercises || []).length || 0), 0),
        hasExtra,
        muscleGroups: [],
        workout: dayWs[0] || null,
      })
    }
    completedSessionsCount = agg.regularCount
    completedExercisesCount = agg.loggedExercisesCount
  }

  const trainedMusclesSet = new Set(agg.musclesTrained.map(m => m.name))
  const referenceMusclesSet = isCurrentWeek ? elapsedMusclesSet : plannedMusclesSet
  const musclesMissed = [...referenceMusclesSet].filter(m => !trainedMusclesSet.has(m))
  const musclesUpcoming = isCurrentWeek
    ? [...plannedMusclesSet].filter(m => !trainedMusclesSet.has(m) && !musclesMissed.includes(m))
    : []

  const muscleCoveragePct = plannedMusclesSet.size > 0
    ? Math.round((([...plannedMusclesSet].filter(m => trainedMusclesSet.has(m)).length) / plannedMusclesSet.size) * 100)
    : (agg.musclesTrained.length > 0 ? 100 : 0)

  const hasRoutinePlan = plannedSessionsCount > 0
  const sessionAdherencePct = hasRoutinePlan
    ? Math.min(100, Math.round((completedSessionsCount / plannedSessionsCount) * 100))
    : (agg.totalWorkouts >= 4 ? 100 : agg.totalWorkouts === 3 ? 80 : agg.totalWorkouts === 2 ? 55 : agg.totalWorkouts === 1 ? 30 : 0)

  const exerciseAdherencePct = plannedExercisesCount > 0
    ? Math.min(100, Math.round((Math.min(completedExercisesCount, plannedExercisesCount) / plannedExercisesCount) * 100))
    : sessionAdherencePct

  // Cálculo de puntuación y tier adaptado a semana en curso vs semana finalizada
  let score = 0
  let tier = 'empty'

  if (isCurrentWeek) {
    // En la semana actual evaluamos el ritmo hasta hoy sin castigar por los días que aún no llegan
    if (hasRoutinePlan) {
      if (completedSessionsCount >= plannedSessionsCount) {
        score = 100
        tier = 'elite'
      } else if (elapsedPlannedSessionsCount === 0) {
        // Inicio de semana y aún no ha pasado ningún día de entreno vencido
        score = agg.totalWorkouts > 0 ? 90 : 75
        tier = agg.totalWorkouts > 0 ? 'good' : 'in_progress'
      } else {
        const pacePct = Math.min(100, Math.round((completedSessionsCount / elapsedPlannedSessionsCount) * 100))
        score = Math.min(100, Math.round(pacePct * 0.75 + sessionAdherencePct * 0.25 + Math.min(8, agg.extraCount * 4)))
        if (missedDays.length === 0) {
          tier = completedSessionsCount >= plannedSessionsCount ? 'elite' : 'good'
        } else if (completedSessionsCount > 0) {
          tier = pacePct >= 65 ? 'good' : 'partial'
        } else {
          tier = 'low'
        }
      }
    } else {
      score = sessionAdherencePct
      tier = agg.totalWorkouts >= 3 ? 'elite' : agg.totalWorkouts >= 1 ? 'good' : 'in_progress'
    }
  } else {
    // Semana finalizada
    if (agg.totalWorkouts === 0) {
      score = 0
      tier = 'empty'
    } else if (hasRoutinePlan) {
      const extraBonus = Math.min(8, agg.extraCount * 4)
      score = Math.min(
        100,
        Math.round(sessionAdherencePct * 0.6 + exerciseAdherencePct * 0.25 + muscleCoveragePct * 0.15 + extraBonus)
      )
      if (completedSessionsCount >= plannedSessionsCount && missedExercisesCount === 0) {
        score = Math.max(score, 96)
        if (agg.extraCount > 0 || (deltas.volumePct !== null && deltas.volumePct >= 0)) {
          score = 100
        }
      }
      tier = score >= 90 ? 'elite' : score >= 70 ? 'good' : score >= 45 ? 'partial' : 'low'
    } else {
      score = sessionAdherencePct
      tier = score >= 90 ? 'elite' : score >= 70 ? 'good' : score >= 45 ? 'partial' : 'low'
    }
  }

  const missedSessionsCount = missedDays.length

  const verdict = isCurrentWeek
    ? buildCurrentWeekVerdict({
        tier,
        hasRoutinePlan,
        completedSessionsCount,
        plannedSessionsCount,
        remainingSessionsCount,
        missedSessionsCount,
        missedExercisesCount,
        upcomingDays,
        agg,
      })
    : buildPastWeekVerdict({
        tier,
        hasRoutinePlan,
        completedSessionsCount,
        plannedSessionsCount,
        missedSessionsCount,
        missedExercisesCount,
        plannedExercisesCount,
        agg,
        deltas,
        musclesMissed,
      })

  const pillars = buildImpactPillars({
    isCurrentWeek,
    tier,
    hasRoutinePlan,
    sessionAdherencePct,
    muscleCoveragePct,
    missedSessionsCount,
    missedExercisesCount,
    remainingSessionsCount,
    musclesMissed,
    musclesUpcoming,
    agg,
    deltas,
  })

  return {
    weekOffset: safeOffset,
    isCurrentWeek,
    isPastWeek,
    weekTitle,
    rangeLabel,
    weekSpanLabel,
    startDate,
    endDate,
    targetRoutineName: targetRoutine?.name || null,
    hasRoutinePlan,
    score,
    tier,
    verdict,
    pillars,
    adherence: {
      completedSessionsCount,
      plannedSessionsCount,
      remainingSessionsCount,
      missedSessionsCount,
      sessionAdherencePct,
      completedExercisesCount,
      plannedExercisesCount,
      missedExercisesCount,
      remainingExercisesCount,
      exerciseAdherencePct,
      plannedSetsCount,
    },
    metrics: agg,
    prevMetrics: prevAgg,
    cardio: agg.cardio,
    prevCardio: prevAgg.cardio,
    exerciseProgression,
    deltas,
    musclesTrained: agg.musclesTrained,
    musclesMissed,
    musclesUpcoming,
    muscleCoveragePct,
    dayBreakdown,
    missedDays,
    upcomingDays,
    todayDisplacedSession: queueStatus?.todayDisplacedSession || null,
    todaySessionDayLabel: queueStatus?.todaySessionDay ? getDayLabel(queueStatus.todaySessionDay) : null,
  }
}

function buildCurrentWeekVerdict({
  tier,
  hasRoutinePlan,
  completedSessionsCount,
  plannedSessionsCount,
  remainingSessionsCount,
  missedSessionsCount,
  missedExercisesCount,
  upcomingDays,
  agg,
}) {
  if (hasRoutinePlan && completedSessionsCount >= plannedSessionsCount) {
    return {
      badge: 'SEMANA COMPLETADA · OBJETIVO CUMPLIDO',
      title: '¡Ya completaste toda tu rutina de esta semana!',
      summary: `Has cumplido las ${plannedSessionsCount} sesiones planificadas (${agg.totalSets} series y ${formatDuration(agg.totalDurationMin)} activos). Energía, capacidad y estímulo muscular al máximo.`,
      nextStep: 'Prioriza descanso, hidratación y sueño para asimilar todo el trabajo realizado.',
    }
  }

  if (!hasRoutinePlan) {
    if (agg.totalWorkouts === 0) {
      return {
        badge: 'SEMANA EN CURSO · LISTA PARA EMPEZAR',
        title: 'Tu semana está arrancando',
        summary: 'Aún no registras entrenamientos esta semana. Activa una rutina o registra tu primera sesión para empezar a sumar volumen.',
        nextStep: 'Selecciona una rutina activa para medir tu cumplimiento diario durante la semana.',
      }
    }
    return {
      badge: 'SEMANA EN CURSO · EN MOVIMIENTO',
      title: `Llevas ${agg.totalWorkouts} sesión${agg.totalWorkouts !== 1 ? 'es' : ''} esta semana`,
      summary: `Acumulas ${agg.totalSets} series completadas y ${formatDuration(agg.totalDurationMin)} de entrenamiento activo en lo que va de semana.`,
      nextStep: 'Mantén la constancia el resto de la semana para superar tu marca anterior.',
    }
  }

  const todayPending = upcomingDays.find(d => d.isToday)

  if (missedSessionsCount === 0) {
    if (completedSessionsCount === 0) {
      return {
        badge: 'SEMANA EN CURSO · AL DÍA',
        title: todayPending ? 'Hoy toca entrenar — semana lista' : 'Semana en marcha y al día',
        summary: `Tienes ${plannedSessionsCount} sesiones programadas esta semana (${remainingSessionsCount} por delante). Aún no tienes ningún día atrasado.`,
        nextStep: todayPending
          ? `Completa hoy tu sesión de ${todayPending.label} (${todayPending.plannedExercisesCount} ejercicios) para arrancar con fuerza.`
          : 'Prepárate para tu próxima sesión programada y mantén el plan al 100%.',
      }
    }
    return {
      badge: 'SEMANA EN CURSO · RITMO PERFECTO',
      title: `Vas al día: ${completedSessionsCount} de ${plannedSessionsCount} sesiones hechas`,
      summary: `Llevas cero sesiones atrasadas y ${agg.totalSets} series acumuladas. Te quedan ${remainingSessionsCount} sesión${remainingSessionsCount !== 1 ? 'es' : ''} para completar el 100% de la semana.`,
      nextStep: todayPending
        ? `Hoy tienes ${todayPending.plannedExercisesCount} ejercicios programados para seguir con racha perfecta.`
        : 'Sigue así: mantén el ritmo en los días restantes para cerrar una semana redonda.',
    }
  }

  if (completedSessionsCount > 0) {
    return {
      badge: 'SEMANA EN CURSO · CON SESIONES PENDIENTES',
      title: `Llevas ${completedSessionsCount} de ${plannedSessionsCount} sesiones (${missedSessionsCount} atrasada${missedSessionsCount > 1 ? 's' : ''})`,
      summary: `Dejaste pasar ${missedSessionsCount} día${missedSessionsCount > 1 ? 's' : ''} (${missedExercisesCount} ejerc.), pero aún estás a tiempo de recuperarlos antes del domingo.`,
      nextStep: 'Aprovecha los días que quedan esta semana para recuperar tu sesión en cola desde Training.',
    }
  }

  return {
    badge: 'SEMANA EN CURSO · ARRANQUE PENDIENTE',
    title: `Aún no entrenas esta semana (${missedSessionsCount} día${missedSessionsCount > 1 ? 's' : ''} atrasado${missedSessionsCount > 1 ? 's' : ''})`,
    summary: `Ya pasaron ${missedSessionsCount} de tus ${plannedSessionsCount} sesiones sin registrar (${missedExercisesCount} ejerc. pendientes). Todavía puedes remontar la semana.`,
    nextStep: 'Entrena hoy mismo para cortar la inercia y salvar el estímulo muscular de la semana.',
  }
}

function buildPastWeekVerdict({
  tier,
  hasRoutinePlan,
  completedSessionsCount,
  plannedSessionsCount,
  missedSessionsCount,
  missedExercisesCount,
  plannedExercisesCount,
  agg,
  deltas,
  musclesMissed,
}) {
  if (tier === 'elite') {
    return {
      badge: 'SEMANA COMPLETADA · NIVEL EN ALZA',
      title: '¡Excelente semana! Cumpliste tu rutina',
      summary: hasRoutinePlan
        ? `Completaste ${completedSessionsCount} de ${plannedSessionsCount} sesiones planificadas${agg.extraCount > 0 ? ` más ${agg.extraCount} actividad${agg.extraCount > 1 ? 'es' : ''} extra` : ''}. Consolidaste energía, capacidad de trabajo y estímulo muscular constante.`
        : `Cerraste una semana sobresaliente con ${agg.totalWorkouts} sesiones y ${agg.totalSets} series completadas. Tu energía, capacidad y nivel subieron.`,
      nextStep: 'Mantén esta inercia y busca una ligera sobrecarga progresiva en tus ejercicios principales.',
    }
  }

  if (tier === 'good') {
    const missingText = missedSessionsCount > 0
      ? `Solo te faltó ${missedSessionsCount} sesión${missedSessionsCount > 1 ? 'es' : ''} (${missedExercisesCount} ejerc.) para el 100%.`
      : 'Cumpliste casi todo el volumen planificado.'
    return {
      badge: 'BUEN RENDIMIENTO · PROGRESO SÓLIDO',
      title: 'Buena semana, muy cerca del 100%',
      summary: hasRoutinePlan
        ? `Entrenaste ${completedSessionsCount} de ${plannedSessionsCount} días de tu rutina. ${missingText} Tu capacidad y estímulo muscular se mantuvieron firmes.`
        : `Registraste ${agg.totalWorkouts} entrenamientos y ${agg.totalSets} series. Buen ritmo general con margen para dar un paso más.`,
      nextStep: missedDaysNextStep(musclesMissed, 'Apunta a completar todas las sesiones en la semana actual.'),
    }
  }

  if (tier === 'partial') {
    return {
      badge: 'RUTINA INCOMPLETA · RITMO IRREGULAR',
      title: 'No cumpliste la rutina esta semana',
      summary: hasRoutinePlan
        ? `Solo entrenaste ${completedSessionsCount} de ${plannedSessionsCount} días planificados y te faltaron ${missedExercisesCount} ejercicio${missedExercisesCount !== 1 ? 's' : ''}. Mantuviste algo de actividad, pero el estímulo semanal quedó corto.`
        : `Solo acumulaste ${agg.totalWorkouts} sesión${agg.totalWorkouts !== 1 ? 'es' : ''} (${agg.totalSets} series). Faltó continuidad para sostener el progreso.`,
      nextStep: missedDaysNextStep(musclesMissed, 'Retoma el ritmo priorizando constancia antes que intensidad máxima.'),
    }
  }

  if (tier === 'low') {
    const dropDetail = deltas.hasPrevData && deltas.volumePct !== null && deltas.volumePct < 0
      ? ` Tu volumen cayó un ${Math.abs(deltas.volumePct)}% respecto a la semana previa.`
      : ''
    return {
      badge: 'NIVEL EN BAJA · BAJA ADHERENCIA',
      title: 'Bajaste tu nivel esta semana',
      summary: hasRoutinePlan
        ? `Entrenaste solo ${completedSessionsCount} de ${plannedSessionsCount} días y quedaron ${missedExercisesCount} ejercicio${missedExercisesCount !== 1 ? 's' : ''} sin hacer.${dropDetail} Con tan poco estímulo baja tu capacidad y el ritmo de musculación.`
        : `Actividad muy baja: apenas ${agg.totalWorkouts} entrenamiento y ${agg.totalDurationMin} min activos.${dropDetail}`,
      nextStep: 'Semana cerrada. Enfócate en cumplir tus sesiones de la semana actual sin fallar.',
    }
  }

  return {
    badge: 'SEMANA SIN ENTRENOS · CERRADA',
    title: 'Sin entrenamientos registrados',
    summary: hasRoutinePlan
      ? `No completaste ninguna de las ${plannedSessionsCount} sesiones programadas (${plannedExercisesCount} ejercicios faltantes). Bajaste el ritmo esa semana, pero ya quedó atrás.`
      : 'No registraste entrenamientos ni actividades extra durante esa semana.',
    nextStep: 'Lo pasado ya cerró. Enfócate en la semana actual para reactivar tu racha.',
  }
}

function missedDaysNextStep(musclesMissed, fallback) {
  if (musclesMissed && musclesMissed.length > 0) {
    const list = musclesMissed.slice(0, 3).join(', ')
    return `Prioriza ${list}, que se quedaron sin estímulo en esa semana.`
  }
  return fallback
}

function buildImpactPillars({
  isCurrentWeek,
  tier,
  hasRoutinePlan,
  sessionAdherencePct,
  muscleCoveragePct,
  missedSessionsCount,
  missedExercisesCount,
  remainingSessionsCount,
  musclesMissed,
  musclesUpcoming,
  agg,
  deltas,
}) {
  const activeMin = agg.totalDurationMin
  const cardioMin = agg.cardio?.totalMinutes || 0
  const cardioDist = agg.cardio?.totalDistanceKm || 0

  if (isCurrentWeek) {
    const energiaStatus = activeMin >= 90 ? 'up' : activeMin > 0 || missedSessionsCount === 0 ? 'stable' : 'down'
    const energiaLabel = activeMin >= 90 ? 'En alza' : activeMin > 0 ? 'Activa' : missedSessionsCount === 0 ? 'Por iniciar' : 'Baja'
    const energiaDetail = activeMin > 0
      ? `${activeMin} min · ${agg.totalCalories} kcal${cardioMin > 0 ? ` (${cardioMin}m cardio)` : ''}`
      : 'Aún sin minutos activos'

    const hasStrongCap = agg.totalSets >= 25 || (agg.totalSets >= 12 && cardioMin >= 60) || cardioMin >= 120
    const hasSomeCap = agg.totalSets > 0 || cardioMin > 0
    const capStatus = hasStrongCap ? 'up' : hasSomeCap || missedSessionsCount === 0 ? 'stable' : 'down'
    const capLabel = hasStrongCap ? 'Sólida' : hasSomeCap ? 'Sumando' : 'Pendiente'
    const capDetail = agg.totalSets > 0
      ? `${agg.totalSets} series · ${agg.totalVolumeKg.toLocaleString('es-ES')} kg${cardioMin > 0 ? ` + ${cardioMin}m cardio` : ''}`
      : cardioMin > 0
        ? `${cardioMin} min cardio/extra${cardioDist > 0 ? ` · ${cardioDist} km` : ''}`
        : '0 series registradas aún'

    const muscStatus = agg.musclesTrained.length >= 3 ? 'up' : agg.musclesTrained.length > 0 || missedSessionsCount === 0 ? 'stable' : 'down'
    const muscLabel = agg.musclesTrained.length >= 3 ? 'En marcha' : agg.musclesTrained.length > 0 ? 'Parcial' : 'Por trabajar'
    const muscDetail = agg.musclesTrained.length > 0
      ? `${agg.musclesTrained.length} grupos trabajados`
      : musclesUpcoming.length > 0
        ? `Próximos: ${musclesUpcoming.slice(0, 2).join(', ')}`
        : 'Sin grupos registrados'

    const nivelStatus = missedSessionsCount === 0 && agg.totalWorkouts > 0 ? 'up' : missedSessionsCount === 0 ? 'stable' : 'down'
    const nivelLabel = missedSessionsCount === 0 && agg.totalWorkouts > 0
      ? 'Al día'
      : missedSessionsCount === 0
        ? 'En orden'
        : `${missedSessionsCount} atrasada${missedSessionsCount > 1 ? 's' : ''}`
    const nivelDetail = hasRoutinePlan
      ? `Quedan ${remainingSessionsCount} sesión${remainingSessionsCount !== 1 ? 'es' : ''} esta sem.`
      : `${agg.totalWorkouts} entrenos hechos`

    return [
      { key: 'energia', label: 'Energía', status: energiaStatus, statusLabel: energiaLabel, detail: energiaDetail },
      { key: 'capacidad', label: 'Capacidad', status: capStatus, statusLabel: capLabel, detail: capDetail },
      { key: 'musculacion', label: 'Musculación', status: muscStatus, statusLabel: muscLabel, detail: muscDetail },
      { key: 'nivel', label: 'Ritmo semanal', status: nivelStatus, statusLabel: nivelLabel, detail: nivelDetail },
    ]
  }

  // Semana finalizada
  let energiaStatus = 'down'
  let energiaLabel = 'En baja'
  let energiaDetail = 'Poca activación semanal'
  if (tier === 'elite' || (activeMin >= 150 && (sessionAdherencePct >= 75 || cardioMin >= 120))) {
    energiaStatus = 'up'
    energiaLabel = 'En alza'
    energiaDetail = `${activeMin} min activos · ${agg.totalCalories} kcal`
  } else if (tier === 'good' || activeMin >= 90) {
    energiaStatus = 'stable'
    energiaLabel = 'Estable'
    energiaDetail = `${activeMin} min activos esa semana`
  } else if (activeMin > 0) {
    energiaStatus = 'down'
    energiaLabel = 'En baja'
    energiaDetail = `Solo ${activeMin} min de actividad`
  }

  let capStatus = 'down'
  let capLabel = 'En baja'
  let capDetail = 'Sin estímulo suficiente'
  const cardioImproved = deltas.cardioMinutesPct !== null && deltas.cardioMinutesPct >= 10 && cardioMin >= 60
  if (tier === 'elite' || (deltas.volumePct !== null && deltas.volumePct >= 5 && sessionAdherencePct >= 70) || cardioImproved) {
    capStatus = 'up'
    capLabel = 'Aumento'
    capDetail = deltas.volumePct !== null && deltas.volumePct > 0
      ? `+${deltas.volumePct}% volumen vs sem. ant.`
      : cardioImproved
        ? `+${deltas.cardioMinutesPct}% tiempo cardio/extra`
        : `${agg.totalSets} series · ${cardioMin}m cardio`
  } else if (tier === 'good' || (sessionAdherencePct >= 60 && agg.totalSets >= 20) || cardioMin >= 90) {
    capStatus = 'stable'
    capLabel = 'Mantenida'
    capDetail = agg.totalSets > 0
      ? `${agg.totalSets} series · ${agg.totalVolumeKg.toLocaleString('es-ES')} kg`
      : `${cardioMin} min cardio/extra${cardioDist > 0 ? ` · ${cardioDist} km` : ''}`
  } else if (agg.totalSets > 0 || cardioMin > 0) {
    capStatus = 'down'
    capLabel = 'Reducción'
    capDetail = deltas.volumePct !== null && deltas.volumePct < 0
      ? `${deltas.volumePct}% volumen vs sem. ant.`
      : agg.totalSets > 0
        ? `${agg.totalSets} series (bajo volumen)`
        : `Solo ${cardioMin} min cardio/extra`
  }

  let muscStatus = 'down'
  let muscLabel = 'Insuficiente'
  let muscDetail = 'Sin estímulo muscular'
  if (tier === 'elite' && muscleCoveragePct >= 85) {
    muscStatus = 'up'
    muscLabel = 'Óptima'
    muscDetail = `${agg.musclesTrained.length} grupos estimulados`
  } else if (muscleCoveragePct >= 65 && agg.regularCount >= 2) {
    muscStatus = 'stable'
    muscLabel = 'Parcial'
    muscDetail = musclesMissed.length > 0
      ? `Faltó: ${musclesMissed.slice(0, 2).join(', ')}`
      : `${agg.musclesTrained.length} grupos trabajados`
  } else if (agg.musclesTrained.length > 0) {
    muscStatus = 'down'
    muscLabel = 'Incompleta'
    muscDetail = musclesMissed.length > 0
      ? `Sin estimular: ${musclesMissed.slice(0, 2).join(', ')}`
      : `Solo ${agg.musclesTrained.length} grupo${agg.musclesTrained.length > 1 ? 's' : ''}`
  }

  let nivelStatus = 'down'
  let nivelLabel = 'Bajaste nivel'
  let nivelDetail = hasRoutinePlan ? `${missedExercisesCount} ejerc. faltantes` : 'Sin continuidad'
  if (tier === 'elite') {
    nivelStatus = 'up'
    nivelLabel = 'Subiste nivel'
    nivelDetail = 'Rutina cumplida al máximo'
  } else if (tier === 'good') {
    nivelStatus = 'up'
    nivelLabel = 'Buen nivel'
    nivelDetail = missedSessionsCount > 0 ? `Faltó ${missedSessionsCount} sesión` : 'Ritmo sostenido'
  } else if (tier === 'partial') {
    nivelStatus = 'stable'
    nivelLabel = 'Irregular'
    nivelDetail = `${sessionAdherencePct}% de adherencia`
  }

  return [
    { key: 'energia', label: 'Energía', status: energiaStatus, statusLabel: energiaLabel, detail: energiaDetail },
    { key: 'capacidad', label: 'Capacidad', status: capStatus, statusLabel: capLabel, detail: capDetail },
    { key: 'musculacion', label: 'Musculación', status: muscStatus, statusLabel: muscLabel, detail: muscDetail },
    { key: 'nivel', label: 'Nivel semanal', status: nivelStatus, statusLabel: nivelLabel, detail: nivelDetail },
  ]
}

export function getWeeklySummaryFingerprint(summary) {
  if (!summary) return 'empty'
  const startKey = summary.startDate ? new Date(summary.startDate).toISOString().slice(0, 10) : 'na'
  const m = summary.metrics || {}
  const c = summary.cardio || {}
  const a = summary.adherence || {}
  return [
    'v3',
    startKey,
    summary.isCurrentWeek ? 'cur' : 'past',
    m.totalWorkouts || 0,
    m.regularCount || 0,
    m.extraCount || 0,
    m.totalSets || 0,
    m.totalVolumeKg || 0,
    m.totalDurationMin || 0,
    m.totalCalories || 0,
    c.sessionsCount || 0,
    c.totalMinutes || 0,
    c.totalDistanceKm || 0,
    a.completedSessionsCount || 0,
    a.missedSessionsCount || 0,
    summary.isCurrentWeek ? (summary.todayDisplacedSession?.dayName || '') : 'closed',
  ].join('|')
}

function computeBiomechanicalBalance(musclesTrained = []) {
  const buckets = { empuje: 0, traccion: 0, piernas: 0, core: 0 }
  for (const m of musclesTrained) {
    if (!m || m.isCardio) continue
    const name = String(m.name || '').toLowerCase()
    const sets = Number(m.sets) || 0
    if (/pecho|hombro|tr[ií]cep/.test(name)) buckets.empuje += sets
    else if (/espalda|b[ií]cep|trapecio|antebrazo/.test(name)) buckets.traccion += sets
    else if (/pierna|gl[uú]teo|gemelo|cu[aá]dricep|isquio/.test(name)) buckets.piernas += sets
    else if (/abdom|core/.test(name)) buckets.core += sets
  }
  const total = buckets.empuje + buckets.traccion + buckets.piernas + buckets.core
  if (total === 0) return null
  return {
    empujeSets: buckets.empuje,
    traccionSets: buckets.traccion,
    piernasSets: buckets.piernas,
    coreSets: buckets.core,
    pushPullRatio: buckets.traccion > 0 ? Math.round((buckets.empuje / buckets.traccion) * 100) / 100 : null,
  }
}

export function buildWeeklyAnalysisPayload(summary) {
  if (!summary) return null
  const m = summary.metrics || {}
  const c = summary.cardio || {}
  const pc = summary.prevCardio || {}
  const pm = summary.prevMetrics || {}

  const strengthMinutes = Math.max(0, (m.totalDurationMin || 0) - (c.totalMinutes || 0))
  const volumePerMinKg = strengthMinutes > 0 && m.totalVolumeKg > 0
    ? Math.round(m.totalVolumeKg / strengthMinutes)
    : null
  const avgSetsPerSession = m.regularCount > 0 && m.totalSets > 0
    ? Math.round((m.totalSets / m.regularCount) * 10) / 10
    : null

  const scheduleContext = summary.isCurrentWeek
    ? {
        weekStatus: 'IN_PROGRESS',
        todayCompletedSessionDay: summary.todaySessionDayLabel || null,
        todayDisplacedSession: summary.todayDisplacedSession
          ? {
              label: summary.todayDisplacedSession.label,
              exerciseCount: summary.todayDisplacedSession.exerciseCount,
            }
          : null,
        queuedOrOverdueDays: (summary.missedDays || []).map(d => ({
          label: d.label,
          isQueued: Boolean(d.isQueued),
          isDisplacedToday: Boolean(d.isDisplacedToday),
          missedExercisesCount: d.missedExercisesCount,
          muscleGroups: d.muscleGroups,
        })),
        upcomingDays: (summary.upcomingDays || []).map(d => ({
          label: d.label,
          isToday: d.isToday,
          plannedExercisesCount: d.plannedExercisesCount,
          muscleGroups: d.muscleGroups,
        })),
      }
    : {
        weekStatus: 'CLOSED_PAST_WEEK',
        missedSessionsInClosedWeek: (summary.missedDays || []).map(d => ({
          label: d.label,
          missedExercisesCount: d.missedExercisesCount,
          muscleGroups: d.muscleGroups,
        })),
        queuedOrOverdueDays: [],
        upcomingDays: [],
      }

  return {
    weekSpanLabel: summary.weekSpanLabel,
    weekTitle: summary.weekTitle,
    weekStartISO: summary.startDate ? new Date(summary.startDate).toISOString().slice(0, 10) : null,
    weekEndISO: summary.endDate ? new Date(summary.endDate).toISOString().slice(0, 10) : null,
    isCurrentWeek: summary.isCurrentWeek,
    targetRoutineName: summary.targetRoutineName,
    hasRoutinePlan: summary.hasRoutinePlan,
    score: summary.score,
    tier: summary.tier,
    adherence: summary.adherence,
    scheduleContext,
    totals: {
      totalWorkouts: m.totalWorkouts,
      regularCount: m.regularCount,
      extraCount: m.extraCount,
      totalSets: m.totalSets,
      totalVolumeKg: m.totalVolumeKg,
      totalDurationMin: m.totalDurationMin,
      totalCalories: m.totalCalories,
      avgRpe: m.avgRpe,
      volumePerMinKg,
      avgSetsPerSession,
    },
    biomechanicalBalance: computeBiomechanicalBalance(summary.musclesTrained),
    prevTotals: summary.deltas?.hasPrevData
      ? {
          totalWorkouts: pm.totalWorkouts,
          totalSets: pm.totalSets,
          totalVolumeKg: pm.totalVolumeKg,
          totalDurationMin: pm.totalDurationMin,
          totalCalories: pm.totalCalories,
          cardioMinutes: pc.totalMinutes || 0,
          cardioDistanceKm: pc.totalDistanceKm || 0,
          cardioSessions: pc.sessionsCount || 0,
        }
      : null,
    deltas: summary.deltas,
    musclesTrained: (summary.musclesTrained || []).map(x => ({
      name: x.name,
      sets: x.sets,
      volumeKg: x.volumeKg,
      cardioMinutes: x.cardioMinutes || 0,
    })),
    musclesMissed: summary.musclesMissed || [],
    musclesUpcoming: summary.musclesUpcoming || [],
    strengthExercises: (summary.exerciseProgression || []).slice(0, 14).map(e => ({
      name: e.name,
      muscleGroup: e.muscleGroup,
      sets: e.sets,
      maxWeightKg: e.maxWeightKg,
      volumeKg: e.volumeKg,
      avgRpe: e.avgRpe,
      prevMaxWeightKg: e.prevMaxWeightKg,
      weightDiffKg: e.weightDiffKg,
      volumeDiffPct: e.volumeDiffPct,
    })),
    cardioAndExtras: {
      sessionsCount: c.sessionsCount || 0,
      extraWorkoutsCount: c.extraWorkoutsCount || 0,
      routineCardioCount: c.routineCardioCount || 0,
      totalMinutes: c.totalMinutes || 0,
      totalDistanceKm: c.totalDistanceKm || 0,
      totalCalories: c.totalCalories || 0,
      avgSpeedKmh: c.avgSpeedKmh,
      avgPaceFormatted: c.avgPaceFormatted,
      byActivity: (c.byActivity || []).map(a => ({
        type: a.type,
        label: a.label,
        count: a.count,
        minutes: a.minutes,
        distanceKm: a.distanceKm,
        calories: a.calories,
        avgSpeedKmh: a.avgSpeedKmh,
        avgPaceFormatted: a.avgPaceFormatted,
        dominantIntensity: a.dominantIntensityLabel,
      })),
      entries: (c.entries || []).slice(0, 12).map(e => ({
        title: e.title,
        activityType: e.activityType,
        minutes: e.minutes,
        distanceKm: e.distanceKm,
        speedKmh: e.speedKmh,
        paceFormatted: e.paceFormatted,
        intensity: e.intensityLabel,
        calories: e.calories,
        source: e.source,
      })),
    },
  }
}

export function buildCoachWeeklyPrompt(summary, customQuestion = '') {
  if (!summary) return customQuestion || 'Analiza mi resumen semanal.'
  const {
    weekSpanLabel,
    isCurrentWeek,
    targetRoutineName,
    score,
    adherence,
    metrics,
    cardio,
    deltas,
    musclesTrained,
    musclesMissed,
    missedDays,
  } = summary

  const lines = [
    `Quiero que analices mi resumen de la **${weekSpanLabel}** (${isCurrentWeek ? 'semana actual en curso' : 'semana finalizada'}).`,
  ]

  if (targetRoutineName) {
    lines.push(`- Rutina: ${targetRoutineName}`)
  }
  if (summary.hasRoutinePlan) {
    lines.push(
      `- Cumplimiento: ${adherence.completedSessionsCount}/${adherence.plannedSessionsCount} sesiones completadas` +
      (adherence.missedExercisesCount > 0 ? `, ${adherence.missedExercisesCount} ejercicios no realizados` : '') +
      (isCurrentWeek && adherence.remainingSessionsCount > 0 ? `, quedan ${adherence.remainingSessionsCount} sesiones por delante` : '') +
      ` (puntuación ${score}/100).`
    )
  } else {
    lines.push(`- Sesiones realizadas: ${metrics.totalWorkouts} (puntuación ${score}/100).`)
  }

  lines.push(
    `- Carga total: ${metrics.totalSets} series, ${metrics.totalVolumeKg.toLocaleString('es-ES')} kg de volumen, ${formatDuration(metrics.totalDurationMin)} activos, ~${metrics.totalCalories} kcal.`
  )

  if (cardio && cardio.sessionsCount > 0) {
    const acts = (cardio.byActivity || [])
      .map(a => `${a.label}: ${a.minutes}m${a.distanceKm > 0 ? ` (${a.distanceKm} km${a.avgPaceFormatted ? `, ${a.avgPaceFormatted}` : ''})` : ''}`)
      .join(' · ')
    lines.push(
      `- Cardio y actividades extra: ${cardio.sessionsCount} sesión${cardio.sessionsCount !== 1 ? 'es' : ''}, ${cardio.totalMinutes} min` +
      (cardio.totalDistanceKm > 0 ? `, ${cardio.totalDistanceKm} km` : '') +
      `, ~${cardio.totalCalories} kcal${acts ? ` [${acts}]` : ''}.`
    )
  }

  if (deltas.hasPrevData && deltas.volumePct !== null) {
    lines.push(`- Comparativa vs semana previa: ${deltas.volumePct >= 0 ? '+' : ''}${deltas.volumePct}% en volumen.`)
  }
  if (deltas.hasPrevData && deltas.cardioMinutesDiff !== null && (cardio?.totalMinutes > 0 || deltas.cardioMinutesDiff !== 0)) {
    lines.push(`- Comparativa cardio/extra vs semana previa: ${deltas.cardioMinutesDiff >= 0 ? '+' : ''}${deltas.cardioMinutesDiff} min${deltas.cardioDistanceDiffKm ? ` (${deltas.cardioDistanceDiffKm >= 0 ? '+' : ''}${deltas.cardioDistanceDiffKm} km)` : ''}.`)
  }
  if (musclesTrained.length > 0) {
    lines.push(`- Músculos trabajados: ${musclesTrained.map(m => m.isCardio ? `${m.name} (${m.cardioMinutes}m)` : `${m.name} (${m.sets}s)`).join(', ')}.`)
  }
  if (musclesMissed.length > 0) {
    lines.push(`- Músculos sin estímulo: ${musclesMissed.join(', ')}.`)
  }
  if (missedDays.length > 0) {
    lines.push(`- Días no realizados: ${missedDays.map(d => `${d.label} (${d.missedExercisesCount} ejerc.)`).join(', ')}.`)
  }

  if (customQuestion) {
    lines.push(`\nMi consulta específica: ${customQuestion}`)
  } else if (isCurrentWeek) {
    lines.push('\nDame feedback directo sobre cómo voy esta semana y cómo optimizar los días que me quedan.')
  } else {
    lines.push('\nDame una evaluación honesta de cómo estuvo esa semana y qué ajustes concretos me recomiendas para esta semana.')
  }

  return lines.join('\n')
}
