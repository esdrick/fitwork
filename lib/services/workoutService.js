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
          ...(s.duration_seconds !== undefined ? { duration_seconds: s.duration_seconds } : {}),
          ...(s.distance_meters !== undefined ? { distance_meters: s.distance_meters } : {}),
          ...(s.calories !== undefined ? { calories: s.calories } : {}),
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

const META_MARKER_START = '<!--FITWORK_META:'
const META_MARKER_END = '-->'

function extractExtraMetaFromData(workoutData) {
  const meta = {}
  const keys = [
    'is_extra',
    'title',
    'activity_type',
    'calories_burned',
    'calories_is_manual',
    'distance_km',
    'intensity',
    'video_url',
    'session_day',
  ]
  for (const k of keys) {
    if (workoutData[k] !== undefined && workoutData[k] !== null && workoutData[k] !== '') {
      meta[k] = workoutData[k]
    }
  }
  return Object.keys(meta).length > 0 ? meta : null
}

function encodeNotesWithMeta(notes, meta) {
  const cleanNotes = (notes || '').replace(/\n?<!--FITWORK_META:[\s\S]*?-->/g, '').trim()
  if (!meta || Object.keys(meta).length === 0) return cleanNotes
  const encoded = `${META_MARKER_START}${JSON.stringify(meta)}${META_MARKER_END}`
  return cleanNotes ? `${cleanNotes}\n${encoded}` : encoded
}

function decodeNotesWithMeta(rawNotes) {
  if (!rawNotes || typeof rawNotes !== 'string') {
    return { cleanNotes: rawNotes || '', meta: {} }
  }
  const regex = /\n?<!--FITWORK_META:([\s\S]*?)-->/
  const match = rawNotes.match(regex)
  if (!match) {
    return { cleanNotes: rawNotes, meta: {} }
  }
  let meta = {}
  try {
    meta = JSON.parse(match[1]) || {}
  } catch {
    meta = {}
  }
  const cleanNotes = rawNotes.replace(regex, '').trim()
  return { cleanNotes, meta }
}

export async function createWorkout(workoutData, userId, client = getAdminClient()) {
  const meta = extractExtraMetaFromData(workoutData)
  const payload = {
    user_id: userId,
    routine_id: workoutData.routine_id || null,
    date: workoutData.date || new Date().toISOString(),
    notes: encodeNotesWithMeta(workoutData.notes || '', meta),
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
  const incomingMeta = extractExtraMetaFromData(workoutData)
  if (workoutData.notes !== undefined || incomingMeta !== null) {
    const existingMeta = extractExtraMetaFromData(workout) || {}
    const mergedMeta = incomingMeta ? { ...existingMeta, ...incomingMeta } : existingMeta
    const baseNotes = workoutData.notes !== undefined ? workoutData.notes : workout.notes
    updates.notes = encodeNotesWithMeta(baseNotes, mergedMeta)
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

function mapFormattedSets(sets) {
  return (sets || []).map(s => ({
    id: s.id,
    reps: s.reps,
    weight: s.weight,
    rpe: s.rpe,
    ...(s.duration_seconds !== undefined && s.duration_seconds !== null ? { duration_seconds: s.duration_seconds } : {}),
    ...(s.distance_meters !== undefined && s.distance_meters !== null ? { distance_meters: s.distance_meters } : {}),
    ...(s.calories !== undefined && s.calories !== null ? { calories: s.calories } : {}),
  }))
}

function formatWorkoutSummary(w) {
  const exercises = (w.workout_exercises || [])
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map(we => ({
      id: we.id,
      exercise_id: we.exercise_id,
      order: we.order,
      exercise: we.exercises,
      sets: mapFormattedSets(we.workout_sets),
    }))

  let totalSets = 0
  for (const ex of exercises) {
    totalSets += (ex.sets || []).length
  }

  const { cleanNotes, meta } = decodeNotesWithMeta(w.notes)

  return {
    id: w.id,
    user_id: w.user_id,
    routine_id: w.routine_id,
    date: w.date,
    notes: cleanNotes,
    duration_minutes: w.duration_minutes,
    exercise_count: exercises.length,
    total_sets: totalSets,
    exercises: exercises,
    ...meta,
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
      sets: mapFormattedSets(we.workout_sets),
    }))

  const { cleanNotes, meta } = decodeNotesWithMeta(w.notes)

  return {
    id: w.id,
    user_id: w.user_id,
    routine_id: w.routine_id,
    date: w.date,
    notes: cleanNotes,
    duration_minutes: w.duration_minutes,
    exercises: exercises,
    ...meta,
  }
}
