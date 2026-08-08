import { getAdminClient } from '../supabase/admin'

export async function upsertDailyLog(userId, data) {
  const admin = getAdminClient()
  const logDate = data.date || new Date().toISOString().split('T')[0]

  const payload = {
    user_id: userId,
    date: logDate,
    sleep_hours: data.sleep_hours !== undefined ? data.sleep_hours : 7.5,
    sleep_quality: data.sleep_quality !== undefined ? data.sleep_quality : 3,
    mood: data.mood !== undefined ? data.mood : 'neutral',
    stress_level: data.stress_level !== undefined ? data.stress_level : 3,
    notes: data.notes || '',
  }

  const { data: log, error } = await admin
    .from('daily_logs')
    .upsert(payload, { onConflict: 'user_id,date' })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return log
}

export async function updateDailyLog(userId, logDate, data) {
  const admin = getAdminClient()
  const { data: existing } = await admin
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', logDate)
    .maybeSingle()

  if (!existing) return null

  const updates = {}
  if (data.sleep_hours !== undefined) updates.sleep_hours = data.sleep_hours
  if (data.sleep_quality !== undefined) updates.sleep_quality = data.sleep_quality
  if (data.mood !== undefined) updates.mood = data.mood
  if (data.stress_level !== undefined) updates.stress_level = data.stress_level
  if (data.notes !== undefined) updates.notes = data.notes

  const { data: updated, error } = await admin
    .from('daily_logs')
    .update(updates)
    .eq('id', existing.id)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return updated
}

export async function getTodayLog(userId) {
  const admin = getAdminClient()
  const today = new Date().toISOString().split('T')[0]
  const { data } = await admin
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('date', today)
    .maybeSingle()

  return data || null
}

export async function getLogs(userId, start, end) {
  const admin = getAdminClient()
  const { data, error } = await admin
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('date', start)
    .lte('date', end)
    .order('date', { ascending: true })

  if (error) throw new Error(error.message)
  return data || []
}

export async function getConsistencyScore(userId) {
  const admin = getAdminClient()
  const today = new Date()
  const past7Days = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  const { data: logs } = await admin
    .from('daily_logs')
    .select('date')
    .eq('user_id', userId)
    .gte('date', past7Days)

  const loggedDays = new Set((logs || []).map(l => l.date)).size
  const score = Math.round((loggedDays / 7) * 100)

  return {
    score,
    logged_days: loggedDays,
    total_days: 7,
  }
}

export async function getRecoveryIndex(userId) {
  const todayLog = await getTodayLog(userId)

  if (!todayLog) {
    return {
      index: 75,
      status: 'Moderada',
      sleep_factor: 70,
      mood_factor: 80,
    }
  }

  const sleepScore = Math.min(100, Math.round(((todayLog.sleep_hours || 7) / 8) * 100))
  const moodScore = (todayLog.sleep_quality || 3) * 20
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

export async function getMuscleMap(userId, periodDays = 7) {
  const admin = getAdminClient()
  const startDate = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000).toISOString()

  const { data: workouts } = await admin
    .from('workouts')
    .select(`
      date,
      workout_exercises (
        exercises (muscle_group),
        workout_sets (reps, weight)
      )
    `)
    .eq('user_id', userId)
    .gte('date', startDate)

  const volumeByMuscle = {}
  const setsByMuscle = {}

  for (const w of (workouts || [])) {
    for (const we of (w.workout_exercises || [])) {
      const muscle = we.exercises?.muscle_group || 'Otros'
      if (!volumeByMuscle[muscle]) {
        volumeByMuscle[muscle] = 0
        setsByMuscle[muscle] = 0
      }
      for (const s of (we.workout_sets || [])) {
        setsByMuscle[muscle] += 1
        volumeByMuscle[muscle] += (s.reps || 0) * (s.weight || 0)
      }
    }
  }

  return Object.keys(volumeByMuscle).map(m => ({
    muscle_group: m,
    total_volume_kg: volumeByMuscle[m],
    total_sets: setsByMuscle[m],
  }))
}

export async function getLogsRange(userId, start, end) {
  return getLogs(userId, start, end)
}

export async function getConsistencyIndex(userId, refDate = null) {
  return getConsistencyScore(userId)
}

export async function getWellnessSummary(userId) {
  const [todayLog, consistency, recovery, muscleMap] = await Promise.all([
    getTodayLog(userId),
    getConsistencyScore(userId),
    getRecoveryIndex(userId),
    getMuscleMap(userId, 7),
  ])

  return {
    today_log: todayLog,
    consistency: consistency,
    recovery: recovery,
    muscle_map: muscleMap,
  }
}

