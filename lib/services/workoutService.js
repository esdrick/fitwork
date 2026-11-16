import { getAdminClient } from '../supabase/admin'

export async function getWorkoutsByUser(userId, startDate = null, endDate = null, client = getAdminClient()) {
  let query = client
    .from('workouts')
    .select(`
      *,
      workout_exercises (
        id,
        exercise_id,
        order,
        exercises (*)
      )
    `)
    .eq('user_id', userId)
    .order('date', { ascending: false })

  if (startDate) query = query.gte('date', startDate)
  if (endDate) query = query.lte('date', endDate)

  const { data, error } = await query
  if (error) throw new Error(error.message)

  const workouts = data || []
  const weIds = []
  for (const w of workouts) {
    for (const we of (w.workout_exercises || [])) {
      if (we.id) weIds.push(we.id)
    }
  }

  if (weIds.length > 0) {
    const setsByWeId = {}
    const CHUNK_SIZE = 150
    for (let i = 0; i < weIds.length; i += CHUNK_SIZE) {
      const chunk = weIds.slice(i, i + CHUNK_SIZE)
      const { data: sets, error: setsErr } = await client
        .from('sets')
        .select('*')
        .in('workout_exercise_id', chunk)
        .order('id', { ascending: true })
        .range(0, 9999)

      if (setsErr) throw new Error(setsErr.message)
      for (const s of (sets || [])) {
        if (!setsByWeId[s.workout_exercise_id]) {
          setsByWeId[s.workout_exercise_id] = []
        }
        setsByWeId[s.workout_exercise_id].push(s)
      }
    }

    for (const w of workouts) {
      for (const we of (w.workout_exercises || [])) {
        we.workout_sets = setsByWeId[we.id] || []
      }
    }
  }

  return workouts.map(w => formatWorkoutSummary(w))
}

export async function getWorkoutById(workoutId, client = getAdminClient()) {
  const { data, error } = await client
    .from('workouts')
    .select(`
      *,
      workout_exercises (
        id,
        exercise_id,
        order,
        exercises (*)
      )
    `)
    .eq('id', workoutId)
    .single()

  if (error || !data) return null

  const weIds = (data.workout_exercises || []).map(we => we.id).filter(Boolean)
  if (weIds.length > 0) {
    const { data: sets } = await client
      .from('sets')
      .select('*')
      .in('workout_exercise_id', weIds)
      .order('id', { ascending: true })

    const setsByWeId = {}
    for (const s of (sets || [])) {
      if (!setsByWeId[s.workout_exercise_id]) {
        setsByWeId[s.workout_exercise_id] = []
      }
      setsByWeId[s.workout_exercise_id].push(s)
    }

    for (const we of (data.workout_exercises || [])) {
      we.workout_sets = setsByWeId[we.id] || []
    }
  }

  return formatWorkoutDetail(data)
}

/**
 * Inserts workout_exercises and their sets for a workout, rolling back any
 * newly inserted rows if an error occurs mid-way.
 */
async function insertWorkoutExercises(client, workoutId, exercises) {
  const insertedWeIds = []
  try {
    for (let i = 0; i < exercises.length; i++) {
      const exData = exercises[i]
      const { data: we, error: weErr } = await client
        .from('workout_exercises')
        .insert([{
          workout_id: workoutId,
          exercise_id: exData.exercise_id,
          order: exData.order ?? (i + 1),
        }])
        .select()
        .single()

      if (weErr) throw new Error(weErr.message)
      insertedWeIds.push(we.id)

      if (exData.sets && exData.sets.length > 0) {
        const setRows = exData.sets.map(s => ({
          workout_exercise_id: we.id,
          reps: s.reps || 0,
          weight: s.weight || 0,
          rpe: s.rpe || null,
        }))
        const { error: setsErr } = await client.from('sets').insert(setRows)
        if (setsErr) throw new Error(setsErr.message)
      }
    }
  } catch (err) {
    if (insertedWeIds.length > 0) {
      await client.from('sets').delete().in('workout_exercise_id', insertedWeIds)
      await client.from('workout_exercises').delete().in('id', insertedWeIds)
    }
    throw err
  }
}

export async function createWorkout(workoutData, userId, client = getAdminClient()) {
  const payload = {
    user_id: userId,
    routine_id: workoutData.routine_id || null,
    date: workoutData.date || new Date().toISOString(),
    notes: workoutData.notes || '',
    duration_minutes: workoutData.duration_minutes || 0,
  }

  const { data: workout, error } = await client
    .from('workouts')
    .insert([payload])
    .select()
    .single()

  if (error) throw new Error(error.message)

  if (workoutData.exercises && workoutData.exercises.length > 0) {
    await insertWorkoutExercises(client, workout.id, workoutData.exercises)
  }

  return await getWorkoutById(workout.id, client)
}

export async function updateWorkout(workoutId, workoutData, userId, client = getAdminClient()) {
  const workout = await getWorkoutById(workoutId, client)
  if (!workout) return null
  if (workout.user_id !== userId) return 'forbidden'

  const updates = {}
  if (workoutData.duration_minutes !== undefined) {
    updates.duration_minutes = parseInt(workoutData.duration_minutes, 10) || 0
  }
  if (workoutData.notes !== undefined) {
    updates.notes = workoutData.notes
  }
  if (workoutData.date !== undefined) {
    updates.date = workoutData.date
  }
  if (workoutData.routine_id !== undefined) {
    updates.routine_id = workoutData.routine_id
  }

  if (Object.keys(updates).length > 0) {
    const { error } = await client
      .from('workouts')
      .update(updates)
      .eq('id', workoutId)
    if (error) throw new Error(error.message)
  }

  if (Array.isArray(workoutData.exercises)) {
    const { data: oldWes, error: oldWesErr } = await client
      .from('workout_exercises')
      .select('id')
      .eq('workout_id', workoutId)
    if (oldWesErr) throw new Error(oldWesErr.message)

    if (workoutData.exercises.length > 0) {
      await insertWorkoutExercises(client, workoutId, workoutData.exercises)
    }

    const oldWeIds = (oldWes || []).map(w => w.id)
    if (oldWeIds.length > 0) {
      const { error: delSetsErr } = await client.from('sets').delete().in('workout_exercise_id', oldWeIds)
      if (delSetsErr) throw new Error(delSetsErr.message)
      const { error: delWeErr } = await client.from('workout_exercises').delete().in('id', oldWeIds)
      if (delWeErr) throw new Error(delWeErr.message)
    }
  }

  return await getWorkoutById(workoutId, client)
}

export async function deleteWorkout(workoutId, userId, client = getAdminClient()) {
  const { data: workout } = await client
    .from('workouts')
    .select('id, user_id')
    .eq('id', workoutId)
    .single()

  if (!workout) return false
  if (workout.user_id !== userId) return 'forbidden'

  const { data: wes } = await client
    .from('workout_exercises')
    .select('id')
    .eq('workout_id', workoutId)

  if (wes && wes.length > 0) {
    const weIds = wes.map(w => w.id)
    await client.from('sets').delete().in('workout_exercise_id', weIds)
    await client.from('workout_exercises').delete().eq('workout_id', workoutId)
  }

  const { error } = await client.from('workouts').delete().eq('id', workoutId)
  if (error) throw new Error(error.message)
  return true
}

export async function getWorkoutStats(userId, client = getAdminClient()) {
  const { data: workouts, error } = await client
    .from('workouts')
    .select(`
      id,
      workout_exercises (
        id
      )
    `)
    .eq('user_id', userId)

  if (error) throw new Error(error.message)

  const weIds = []
  for (const w of (workouts || [])) {
    for (const we of (w.workout_exercises || [])) {
      if (we.id) weIds.push(we.id)
    }
  }

  let totalSets = 0
  if (weIds.length > 0) {
    const { data: sets } = await admin
      .from('sets')
      .select('id')
      .in('workout_exercise_id', weIds)

    totalSets = (sets || []).length
  }

  return {
    total_workouts: (workouts || []).length,
    total_sets: totalSets,
  }
}

function formatWorkoutSummary(w) {
  const exercises = (w.workout_exercises || [])
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(we => ({
      id: we.id,
      exercise_id: we.exercise_id,
      order: we.order,
      exercise: we.exercises,
      sets: (we.workout_sets || []).map(s => ({
        id: s.id,
        reps: s.reps,
        weight: s.weight,
        rpe: s.rpe,
      })),
    }))

  let totalSets = 0
  for (const ex of exercises) {
    totalSets += (ex.sets || []).length
  }

  return {
    id: w.id,
    user_id: w.user_id,
    routine_id: w.routine_id,
    date: w.date,
    notes: w.notes,
    duration_minutes: w.duration_minutes,
    exercise_count: exercises.length,
    total_sets: totalSets,
    exercises: exercises,
  }
}

function formatWorkoutDetail(w) {
  const exercises = (w.workout_exercises || [])
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(we => ({
      id: we.id,
      exercise_id: we.exercise_id,
      order: we.order,
      exercise: we.exercises,
      sets: (we.workout_sets || []).map(s => ({
        id: s.id,
        reps: s.reps,
        weight: s.weight,
        rpe: s.rpe,
      })),
    }))

  return {
    id: w.id,
    user_id: w.user_id,
    routine_id: w.routine_id,
    date: w.date,
    notes: w.notes,
    duration_minutes: w.duration_minutes,
    exercises: exercises,
  }
}
