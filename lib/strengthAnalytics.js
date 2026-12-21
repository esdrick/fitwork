/**
 * FitWork — Strength & Weight Progression Analytics Engine
 * Computes GitHub-style activity heatmap data, per-exercise weight progression,
 * estimated 1RM (Epley), strength flow trends, tonnage, and personal records.
 */

export const PERIOD_OPTIONS = [
  { id: '1m', label: '1M', days: 30 },
  { id: '3m', label: '3M', days: 90 },
  { id: '6m', label: '6M', days: 180 },
  { id: 'all', label: 'Todo', days: null },
]

/**
 * Local YYYY-MM-DD key without UTC shift bugs.
 */
export function toLocalDateKey(input) {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Epley 1RM estimation.
 * For 1 rep returns exact weight; caps reps at 15 to avoid inflated estimates on endurance sets.
 */
export function estimate1RM(weight, reps) {
  const w = parseFloat(weight) || 0
  const r = parseInt(reps, 10) || 0
  if (w <= 0 || r <= 0) return 0
  if (r === 1) return Math.round(w * 10) / 10
  const cappedReps = Math.min(r, 15)
  return Math.round(w * (1 + cappedReps / 30) * 10) / 10
}

/**
 * Builds a GitHub-style activity heatmap matrix (weeks x 7 days, Monday -> Sunday).
 * Returns columns (oldest week on left, current week on right), plus streak & weekly count.
 */
export function buildWorkoutHeatmap(workouts = [], { weeks = 8, weeklyTarget = 5 } = {}) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayKey = toLocalDateKey(today)

  // Map workouts by local date key
  const byDate = {}
  for (const w of workouts || []) {
    const key = toLocalDateKey(w.date)
    if (!key) continue
    if (!byDate[key]) {
      byDate[key] = {
        dateKey: key,
        count: 0,
        totalSets: 0,
        totalMinutes: 0,
        totalVolume: 0,
        workouts: [],
      }
    }
    let sessionVol = 0
    let sessionSets = w.total_sets || 0
    if (Array.isArray(w.exercises)) {
      let computedSets = 0
      for (const ex of w.exercises) {
        for (const s of ex.sets || []) {
          computedSets += 1
          const wt = parseFloat(s.weight) || 0
          const rp = parseInt(s.reps, 10) || 0
          sessionVol += wt * rp
        }
      }
      if (computedSets > sessionSets) sessionSets = computedSets
    }
    byDate[key].count += 1
    byDate[key].totalSets += sessionSets
    byDate[key].totalMinutes += Number(w.duration_minutes) || 0
    byDate[key].totalVolume += Math.round(sessionVol)
    byDate[key].workouts.push(w)
  }

  // Compute Monday of the current week
  const dayOfWeek = today.getDay() // 0 Sun .. 6 Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const currentWeekMonday = new Date(today)
  currentWeekMonday.setDate(today.getDate() + mondayOffset)
  currentWeekMonday.setHours(0, 0, 0, 0)

  // Start date = Monday of (weeks - 1) weeks ago
  const gridStart = new Date(currentWeekMonday)
  gridStart.setDate(currentWeekMonday.getDate() - (weeks - 1) * 7)

  // Determine intensity scale across active days in the window
  const activeVolumes = []
  const activeSets = []
  const columns = []
  let activeDaysInWindow = 0
  let totalSessionsInWindow = 0

  for (let col = 0; col < weeks; col++) {
    const days = []
    for (let row = 0; row < 7; row++) {
      const cellDate = new Date(gridStart)
      cellDate.setDate(gridStart.getDate() + col * 7 + row)
      const key = toLocalDateKey(cellDate)
      const info = byDate[key] || null
      const isFuture = cellDate > today
      const isToday = key === todayKey

      if (info && !isFuture) {
        activeDaysInWindow += 1
        totalSessionsInWindow += info.count
        if (info.totalVolume > 0) activeVolumes.push(info.totalVolume)
        if (info.totalSets > 0) activeSets.push(info.totalSets)
      }

      days.push({
        date: cellDate,
        dateKey: key,
        row,
        col,
        isToday,
        isFuture,
        count: info?.count || 0,
        totalSets: info?.totalSets || 0,
        totalMinutes: info?.totalMinutes || 0,
        totalVolume: info?.totalVolume || 0,
        workouts: info?.workouts || [],
        level: 0,
      })
    }
    const weekStart = days[0].date
    const monthLabel =
      col === 0 || weekStart.getDate() <= 7
        ? new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(weekStart).replace('.', '')
        : ''
    columns.push({ weekIndex: col, weekStart, monthLabel, days })
  }

  // Assign intensity levels (0 = none, 1..4 = low -> peak)
  const maxMetric = activeVolumes.length > 0
    ? Math.max(...activeVolumes)
    : activeSets.length > 0
      ? Math.max(...activeSets)
      : 1

  for (const col of columns) {
    for (const cell of col.days) {
      if (cell.count === 0) {
        cell.level = 0
        continue
      }
      const score = cell.totalVolume > 0 ? cell.totalVolume : cell.totalSets
      const ratio = maxMetric > 0 ? score / maxMetric : 0.5
      if (ratio >= 0.8 || cell.count >= 2) cell.level = 4
      else if (ratio >= 0.55) cell.level = 3
      else if (ratio >= 0.3) cell.level = 2
      else cell.level = 1
    }
  }

  // Current week active days count
  const currentWeekDays = columns[columns.length - 1]?.days || []
  const thisWeekActiveDays = currentWeekDays.filter(d => d.count > 0 && !d.isFuture).length

  // Compute current weekly streak (consecutive weeks with >= 1 workout, or consecutive days)
  let activeWeeksStreak = 0
  for (let i = columns.length - 1; i >= 0; i--) {
    const hasAny = columns[i].days.some(d => d.count > 0 && !d.isFuture)
    if (hasAny) {
      activeWeeksStreak += 1
    } else if (i === columns.length - 1) {
      // If current week hasn't started yet, don't break streak from previous week
      continue
    } else {
      break
    }
  }

  // Compute daily streak (up to today or yesterday)
  let dayStreak = 0
  const cursor = new Date(today)
  if (!byDate[toLocalDateKey(cursor)]) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (byDate[toLocalDateKey(cursor)]) {
    dayStreak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  return {
    weeks,
    columns,
    thisWeekActiveDays,
    weeklyTarget: Math.max(1, Number(weeklyTarget) || 5),
    activeDaysInWindow,
    totalSessionsInWindow,
    activeWeeksStreak,
    dayStreak,
    todayKey,
  }
}

/**
 * Computes full strength analytics across all workouts & exercises for a given period.
 */
export function computeStrengthAnalytics(workouts = [], exercisesCatalog = [], periodId = 'all') {
  const periodDef = PERIOD_OPTIONS.find(p => p.id === periodId) || PERIOD_OPTIONS[3]
  const cutoffDate = periodDef.days
    ? new Date(Date.now() - periodDef.days * 24 * 60 * 60 * 1000)
    : null

  const exerciseLookup = {}
  for (const ex of exercisesCatalog || []) {
    if (ex?.id != null) exerciseLookup[ex.id] = ex
  }

  // Sort chronologically (oldest -> newest) so PR timeline and progression are accurate
  const sortedWorkouts = [...(workouts || [])]
    .filter(w => {
      if (!w?.date) return false
      if (!cutoffDate) return true
      return new Date(w.date) >= cutoffDate
    })
    .sort((a, b) => new Date(a.date) - new Date(b.date))

  const exerciseMap = {}
  const prEvents = []
  const muscleVolumeMap = {}
  const weeklyTonnageMap = {}

  let totalTonnage = 0
  let totalWeightedSets = 0
  let totalReps = 0

  for (const workout of sortedWorkouts) {
    const dateKey = toLocalDateKey(workout.date)
    if (!dateKey) continue
    const wDate = new Date(workout.date)
    const dayOfWeek = wDate.getDay()
    const mondayDiff = wDate.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
    const weekMonday = new Date(wDate)
    weekMonday.setDate(mondayDiff)
    weekMonday.setHours(0, 0, 0, 0)
    const weekKey = toLocalDateKey(weekMonday)

    for (const we of workout.exercises || []) {
      const exId = we.exercise_id || we.exercise?.id
      if (!exId) continue
      const catalogEx = exerciseLookup[exId] || we.exercise || {}
      const name = we.exercise?.name || catalogEx.name || 'Ejercicio'
      const muscleGroup = we.exercise?.muscle_group || catalogEx.muscle_group || 'Otro'

      const validSets = (we.sets || [])
        .map(s => ({
          weight: parseFloat(s.weight) || 0,
          reps: parseInt(s.reps, 10) || 0,
          rpe: s.rpe != null ? parseFloat(s.rpe) : null,
        }))
        .filter(s => s.weight > 0 && s.reps > 0)

      if (validSets.length === 0) continue

      if (!exerciseMap[exId]) {
        exerciseMap[exId] = {
          id: exId,
          name,
          muscleGroup,
          sessions: [],
          bestWeight: 0,
          bestWeightReps: 0,
          bestWeightDate: null,
          bestE1RM: 0,
          bestE1RMDate: null,
          bestSet: null,
          bestSessionVolume: 0,
          totalTonnage: 0,
          totalSets: 0,
          totalReps: 0,
          prCount: 0,
        }
      }

      const entry = exerciseMap[exId]
      let maxWeight = 0
      let maxWeightReps = 0
      let maxE1RM = 0
      let bestSet = null
      let sessionVolume = 0
      let sessionReps = 0
      let rpeSum = 0
      let rpeCount = 0

      for (const s of validSets) {
        const vol = s.weight * s.reps
        const e1rm = estimate1RM(s.weight, s.reps)
        sessionVolume += vol
        sessionReps += s.reps
        if (s.rpe != null && s.rpe > 0) {
          rpeSum += s.rpe
          rpeCount += 1
        }
        if (s.weight > maxWeight || (s.weight === maxWeight && s.reps > maxWeightReps)) {
          maxWeight = s.weight
          maxWeightReps = s.reps
        }
        if (e1rm > maxE1RM) {
          maxE1RM = e1rm
          bestSet = s
        }
      }

      const roundedVol = Math.round(sessionVolume)
      const isWeightPR = entry.sessions.length > 0 && maxWeight > entry.bestWeight
      const isE1RMPR = entry.sessions.length > 0 && maxE1RM > entry.bestE1RM
      const isFirstPR = entry.sessions.length === 0 && maxWeight > 0

      if (maxWeight > entry.bestWeight) {
        entry.bestWeight = maxWeight
        entry.bestWeightReps = maxWeightReps
        entry.bestWeightDate = workout.date
      }
      if (maxE1RM > entry.bestE1RM) {
        entry.bestE1RM = maxE1RM
        entry.bestE1RMDate = workout.date
        entry.bestSet = bestSet
      }
      if (roundedVol > entry.bestSessionVolume) {
        entry.bestSessionVolume = roundedVol
      }

      if (isWeightPR || isE1RMPR) {
        entry.prCount += 1
        prEvents.push({
          exerciseId: exId,
          exerciseName: name,
          muscleGroup,
          date: workout.date,
          dateKey,
          weight: maxWeight,
          reps: maxWeightReps,
          e1rm: maxE1RM,
          type: isWeightPR ? 'weight' : 'e1rm',
        })
      }

      entry.totalTonnage += roundedVol
      entry.totalSets += validSets.length
      entry.totalReps += sessionReps

      entry.sessions.push({
        workoutId: workout.id,
        date: workout.date,
        dateKey,
        shortDate: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(wDate),
        maxWeight,
        maxWeightReps,
        e1rm: maxE1RM,
        volume: roundedVol,
        avgWeight: Math.round((sessionVolume / Math.max(1, sessionReps)) * 10) / 10,
        totalReps: sessionReps,
        setsCount: validSets.length,
        avgRpe: rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : null,
        bestSetLabel: bestSet ? `${bestSet.weight} kg × ${bestSet.reps}` : `${maxWeight} kg × ${maxWeightReps}`,
        sets: validSets,
        isPR: isWeightPR || isE1RMPR,
        isFirst: isFirstPR,
      })

      totalTonnage += roundedVol
      totalWeightedSets += validSets.length
      totalReps += sessionReps

      if (!muscleVolumeMap[muscleGroup]) {
        muscleVolumeMap[muscleGroup] = { muscleGroup, volume: 0, sets: 0, exercises: new Set() }
      }
      muscleVolumeMap[muscleGroup].volume += roundedVol
      muscleVolumeMap[muscleGroup].sets += validSets.length
      muscleVolumeMap[muscleGroup].exercises.add(exId)

      if (!weeklyTonnageMap[weekKey]) {
        weeklyTonnageMap[weekKey] = {
          weekKey,
          label: new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(weekMonday),
          volume: 0,
          sets: 0,
        }
      }
      weeklyTonnageMap[weekKey].volume += roundedVol
      weeklyTonnageMap[weekKey].sets += validSets.length
    }
  }

  // Finalize per-exercise strength flow metrics
  const exercises = Object.values(exerciseMap).map(entry => {
    const count = entry.sessions.length
    const latest = entry.sessions[count - 1]
    const previous = count >= 2 ? entry.sessions[count - 2] : null
    const first = entry.sessions[0]

    // Compare latest e1RM against baseline (first session or average of previous 2-3 sessions)
    const weightDeltaLast = previous ? Math.round((latest.maxWeight - previous.maxWeight) * 10) / 10 : 0
    const e1rmDeltaPeriod = count >= 2 ? Math.round((latest.e1rm - first.e1rm) * 10) / 10 : 0
    const e1rmPctPeriod =
      count >= 2 && first.e1rm > 0
        ? Math.round(((latest.e1rm - first.e1rm) / first.e1rm) * 1000) / 10
        : 0

    const weightDeltaPeriod = count >= 2 ? Math.round((latest.maxWeight - first.maxWeight) * 10) / 10 : 0
    const weightPctPeriod =
      count >= 2 && first.maxWeight > 0
        ? Math.round(((latest.maxWeight - first.maxWeight) / first.maxWeight) * 1000) / 10
        : 0

    // Trend classification
    let trend = 'new'
    if (count >= 2) {
      if (e1rmPctPeriod >= 2 || weightDeltaPeriod > 0) trend = 'up'
      else if (e1rmPctPeriod <= -2.5) trend = 'down'
      else trend = 'stable'
    }

    return {
      ...entry,
      sessionsCount: count,
      latestSession: latest,
      previousSession: previous,
      firstSession: first,
      lastWeight: latest.maxWeight,
      lastE1RM: latest.e1rm,
      lastDate: latest.date,
      weightDeltaLast,
      weightDeltaPeriod,
      weightPctPeriod,
      e1rmDeltaPeriod,
      e1rmPctPeriod,
      trend,
      sparkline: entry.sessions.slice(-10).map(s => s.maxWeight),
    }
  })

  // Default sort: most recently trained first
  exercises.sort((a, b) => new Date(b.lastDate) - new Date(a.lastDate))

  const progressingCount = exercises.filter(e => e.trend === 'up').length
  const stableCount = exercises.filter(e => e.trend === 'stable').length
  const decliningCount = exercises.filter(e => e.trend === 'down').length

  const muscleGroups = Object.values(muscleVolumeMap)
    .map(m => ({
      muscleGroup: m.muscleGroup,
      volume: m.volume,
      sets: m.sets,
      exerciseCount: m.exercises.size,
    }))
    .sort((a, b) => b.volume - a.volume)

  const weeklyTonnage = Object.values(weeklyTonnageMap)
    .sort((a, b) => a.weekKey.localeCompare(b.weekKey))
    .slice(-12)

  // Most recent PRs first
  const recentPRs = [...prEvents].sort((a, b) => new Date(b.date) - new Date(a.date))

  return {
    exercises,
    muscleGroups,
    weeklyTonnage,
    recentPRs,
    summary: {
      totalTonnage,
      totalWeightedSets,
      totalReps,
      trackedExercises: exercises.length,
      progressingCount,
      stableCount,
      decliningCount,
      totalPRs: recentPRs.length,
      avgSessionTonnage:
        sortedWorkouts.length > 0 ? Math.round(totalTonnage / sortedWorkouts.length) : 0,
    },
  }
}

export function formatTonnage(kg) {
  const val = Number(kg) || 0
  if (val >= 10000) {
    return `${(val / 1000).toFixed(1).replace('.', ',')} t`
  }
  return `${Math.round(val).toLocaleString('es-ES')} kg`
}
