import { getAdminClient } from '../supabase/admin'

export async function getRoutinesByUser(userId) {
  const admin = getAdminClient()
  const { data, error } = await admin
    .from('routines')
    .select(`
      *,
      routine_exercises (
        exercise_id,
        exercises (*)
      )
    `)
    .eq('user_id', userId)
    .order('id', { ascending: false })

  if (error) throw new Error(error.message)
  return (data || []).map(r => formatRoutine(r))
}

export async function getPublicRoutines() {
  const admin = getAdminClient()
  const { data, error } = await admin
    .from('routines')
    .select(`
      *,
      users (username, full_name),
      routine_exercises (
        exercise_id,
        exercises (*)
      )
    `)
    .eq('is_public', true)
    .order('id', { ascending: false })

  if (error) throw new Error(error.message)
  return (data || []).map(r => ({
    ...formatRoutine(r),
    creator_username: r.users?.username || r.users?.full_name || 'Comunidad',
  }))
}

export async function getRoutineById(routineId) {
  const admin = getAdminClient()
  const { data, error } = await admin
    .from('routines')
    .select(`
      *,
      users (username, full_name),
      routine_exercises (
        exercise_id,
        exercises (*)
      )
    `)
    .eq('id', routineId)
    .single()

  if (error || !data) return null
  return {
    ...formatRoutine(data),
    creator_username: data.users?.username || data.users?.full_name || 'Desconocido',
  }
}

export async function createRoutine(routineData, userId) {
  const admin = getAdminClient()
  const payload = {
    user_id: userId,
    name: routineData.name,
    day_of_week: routineData.day_of_week || 'Lunes',
    description: routineData.description || '',
    is_public: routineData.is_public || false,
    is_system: false,
  }

  const { data: routine, error } = await admin
    .from('routines')
    .insert([payload])
    .select()
    .single()

  if (error) throw new Error(error.message)

  if (routineData.exercise_ids && routineData.exercise_ids.length > 0) {
    const links = routineData.exercise_ids.map((exId, idx) => ({
      routine_id: routine.id,
      exercise_id: exId,
      order: idx + 1,
    }))
    await admin.from('routine_exercises').insert(links)
  }

  return await getRoutineById(routine.id)
}

export async function updateRoutine(routineId, routineData, userId) {
  const admin = getAdminClient()
  const routine = await getRoutineById(routineId)
  if (!routine) return null
  if (routine.user_id !== userId) return 'forbidden'
  if (routine.is_system) return 'system'

  const updates = {}
  if (routineData.name !== undefined) updates.name = routineData.name
  if (routineData.day_of_week !== undefined) updates.day_of_week = routineData.day_of_week
  if (routineData.description !== undefined) updates.description = routineData.description
  if (routineData.is_public !== undefined) updates.is_public = routineData.is_public

  if (Object.keys(updates).length > 0) {
    const { error } = await admin
      .from('routines')
      .update(updates)
      .eq('id', routineId)
    if (error) throw new Error(error.message)
  }

  if (routineData.exercise_ids !== undefined) {
    await admin.from('routine_exercises').delete().eq('routine_id', routineId)
    if (routineData.exercise_ids.length > 0) {
      const links = routineData.exercise_ids.map((exId, idx) => ({
        routine_id: routineId,
        exercise_id: exId,
        order: idx + 1,
      }))
      await admin.from('routine_exercises').insert(links)
    }
  }

  return await getRoutineById(routineId)
}

export async function deleteRoutine(routineId, userId) {
  const admin = getAdminClient()
  const routine = await getRoutineById(routineId)
  if (!routine) return false
  if (routine.user_id !== userId) return 'forbidden'
  if (routine.is_system) return 'system'

  await admin.from('routine_exercises').delete().eq('routine_id', routineId)
  const { error } = await admin.from('routines').delete().eq('id', routineId)
  if (error) throw new Error(error.message)
  return true
}

export async function saveCommunityRoutine(routineId, userId) {
  const admin = getAdminClient()
  const source = await getRoutineById(routineId)
  if (!source) throw new Error('Rutina no encontrada')

  // Copiar rutina
  const payload = {
    user_id: userId,
    name: `${source.name} (Copia)`,
    day_of_week: source.day_of_week,
    description: source.description,
    is_public: false,
    source_routine_id: source.id,
  }

  const { data: newRoutine, error } = await admin
    .from('routines')
    .insert([payload])
    .select()
    .single()

  if (error) throw new Error(error.message)

  if (source.exercises && source.exercises.length > 0) {
    const links = source.exercises.map((ex, idx) => ({
      routine_id: newRoutine.id,
      exercise_id: ex.id,
      order: idx + 1,
    }))
    await admin.from('routine_exercises').insert(links)
  }

  return await getRoutineById(newRoutine.id)
}

export async function addExerciseToRoutine(routineId, exerciseId, userId) {
  const admin = getAdminClient()
  const routine = await getRoutineById(routineId)
  if (!routine) return null
  if (routine.user_id !== userId) return 'forbidden'

  const { data: existing } = await admin
    .from('routine_exercises')
    .select('*')
    .eq('routine_id', routineId)
    .eq('exercise_id', exerciseId)
    .maybeSingle()

  if (!existing) {
    const currentCount = routine.exercises ? routine.exercises.length : 0
    await admin.from('routine_exercises').insert([{
      routine_id: routineId,
      exercise_id: exerciseId,
      order: currentCount + 1,
    }])
  }

  return await getRoutineById(routineId)
}

export async function removeExerciseFromRoutine(routineId, exerciseId, userId) {
  const admin = getAdminClient()
  const routine = await getRoutineById(routineId)
  if (!routine) return null
  if (routine.user_id !== userId) return 'forbidden'

  await admin
    .from('routine_exercises')
    .delete()
    .eq('routine_id', routineId)
    .eq('exercise_id', exerciseId)

  return await getRoutineById(routineId)
}

export async function savePublicRoutine(routineId, userId) {
  return saveCommunityRoutine(routineId, userId)
}

export async function reorderRoutineExercises(routineId, exerciseIds, userId) {
  const admin = getAdminClient()
  const routine = await getRoutineById(routineId)
  if (!routine) return null
  if (routine.user_id !== userId) return 'forbidden'

  await admin.from('routine_exercises').delete().eq('routine_id', routineId)
  if (exerciseIds && exerciseIds.length > 0) {
    const links = exerciseIds.map((exId, idx) => ({
      routine_id: routineId,
      exercise_id: exId,
      order: idx + 1,
    }))
    await admin.from('routine_exercises').insert(links)
  }

  return await getRoutineById(routineId)
}

function formatRoutine(r) {

  const exercises = (r.routine_exercises || [])
    .map(re => re.exercises)
    .filter(Boolean)

  return {
    id: r.id,
    user_id: r.user_id,
    name: r.name,
    day_of_week: r.day_of_week,
    description: r.description,
    is_public: r.is_public,
    is_system: r.is_system,
    source_routine_id: r.source_routine_id,
    created_at: r.created_at || r.updated_at || null,
    updated_at: r.updated_at || null,
    exercises: exercises,
    exercise_count: exercises.length,
  }
}
