// lib/weeklySummary.js
// Cálculo integral del resumen semanal (tanto para la semana actual en curso como para semanas finalizadas):
// adherencia, ejercicios faltantes/restantes, carga de trabajo, grupos musculares, comparativa semanal,
// evaluación de impacto y generación de contexto para FitCoach IA.

import { getWeekRange, formatDuration } from '@/services/workouts'
import { getWorkoutCalories, isExtraWorkout, DEFAULT_WEIGHT_KG } from '@/lib/calories'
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

  for (const w of list) {
    if (!w) continue
    const extra = isExtraWorkout(w)
    if (extra) extraCount++
    else regularCount++

    totalDurationMin += parseInt(w.duration_minutes) || 0
    totalCalories += getWorkoutCalories(w, userWeightKg) || 0

    const wExercises = w.exercises || w.workout_exercises || []
    if (wExercises.length > 0) {
      loggedExercisesCount += wExercises.length
      for (const we of wExercises) {
        const sets = we.sets || we.workout_sets || []
        const catalogEx = we.exercise || exById.get(parseInt(we.exercise_id))
        const muscleGroup = catalogEx?.muscle_group || ''

        let exSetsCount = 0
        let exVol = 0

        for (const s of sets) {
          exSetsCount++
          const reps = parseInt(s.reps) || 0
          const weight = parseFloat(s.weight) || 0
          if (reps > 0 && weight > 0) {
            exVol += reps * weight
          }
          const rpe = parseFloat(s.rpe)
          if (!isNaN(rpe) && rpe > 0) {
            rpeSum += rpe
            rpeCount++
          }
        }

        totalSets += exSetsCount
        totalVolumeKg += exVol

        if (muscleGroup) {
          if (!muscleStats[muscleGroup]) {
            muscleStats[muscleGroup] = { name: muscleGroup, sets: 0, volumeKg: 0 }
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
    .sort((a, b) => b.sets - a.sets || b.volumeKg - a.volumeKg)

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

  const deltas = {
    hasPrevData,
    sessionsDiff: hasPrevData ? agg.totalWorkouts - prevAgg.totalWorkouts : null,
    setsPct: hasPrevData ? pctChange(agg.totalSets, prevAgg.totalSets) : null,
    volumePct: hasPrevData ? pctChange(agg.totalVolumeKg, prevAgg.totalVolumeKg) : null,
    durationDiff: hasPrevData ? agg.totalDurationMin - prevAgg.totalDurationMin : null,
    caloriesPct: hasPrevData ? pctChange(agg.totalCalories, prevAgg.totalCalories) : null,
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
        } else if (isCurrentWeek && (d.isToday || d.isFuture)) {
          // Día de hoy aún pendiente o día futuro de la semana actual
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
          // Día pasado no completado (en semana cerrada = faltante definitivo; en semana actual = atrasado)
          elapsedPlannedSessionsCount++
          dayMuscles.forEach(m => elapsedMusclesSet.add(m))
          missedExercisesCount += planned.length
          const missedNames = planned.map(e => getExName(e.exercise_id))
          missedDays.push({
            dayName: d.dayName,
            label: d.label,
            date: d.date,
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
    deltas,
    musclesTrained: agg.musclesTrained,
    musclesMissed,
    musclesUpcoming,
    muscleCoveragePct,
    dayBreakdown,
    missedDays,
    upcomingDays,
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

  if (isCurrentWeek) {
    const energiaStatus = activeMin >= 90 ? 'up' : activeMin > 0 || missedSessionsCount === 0 ? 'stable' : 'down'
    const energiaLabel = activeMin >= 90 ? 'En alza' : activeMin > 0 ? 'Activa' : missedSessionsCount === 0 ? 'Por iniciar' : 'Baja'
    const energiaDetail = activeMin > 0 ? `${activeMin} min · ${agg.totalCalories} kcal` : 'Aún sin minutos activos'

    const capStatus = agg.totalSets >= 25 ? 'up' : agg.totalSets > 0 || missedSessionsCount === 0 ? 'stable' : 'down'
    const capLabel = agg.totalSets >= 25 ? 'Sólida' : agg.totalSets > 0 ? 'Sumando' : 'Pendiente'
    const capDetail = agg.totalSets > 0
      ? `${agg.totalSets} series · ${agg.totalVolumeKg.toLocaleString('es-ES')} kg`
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
  if (tier === 'elite' || (activeMin >= 150 && sessionAdherencePct >= 75)) {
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
  if (tier === 'elite' || (deltas.volumePct !== null && deltas.volumePct >= 5 && sessionAdherencePct >= 70)) {
    capStatus = 'up'
    capLabel = 'Aumento'
    capDetail = deltas.volumePct !== null && deltas.volumePct > 0
      ? `+${deltas.volumePct}% volumen vs sem. ant.`
      : `${agg.totalSets} series completadas`
  } else if (tier === 'good' || (sessionAdherencePct >= 60 && agg.totalSets >= 20)) {
    capStatus = 'stable'
    capLabel = 'Mantenida'
    capDetail = `${agg.totalSets} series · ${agg.totalVolumeKg.toLocaleString('es-ES')} kg`
  } else if (agg.totalSets > 0) {
    capStatus = 'down'
    capLabel = 'Reducción'
    capDetail = deltas.volumePct !== null && deltas.volumePct < 0
      ? `${deltas.volumePct}% volumen vs sem. ant.`
      : `${agg.totalSets} series (bajo volumen)`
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

export function buildCoachWeeklyPrompt(summary, customQuestion = '') {
  if (!summary) return customQuestion || 'Analiza mi resumen semanal.'
  const {
    weekSpanLabel,
    isCurrentWeek,
    targetRoutineName,
    score,
    adherence,
    metrics,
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

  if (deltas.hasPrevData && deltas.volumePct !== null) {
    lines.push(`- Comparativa vs semana previa: ${deltas.volumePct >= 0 ? '+' : ''}${deltas.volumePct}% en volumen.`)
  }
  if (musclesTrained.length > 0) {
    lines.push(`- Músculos trabajados: ${musclesTrained.map(m => `${m.name} (${m.sets}s)`).join(', ')}.`)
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
