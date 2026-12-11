import { getAdminClient } from '../supabase/admin'

const MOOD_STR_TO_NUM = { awful: 1, low: 2, bad: 2, neutral: 3, good: 4, great: 5 }

function normalizeMood(mood) {
  if (typeof mood === 'number' && Number.isFinite(mood)) return mood
  if (typeof mood === 'string' && mood in MOOD_STR_TO_NUM) return MOOD_STR_TO_NUM[mood]
  const parsed = Number(mood)
  return Number.isFinite(parsed) && mood !== null && mood !== '' ? parsed : null
}

export async function upsertDailyLog(userId, data, client = getAdminClient()) {
  const logDate = data.date || new Date().toISOString().split('T')[0]

  // Se mezcla con el registro existente del día para que un guardado parcial
  // (ej. el chat solo reporta dolor) no borre campos ya guardados por otra vía.
  const { data: existing } = await client
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', logDate)
    .maybeSingle()

  const payload = {
    user_id: userId,
    date: logDate,
    sleep_hours: data.sleep_hours !== undefined ? data.sleep_hours : (existing?.sleep_hours ?? null),
    sleep_start: data.sleep_start !== undefined ? data.sleep_start : (existing?.sleep_start ?? null),
    sleep_end: data.sleep_end !== undefined ? data.sleep_end : (existing?.sleep_end ?? null),
    mood: data.mood !== undefined ? normalizeMood(data.mood) : (existing?.mood ?? null),
    soreness_level: data.soreness_level !== undefined ? data.soreness_level : (existing?.soreness_level ?? null),
    pain_areas: data.pain_areas !== undefined ? data.pain_areas : (existing?.pain_areas ?? null),
    notes: data.notes !== undefined ? data.notes : (existing?.notes ?? null),
  }

  const { data: log, error } = await client
    .from('daily_logs')
    .upsert(payload, { onConflict: 'user_id,date' })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return log
}

export async function updateDailyLog(userId, logDate, data, client = getAdminClient()) {
  const { data: existing } = await client
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', logDate)
    .maybeSingle()

  if (!existing) return null

  const updates = {}
  if (data.sleep_hours !== undefined) updates.sleep_hours = data.sleep_hours
  if (data.sleep_start !== undefined) updates.sleep_start = data.sleep_start
  if (data.sleep_end !== undefined) updates.sleep_end = data.sleep_end
  if (data.mood !== undefined) updates.mood = normalizeMood(data.mood)
  if (data.soreness_level !== undefined) updates.soreness_level = data.soreness_level
  if (data.pain_areas !== undefined) updates.pain_areas = data.pain_areas
  if (data.notes !== undefined) updates.notes = data.notes

  const { data: updated, error } = await client
    .from('daily_logs')
    .update(updates)
    .eq('id', existing.id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return updated
}

export async function getTodayLog(userId, client = getAdminClient()) {
  const today = new Date().toISOString().split('T')[0]
  const { data } = await client
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', today)
    .maybeSingle()

  return data || null
}

export async function getLogs(userId, start, end, client = getAdminClient()) {
  const { data, error } = await client
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('date', start)
    .lte('date', end)
    .order('date', { ascending: true })

  if (error) throw new Error(error.message)
  return data || []
}

export async function getConsistencyScore(userId, refDate = null, client = getAdminClient()) {
  const today = refDate ? new Date(refDate) : new Date()

  const day = today.getDay()
  const diffToMonday = today.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(today)
  monday.setDate(diffToMonday)
  monday.setHours(0, 0, 0, 0)

  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  sunday.setHours(23, 59, 59, 999)

  const startDateISO = monday.toISOString()
  const endDateISO = sunday.toISOString()

  const { data: workouts } = await client
    .from('workouts')
    .select(`
      id,
      date,
      workout_exercises (
        id,
        exercise_id,
        exercises (muscle_group)
      )
    `)
    .eq('user_id', userId)
    .gte('date', startDateISO)
    .lte('date', endDateISO)

  const workoutsThisWeek = (workouts || []).length
  const weIds = []
  const muscleGroupsSet = new Set()

  for (const w of (workouts || [])) {
    for (const we of (w.workout_exercises || [])) {
      if (we.id) weIds.push(we.id)
      if (we.exercises?.muscle_group) {
        muscleGroupsSet.add(we.exercises.muscle_group)
      }
    }
  }

  let avgRpe = null
  if (weIds.length > 0) {
    const { data: sets } = await client
      .from('sets')
      .select('rpe')
      .in('workout_exercise_id', weIds)

    const validRpes = (sets || []).map(s => s.rpe).filter(r => r !== null && r !== undefined && r > 0)
    if (validRpes.length > 0) {
      const sum = validRpes.reduce((acc, curr) => acc + curr, 0)
      avgRpe = Math.round((sum / validRpes.length) * 10) / 10
    }
  }

  const uniqueMuscleGroups = muscleGroupsSet.size

  const frequencyScore = Math.min(workoutsThisWeek / 5, 1.0) * 100
  const intensityScore = avgRpe ? Math.min(avgRpe / 8, 1.0) * 100 : 0
  const varietyScore = Math.min(uniqueMuscleGroups / 6, 1.0) * 100

  const totalScore = Math.round((frequencyScore * 0.4 + intensityScore * 0.3 + varietyScore * 0.3) * 10) / 10

  return {
    week_start: monday.toISOString().split('T')[0],
    week_end: sunday.toISOString().split('T')[0],
    score: totalScore || 0,
    workouts_this_week: workoutsThisWeek,
    avg_rpe: avgRpe,
    unique_muscle_groups: uniqueMuscleGroups,
    breakdown: {
      frequency: Math.round(frequencyScore) || 0,
      intensity: Math.round(intensityScore) || 0,
      variety: Math.round(varietyScore) || 0,
    },
    logged_days: workoutsThisWeek,
    total_days: 7,
  }
}

export async function getRecoveryIndex(userId, client = getAdminClient()) {
  const todayLog = await getTodayLog(userId, client)

  if (!todayLog) {
    return {
      index: 75,
      status: 'Moderada',
      sleep_factor: 70,
      mood_factor: 80,
    }
  }

  const sleepScore = Math.min(100, Math.round(((todayLog.sleep_hours || 7) / 8) * 100))
  const moodScore = (todayLog.mood || 3) * 20
  const index = Math.round((sleepScore + moodScore) / 2)

  let status = 'Buena'
  if (index >= 85) status = 'Excelente'
  else if (index >= 65) status = 'Buena'
  else if (index >= 45) status = 'Moderada'
  else status = 'Baja (Necesitas descanso)'

  return {
    index,
    status,
    sleep_factor: sleepScore,
    mood_factor: moodScore,
  }
}

export async function getMuscleMap(userId, periodDays = 7, client = getAdminClient()) {
  const startDate = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString()

  const { data: workouts } = await client
    .from('workouts')
    .select(`
      date,
      workout_exercises (
        id,
        exercises (muscle_group)
      )
    `)
    .eq('user_id', userId)
    .gte('date', startDate)

  const volumeByMuscle = {}
  const setsByMuscle = {}

  const weIds = []
  const weMap = {}
  for (const w of (workouts || [])) {
    for (const we of (w.workout_exercises || [])) {
      if (we.id) {
        weIds.push(we.id)
        weMap[we.id] = we
      }
    }
  }

  if (weIds.length > 0) {
    const { data: sets } = await client
      .from('sets')
      .select('workout_exercise_id, reps, weight')
      .in('workout_exercise_id', weIds)

    for (const s of (sets || [])) {
      const we = weMap[s.workout_exercise_id]
      const muscle = we?.exercises?.muscle_group || 'Otros'
      if (!volumeByMuscle[muscle]) {
        volumeByMuscle[muscle] = 0
        setsByMuscle[muscle] = 0
      }
      setsByMuscle[muscle] += 1
      volumeByMuscle[muscle] += (s.reps || 0) * (s.weight || 0)
    }
  }

  return Object.keys(volumeByMuscle).map(m => ({
    muscle_group: m,
    total_volume_kg: volumeByMuscle[m],
    total_sets: setsByMuscle[m],
  }))
}

export async function getLogsRange(userId, start, end, client = getAdminClient()) {
  return getLogs(userId, start, end, client)
}

export async function getConsistencyIndex(userId, refDate = null, client = getAdminClient()) {
  return getConsistencyScore(userId, refDate, client)
}

export async function getWellnessSummary(userId, client = getAdminClient()) {
  const [todayLog, consistency, recovery, muscleMap] = await Promise.all([
    getTodayLog(userId, client),
    getConsistencyScore(userId, null, client),
    getRecoveryIndex(userId, client),
    getMuscleMap(userId, 7, client),
  ])

  return {
    today_log: todayLog,
    consistency: consistency,
    recovery: recovery,
    muscle_map: muscleMap,
  }
}

