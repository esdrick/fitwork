// Mapeo cerrado: cada grupo muscular de la app cae en una de las 7 categorías
// con portada propia en /public/covers. Grupos sin equivalente directo caen
// en 'functional' (categoría más genérica) para no perder la señal.
const MUSCLE_GROUP_TO_CATEGORY = {
  'Pecho': 'chest',
  'Espalda': 'back',
  'Trapecio': 'back',
  'Hombros': 'shoulders',
  'Bíceps': 'arms',
  'Tríceps': 'arms',
  'Antebrazos': 'arms',
  'Piernas': 'legs',
  'Glúteos': 'legs',
  'Gemelos': 'legs',
  'Cardio': 'cardio',
  'Funcional': 'functional',
  'Abdominales': 'functional',
  'Otro': 'functional',
}

export const DEFAULT_COVER = '/covers/default.jpg'

export function coverUrlForCategory(category) {
  return category ? `/covers/${category}.jpg` : DEFAULT_COVER
}

// Cuenta, por categoría, cuántos ejercicios de la rutina pertenecen a ella
// (recorre todos los días de schedule).
function categoryFrequencies(routine, exercises) {
  const counts = {}
  const schedule = routine?.schedule || {}
  Object.values(schedule).forEach((dayExercises) => {
    ;(dayExercises || []).forEach((entry) => {
      const exercise = exercises.find((e) => e.id === parseInt(entry.exercise_id))
      const category = exercise?.muscle_group ? MUSCLE_GROUP_TO_CATEGORY[exercise.muscle_group] : null
      if (category) counts[category] = (counts[category] || 0) + 1
    })
  })
  return counts
}

// Para un array de rutinas (el carrusel visible) + el catálogo de ejercicios,
// devuelve { [routineId]: coverUrl } aplicando anti-repetición: si la
// categoría ganadora (o cualquier empatada en primer puesto) ya fue usada por
// una rutina anterior del mismo carrusel, se prueba la siguiente más
// frecuente hasta encontrar una libre. Si no hay ninguna libre, se repite la
// más frecuente. Rutinas vacías o sin categoría reconocible -> portada default.
export function assignRoutineCovers(routines, exercises) {
  const used = new Set()
  const result = {}

  ;(routines || []).forEach((routine) => {
    const counts = categoryFrequencies(routine, exercises || [])
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])

    if (entries.length === 0) {
      result[routine.id] = DEFAULT_COVER
      return
    }

    const free = entries.find(([category]) => !used.has(category))
    const [chosenCategory] = free || entries[0]
    used.add(chosenCategory)
    result[routine.id] = coverUrlForCategory(chosenCategory)
  })

  return result
}
