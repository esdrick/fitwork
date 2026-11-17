// Motor de cálculo de calorías quemadas basado en MET (Compendium of Physical Activities)

export const DEFAULT_WEIGHT_KG = 70

export const ACTIVITY_TYPES = [
  {
    id: 'running',
    label: 'Correr',
    shortLabel: 'Correr',
    supportsDistance: true,
    supportsVideo: false,
    defaultTitle: 'Carrera',
    metByIntensity: { low: 7.0, moderate: 9.8, high: 11.5, max: 13.5 },
  },
  {
    id: 'walking',
    label: 'Caminar',
    shortLabel: 'Caminar',
    supportsDistance: true,
    supportsVideo: false,
    defaultTitle: 'Caminata',
    metByIntensity: { low: 2.8, moderate: 3.8, high: 4.8, max: 5.8 },
  },
  {
    id: 'cycling',
    label: 'Ciclismo / Bici',
    shortLabel: 'Bici',
    supportsDistance: true,
    supportsVideo: false,
    defaultTitle: 'Ciclismo',
    metByIntensity: { low: 4.5, moderate: 7.5, high: 9.5, max: 11.5 },
  },
  {
    id: 'video',
    label: 'Aeróbico / Vídeo',
    shortLabel: 'Vídeo',
    supportsDistance: false,
    supportsVideo: true,
    defaultTitle: 'Aeróbico con vídeo',
    metByIntensity: { low: 4.8, moderate: 6.8, high: 8.5, max: 10.0 },
  },
  {
    id: 'hiit',
    label: 'HIIT / Circuito',
    shortLabel: 'HIIT',
    supportsDistance: false,
    supportsVideo: true,
    defaultTitle: 'Sesión HIIT',
    metByIntensity: { low: 6.5, moderate: 8.5, high: 10.5, max: 12.0 },
  },
  {
    id: 'swimming',
    label: 'Natación',
    shortLabel: 'Nadar',
    supportsDistance: true,
    supportsVideo: false,
    defaultTitle: 'Natación',
    metByIntensity: { low: 5.8, moderate: 7.5, high: 9.8, max: 11.0 },
  },
  {
    id: 'sport',
    label: 'Deporte',
    shortLabel: 'Deporte',
    supportsDistance: false,
    supportsVideo: false,
    defaultTitle: 'Deporte',
    metByIntensity: { low: 5.0, moderate: 7.0, high: 8.8, max: 10.5 },
  },
  {
    id: 'mobility',
    label: 'Movilidad / Yoga',
    shortLabel: 'Yoga',
    supportsDistance: false,
    supportsVideo: true,
    defaultTitle: 'Movilidad / Yoga',
    metByIntensity: { low: 2.5, moderate: 3.2, high: 4.0, max: 5.0 },
  },
  {
    id: 'functional',
    label: 'Funcional / Calistenia',
    shortLabel: 'Funcional',
    supportsDistance: false,
    supportsVideo: true,
    defaultTitle: 'Entrenamiento funcional',
    metByIntensity: { low: 5.5, moderate: 7.2, high: 8.8, max: 10.5 },
  },
  {
    id: 'other',
    label: 'Otro',
    shortLabel: 'Otro',
    supportsDistance: true,
    supportsVideo: true,
    defaultTitle: 'Actividad extra',
    metByIntensity: { low: 4.0, moderate: 5.5, high: 7.5, max: 9.0 },
  },
]

export const INTENSITY_LEVELS = [
  { id: 'low', label: 'Suave' },
  { id: 'moderate', label: 'Moderada' },
  { id: 'high', label: 'Intensa' },
  { id: 'max', label: 'Máxima' },
]

export function getActivityMeta(activityType) {
  return ACTIVITY_TYPES.find(a => a.id === activityType) || ACTIVITY_TYPES[ACTIVITY_TYPES.length - 1]
}

function getRunningMetFromSpeed(speedKmh) {
  if (speedKmh < 6.5) return 6.0
  if (speedKmh < 8.0) return 8.3
  if (speedKmh < 9.7) return 9.8
  if (speedKmh < 11.3) return 11.0
  if (speedKmh < 12.9) return 11.8
  if (speedKmh < 14.5) return 12.8
  if (speedKmh < 16.1) return 14.5
  return 16.0
}

function getWalkingMetFromSpeed(speedKmh) {
  if (speedKmh < 3.5) return 2.8
  if (speedKmh < 4.8) return 3.5
  if (speedKmh < 5.6) return 4.3
  if (speedKmh < 6.5) return 5.0
  return 6.0
}

function getCyclingMetFromSpeed(speedKmh) {
  if (speedKmh < 16) return 4.5
  if (speedKmh < 19.5) return 6.8
  if (speedKmh < 22.5) return 8.0
  if (speedKmh < 26) return 10.0
  if (speedKmh < 30.5) return 12.0
  return 15.8
}

export function formatPace(minPerKm) {
  if (!minPerKm || !isFinite(minPerKm) || minPerKm <= 0) return null
  const mins = Math.floor(minPerKm)
  const secs = Math.round((minPerKm - mins) * 60)
  const paddedSecs = secs === 60 ? '00' : String(secs).padStart(2, '0')
  const finalMins = secs === 60 ? mins + 1 : mins
  return `${finalMins}:${paddedSecs} min/km`
}

/**
 * Calcula las calorías quemadas usando MET * peso (kg) * duración (horas).
 * Cuando hay distancia + duración en correr/caminar/ciclismo, ajusta el MET por velocidad real.
 */
export function calculateCaloriesBurned({
  activityType = 'other',
  durationMinutes = 0,
  distanceKm = 0,
  intensity = 'moderate',
  weightKg = DEFAULT_WEIGHT_KG,
}) {
  const mins = parseFloat(durationMinutes) || 0
  const dist = parseFloat(distanceKm) || 0
  const weight = parseFloat(weightKg) > 0 ? parseFloat(weightKg) : DEFAULT_WEIGHT_KG

  if (mins <= 0) {
    return { calories: 0, met: 0, speedKmh: null, paceMinPerKm: null, weightUsed: weight }
  }

  let met
  let speedKmh = null
  let paceMinPerKm = null

  if (dist > 0) {
    speedKmh = dist / (mins / 60)
    paceMinPerKm = mins / dist
  }

  if (speedKmh !== null && activityType === 'running') {
    met = getRunningMetFromSpeed(speedKmh)
  } else if (speedKmh !== null && activityType === 'walking') {
    met = getWalkingMetFromSpeed(speedKmh)
  } else if (speedKmh !== null && activityType === 'cycling') {
    met = getCyclingMetFromSpeed(speedKmh)
  } else if (activityType === 'strength') {
    const strengthMets = { low: 3.5, moderate: 5.0, high: 6.0, max: 7.0 }
    met = strengthMets[intensity] || 5.0
  } else {
    const meta = getActivityMeta(activityType)
    met = meta.metByIntensity[intensity] || meta.metByIntensity.moderate
  }

  const calories = Math.max(1, Math.round(met * weight * (mins / 60)))

  return {
    calories,
    met,
    speedKmh: speedKmh !== null ? Math.round(speedKmh * 10) / 10 : null,
    paceMinPerKm,
    weightUsed: weight,
  }
}

export function decodeNotesMeta(rawNotes) {
  if (!rawNotes || typeof rawNotes !== 'string') return {}
  const match = rawNotes.match(/\n?<!--FITWORK_META:([\s\S]*?)-->/)
  if (!match) return {}
  try {
    return JSON.parse(match[1]) || {}
  } catch {
    return {}
  }
}

export function isExtraWorkout(workout) {
  if (!workout) return false
  if (workout.is_extra) return true
  if (workout.routine_id) return false
  if (typeof workout.notes === 'string' && workout.notes.includes('<!--FITWORK_META:')) {
    const meta = decodeNotesMeta(workout.notes)
    if (meta.is_extra) return true
  }
  return Boolean(
    (workout.activity_type && workout.activity_type !== 'strength') ||
    workout.title ||
    workout.video_url ||
    workout.distance_km
  )
}

export function getWorkoutDisplayTitle(workout, routines = []) {
  if (!workout) return 'Entrenamiento'
  if (workout.title) return workout.title
  if (typeof workout.notes === 'string' && workout.notes.includes('<!--FITWORK_META:')) {
    const meta = decodeNotesMeta(workout.notes)
    if (meta.title) return meta.title
  }
  if (workout.routine?.name) return workout.routine.name
  if (workout.routine_id) {
    const found = routines.find(r => r.id === workout.routine_id)
    if (found?.name) return found.name
  }
  if (workout.activity_type && workout.activity_type !== 'strength') {
    return getActivityMeta(workout.activity_type).defaultTitle
  }
  return 'Entrenamiento'
}

export function getWorkoutCalories(workout, weightKg = DEFAULT_WEIGHT_KG) {
  if (!workout) return 0
  let cal = workout.calories_burned
  if (typeof cal !== 'number' && typeof workout.notes === 'string' && workout.notes.includes('<!--FITWORK_META:')) {
    const meta = decodeNotesMeta(workout.notes)
    if (typeof meta.calories_burned === 'number') cal = meta.calories_burned
  }
  if (typeof cal === 'number' && cal > 0) {
    return Math.round(cal)
  }
  // Sumar calorías si existen en sets
  let setsCal = 0
  if (Array.isArray(workout.exercises)) {
    for (const ex of workout.exercises) {
      for (const s of (ex.sets || [])) {
        if (s.calories) setsCal += Number(s.calories) || 0
      }
    }
  }
  if (setsCal > 0) return Math.round(setsCal)

  const mins = Number(workout.duration_minutes) || 0
  if (mins <= 0) return 0

  const type = workout.activity_type || (workout.routine_id ? 'strength' : 'other')
  const { calories } = calculateCaloriesBurned({
    activityType: type,
    durationMinutes: mins,
    distanceKm: workout.distance_km || 0,
    intensity: workout.intensity || 'moderate',
    weightKg,
  })
  return calories
}

export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ]
  for (const regex of patterns) {
    const match = trimmed.match(regex)
    if (match && match[1]) return match[1]
  }
  return null
}

export function getYouTubeThumbnail(url) {
  const id = extractYouTubeId(url)
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : null
}
