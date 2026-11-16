import { getAdminClient } from '../supabase/admin'

export async function getWorkoutsByUser(userId, startDate = null, endDate = null) {
  const admin = getAdminClient()
  let query = admin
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
      const { data: sets, error: setsErr } = await admin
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

export async function getWorkoutById(workoutId) {
  const admin = getAdminClient()
  const { data, error } = await admin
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
    const { data: sets } = await admin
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

export async function createWorkout(workoutData, userId) {
  const admin = getAdminClient()
  const payload = {
    user_id: userId,
    routine_id: workoutData.routine_id || null,
    date: workoutData.date || new Date().toISOString(),
    notes: workoutData.notes || '',
    duration_minutes: workoutData.duration_minutes || 0,
  }

  const { data: workout, error } = await admin
    .from('workouts')
    .insert([payload])
    .select()
    .single()

  if (error) throw new Error(error.message)

  if (workoutData.exercises && workoutData.exercises.length > 0) {
    for (let i = 0; i < workoutData.exercises.length; i++) {
      const exData = workoutData.exercises[i]
      const { data: we, error: weErr } = await admin
        .from('workout_exercises')
        .insert([{
          workout_id: workout.id,
          exercise_id: exData.exercise_id,
          order: exData.order ?? (i + 1),
        }])
        .select()
        .single()

      if (weErr) throw new Error(weErr.message)

      if (exData.sets && exData.sets.length > 0) {
        const setRows = exData.sets.map((s, sIdx) => ({
          workout_exercise_id: we.id,
          reps: s.reps || 0,
          weight: s.weight || 0,
          rpe: s.rpe || null,
        }))
        const { error: setsErr } = await admin.from('sets').insert(setRows)
        if (setsErr) throw new Error(setsErr.message)
      }
    }
  }

  return await getWorkoutById(workout.id)
}

export async function updateWorkout(workoutId, workoutData, userId) {
  const admin = getAdminClient()
  const workout = await getWorkoutById(workoutId)
  if (!workout) return null
  if (workout.user_id !== userId) return 'forbidden'

  if (workoutData.exercises && workoutData.exercises.length > 0) {
    const payload = {
      ...workoutData,
      date: workoutData.date || workout.date,
    }
    await deleteWorkout(workoutId, userId)
    return await createWorkout(payload, userId)
  }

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
    const { error } = await admin
      .from('workouts')
      .update(updates)
      .eq('id', workoutId)
    if (error) throw new Error(error.message)
  }

  return await getWorkoutById(workoutId)
}

export async function deleteWorkout(workoutId, userId) {
  const admin = getAdminClient()
  const { data: workout } = await admin
    .from('workouts')
    .select('id, user_id')
    .eq('id', workoutId)
    .single()

  if (!workout) return false
  if (workout.user_id !== userId) return 'forbidden'

  const { data: wes } = await admin
    .from('workout_exercises')
    .select('id')
    .eq('workout_id', workoutId)

  if (wes && wes.length > 0) {
    const weIds = wes.map(w => w.id)
    await admin.from('sets').delete().in('workout_exercise_id', weIds)
    await admin.from('workout_exercises').delete().eq('workout_id', workoutId)
  }

  const { error } = await admin.from('workouts').delete().eq('id', workoutId)
  if (error) throw new Error(error.message)
  return true
}

export async function getWorkoutStats(userId) {
  const admin = getAdminClient()
  const { data: workouts, error } = await admin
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
