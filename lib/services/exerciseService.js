import { getAdminClient } from '../supabase/admin'

const INITIAL_EXERCISES = [
  // Pecho
  { name: 'Press de banca plano', muscle_group: 'Pecho', is_system: true },
  { name: 'Press de banca inclinado', muscle_group: 'Pecho', is_system: true },
  { name: 'Press con mancuernas plano', muscle_group: 'Pecho', is_system: true },
  { name: 'Press con mancuernas inclinado', muscle_group: 'Pecho', is_system: true },
  { name: 'Aperturas con mancuernas', muscle_group: 'Pecho', is_system: true },
  { name: 'Fondos en paralelas', muscle_group: 'Pecho', is_system: true },
  { name: 'Flexiones de brazos', muscle_group: 'Pecho', is_system: true },
  // Espalda
  { name: 'Dominadas', muscle_group: 'Espalda', is_system: true },
  { name: 'Jalón al pecho en polea', muscle_group: 'Espalda', is_system: true },
  { name: 'Remo con barra', muscle_group: 'Espalda', is_system: true },
  { name: 'Remo con mancuerna', muscle_group: 'Espalda', is_system: true },
  { name: 'Peso muerto', muscle_group: 'Espalda', is_system: true },
  { name: 'Remo en polea baja', muscle_group: 'Espalda', is_system: true },
  // Hombros
  { name: 'Press militar con barra', muscle_group: 'Hombros', is_system: true },
  { name: 'Press con mancuernas sentado', muscle_group: 'Hombros', is_system: true },
  { name: 'Elevaciones laterales', muscle_group: 'Hombros', is_system: true },
  { name: 'Elevaciones frontales', muscle_group: 'Hombros', is_system: true },
  { name: 'Pájaro con mancuernas', muscle_group: 'Hombros', is_system: true },
  { name: 'Face pull en polea', muscle_group: 'Hombros', is_system: true },
  // Bíceps
  { name: 'Curl con barra', muscle_group: 'Bíceps', is_system: true },
  { name: 'Curl con mancuernas alterno', muscle_group: 'Bíceps', is_system: true },
  { name: 'Curl martillo', muscle_group: 'Bíceps', is_system: true },
  { name: 'Curl en banco Scott', muscle_group: 'Bíceps', is_system: true },
  // Tríps
  { name: 'Extensión de tríceps en polea', muscle_group: 'Tríceps', is_system: true },
  { name: 'Press francés con barra Z', muscle_group: 'Tríceps', is_system: true },
  { name: 'Extensión sobre la cabeza con mancuerna', muscle_group: 'Tríceps', is_system: true },
  { name: 'Fondos entre bancos', muscle_group: 'Tríceps', is_system: true },
  // Piernas
  { name: 'Sentadilla con barra', muscle_group: 'Piernas', is_system: true },
  { name: 'Prensa de piernas', muscle_group: 'Piernas', is_system: true },
  { name: 'Extensión de cuádriceps', muscle_group: 'Piernas', is_system: true },
  { name: 'Curl femoral tumbado', muscle_group: 'Piernas', is_system: true },
  { name: 'Zancadas con mancuernas', muscle_group: 'Piernas', is_system: true },
  { name: 'Elevación de talones de pie', muscle_group: 'Piernas', is_system: true },
  // Abdomen
  { name: 'Crunch abdominal', muscle_group: 'Abdomen', is_system: true },
  { name: 'Elevación de piernas colgado', muscle_group: 'Abdomen', is_system: true },
  { name: 'Plancha abdominal', muscle_group: 'Abdomen', is_system: true },
  { name: 'Rueda abdominal', muscle_group: 'Abdomen', is_system: true },
]

export async function ensureSystemExercises() {
  const admin = getAdminClient()
  const { data: existing, error } = await admin
    .from('exercises')
    .select('id')
    .limit(1)

  if (error || !existing || existing.length === 0) {
    console.log('[Seed] Auto-seeding initial system exercises into Supabase DB...')
    await admin.from('exercises').insert(INITIAL_EXERCISES)
  }
}

export async function getExercises(userId) {
  const admin = getAdminClient()
  await ensureSystemExercises()

  let query = admin.from('exercises').select('*').order('name', { ascending: true })
  
  if (userId) {
    query = query.or(`is_system.eq.true,created_by.eq.${userId}`)
  } else {
    query = query.eq('is_system', true)
  }

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data || []
}

export async function getExerciseById(exerciseId, userId) {
  const admin = getAdminClient()
  const { data, error } = await admin
    .from('exercises')
    .select('*')
    .eq('id', exerciseId)
    .single()

  if (error || !data) return null
  if (data.is_system || data.created_by === userId) return data
  return null
}

export async function createExercise(exerciseData, userId) {
  const admin = getAdminClient()
  const payload = {
    name: exerciseData.name,
    muscle_group: exerciseData.muscle_group || 'Otros',
    youtube_video_id: exerciseData.youtube_video_id || null,
    gif_url: exerciseData.gif_url || null,
    created_by: userId,
    is_system: false,
  }

  const { data, error } = await admin
    .from('exercises')
    .insert([payload])
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function updateExercise(exerciseId, exerciseData, userId) {
  const admin = getAdminClient()
  const exercise = await getExerciseById(exerciseId, userId)
  if (!exercise) return null
  if (exercise.is_system) return 'system'
  if (exercise.created_by !== userId) return 'forbidden'

  const { data, error } = await admin
    .from('exercises')
    .update({
      name: exerciseData.name,
      muscle_group: exerciseData.muscle_group,
      youtube_video_id: exerciseData.youtube_video_id || null,
      gif_url: exerciseData.gif_url || null,
    })
    .eq('id', exerciseId)
    .select()
    .single()

  if (error) throw new Error(error.message)
  return data
}

export async function deleteExercise(exerciseId, userId) {
  const admin = getAdminClient()
  const exercise = await getExerciseById(exerciseId, userId)
  if (!exercise) return false
  if (exercise.is_system) return 'system'
  if (exercise.created_by !== userId) return 'forbidden'

  const { error } = await admin
    .from('exercises')
    .delete()
    .eq('id', exerciseId)

  if (error) throw new Error(error.message)
  return true
}
