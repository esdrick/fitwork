import { getAdminClient } from '../supabase/admin'

function toSavedShape(row) {
  if (!row) return null
  return {
    routineId: row.routine_id,
    sessionDay: row.session_day || null,
    startTime: row.start_time || null,
    exerciseSets: row.exercise_sets || {},
    activeWorkoutId: row.active_workout_id ?? null,
    targetDate: row.target_date || null,
    activeExercises: row.active_exercises || [],
    updatedAt: row.updated_at || null,
  }
}

export async function getLiveSessionsByUser(userId, client = getAdminClient()) {
  const { data, error } = await client
    .from('live_sessions')
    .select('*')
    .eq('user_id', userId)

  if (error) throw new Error(error.message)

  const map = {}
  for (const row of (data || [])) {
    map[row.date_key] = toSavedShape(row)
  }
  return map
}

export async function upsertLiveSession(userId, dateKey, payload, client = getAdminClient()) {
  const row = {
    user_id: userId,
    date_key: dateKey,
    routine_id: payload.routineId ?? null,
    session_day: payload.sessionDay ?? null,
    target_date: payload.targetDate ?? null,
    start_time: payload.startTime ?? null,
    active_workout_id: payload.activeWorkoutId ?? null,
    active_exercises: payload.activeExercises ?? [],
    exercise_sets: payload.exerciseSets ?? {},
    updated_at: payload.updatedAt || new Date().toISOString(),
  }

  const { error } = await client
    .from('live_sessions')
    .upsert([row], { onConflict: 'user_id,date_key' })

  if (error) throw new Error(error.message)
}

export async function deleteLiveSession(userId, dateKey, client = getAdminClient()) {
  const { error } = await client
    .from('live_sessions')
    .delete()
    .eq('user_id', userId)
    .eq('date_key', dateKey)

  if (error) throw new Error(error.message)
}
