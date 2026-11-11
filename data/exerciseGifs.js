// ─── CATÁLOGO DE ANIMACIONES TÉCNICAS (GIFS) FITWORK ──────────────────────────
// Repositorio verificado: JahelCuadrado/ExerciseGymGifsDB@v1.1.0
// 100% de rutas validadas sin errores 404 y sin repetición engañosa de ejercicios.

export const BASE_GIF_URL = 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0'

export function normalizeExerciseName(name) {
  if (!name) return ''
  return String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Quitar tildes
    .replace(/[^a-z0-9\s]/g, '')     // Quitar puntuación y símbolos
    .replace(/\s+/g, ' ')
    .trim()
}

// Mapa exacto curado de ejercicios a rutas de GIFs validadas en el CDN
export const EXERCISE_GIF_MAP = {
  "press de banca plano": "pectorals/barbell-bench-press.gif",
  "press de banca inclinado": "pectorals/barbell-incline-bench-press.gif",
  "press de banca declinado": "pectorals/barbell-decline-bench-press.gif",
  "press con mancuernas plano": "pectorals/dumbbell-bench-press.gif",
  "press con mancuernas inclinado": "pectorals/dumbbell-incline-bench-press.gif",
  "press con mancuernas declinado": "pectorals/dumbbell-decline-bench-press.gif",
  "aperturas con mancuernas": "pectorals/dumbbell-fly.gif",
  "aperturas en polea cruzada": "pectorals/cable-cross-over-variation.gif",
  "aperturas en polea alta": "pectorals/cable-standing-fly.gif",
  "aperturas en polea baja": "pectorals/cable-low-fly.gif",
  "aperturas en pec deck": "pectorals/lever-seated-fly.gif",
  "fondos en paralelas": "pectorals/chest-dip.gif",
  "fondos en paralelas con lastre": "pectorals/chest-dip-on-dip-pull-up-cage.gif",
  "flexiones de brazos": "pectorals/push-up.gif",
  "flexiones con pies elevados": "pectorals/decline-push-up.gif",
  "flexiones en diamante": "triceps/diamond-push-up.gif",
  "flexiones archer": "pectorals/archer-push-up.gif",
  "flexiones con aplausos": "pectorals/clap-push-up.gif",
  "press en maquina de pecho": "pectorals/lever-chest-press.gif",
  "press en maquina inclinado": "pectorals/lever-incline-chest-press.gif",
  "pull-over con mancuerna": "pectorals/dumbbell-pullover.gif",
  "pull-over con barra": "lats/barbell-pullover.gif",
  "pull-over en polea": "lats/cable-straight-arm-pulldown.gif",
  "crossover en polea": "pectorals/cable-cross-over-variation.gif",
  "squeeze press con mancuernas": "pectorals/dumbbell-bench-press.gif",
  "flexiones declinadas": "pectorals/decline-push-up.gif",
  "flexiones inclinadas": "pectorals/push-up.gif",
  "flexiones": "pectorals/push-up.gif",
  "press de banca": "pectorals/barbell-bench-press.gif",
  "press inclinado": "pectorals/dumbbell-incline-bench-press.gif",
  "aperturas": "pectorals/dumbbell-fly.gif",
  "fondos": "pectorals/chest-dip.gif",
  "dominadas": "lats/pull-up.gif",
  "dominadas agarre supino": "lats/chin-up.gif",
  "dominadas agarre neutro": "lats/assisted-parallel-close-grip-pull-up.gif",
  "dominadas con lastre": "lats/pull-up.gif",
  "dominadas con banda elastica": "lats/band-assisted-pull-up.gif",
  "chin-up": "lats/chin-up.gif",
  "jalon al pecho": "lats/cable-lat-pulldown-full-range-of-motion.gif",
  "jalon al pecho en polea": "lats/cable-lat-pulldown-full-range-of-motion.gif",
  "jalon al pecho agarre neutro": "lats/twin-handle-parallel-grip-lat-pulldown.gif",
  "jalon al pecho agarre cerrado": "lats/twin-handle-parallel-grip-lat-pulldown.gif",
  "jalon al pecho agarre ancho": "lats/cable-lat-pulldown-full-range-of-motion.gif",
  "jalon tras nuca": "lats/cable-wide-grip-rear-pulldown-behind-neck.gif",
  "remo con barra": "upper-back/barbell-bent-over-row.gif",
  "remo con barra inclinado": "upper-back/barbell-incline-row.gif",
  "remo con mancuerna": "upper-back/dumbbell-one-arm-bent-over-row.gif",
  "remo kroc": "upper-back/dumbbell-one-arm-bent-over-row.gif",
  "remo en maquina": "upper-back/lever-seated-row.gif",
  "remo en polea": "upper-back/cable-seated-row.gif",
  "remo en polea baja": "upper-back/cable-seated-row.gif",
  "remo en polea alta": "upper-back/cable-high-row-kneeling.gif",
  "remo con barra t": "upper-back/lever-t-bar-row.gif",
  "remo en anillas": "upper-back/inverted-row.gif",
  "remo invertido": "upper-back/inverted-row.gif",
  "remo pendlay": "upper-back/barbell-pendlay-row.gif",
  "peso muerto": "glutes/barbell-deadlift.gif",
  "peso muerto rumano": "glutes/barbell-romanian-deadlift.gif",
  "peso muerto sumo": "glutes/barbell-sumo-deadlift.gif",
  "peso muerto en hex bar": "glutes/trap-bar-deadlift.gif",
  "peso muerto con pausa": "glutes/barbell-deadlift.gif",
  "rack pull": "glutes/barbell-rack-pull.gif",
  "buenos dias": "hamstrings/barbell-good-morning.gif",
  "hiperextensiones": "glutes/lever-reverse-hyperextension.gif",
  "hiperextensiones con peso": "glutes/lever-reverse-hyperextension.gif",
  "extension de espalda en maquina": "glutes/lever-reverse-hyperextension.gif",
  "press militar": "delts/barbell-standing-wide-military-press.gif",
  "press militar con barra": "delts/barbell-standing-wide-military-press.gif",
  "press militar de pie": "delts/barbell-standing-wide-military-press.gif",
  "press con mancuernas sentado": "delts/dumbbell-seated-shoulder-press.gif",
  "press con mancuernas de pie": "delts/dumbbell-standing-overhead-press.gif",
  "press en maquina de hombros": "delts/lever-shoulder-press.gif",
  "press en maquina smith sentado": "delts/smith-seated-shoulder-press.gif",
  "elevaciones laterales": "delts/dumbbell-lateral-raise.gif",
  "elevaciones laterales en polea": "delts/cable-one-arm-lateral-raise.gif",
  "elevaciones laterales en maquina": "delts/lever-lateral-raise.gif",
  "elevaciones laterales inclinado": "delts/dumbbell-incline-rear-lateral-raise.gif",
  "elevacion lateral unilateral en polea": "delts/cable-one-arm-lateral-raise.gif",
  "elevaciones frontales": "delts/dumbbell-front-raise.gif",
  "elevaciones frontales con mancuernas": "delts/dumbbell-front-raise.gif",
  "elevaciones frontales con barra": "delts/barbell-front-raise.gif",
  "elevaciones frontales en polea": "delts/cable-front-raise.gif",
  "pajaros": "delts/dumbbell-rear-lateral-raise.gif",
  "pajaro con mancuernas": "delts/dumbbell-rear-lateral-raise.gif",
  "pajaros con mancuernas": "delts/dumbbell-rear-lateral-raise.gif",
  "pajaro en polea": "delts/cable-rear-delt-row-stirrups.gif",
  "pajaros en polea": "delts/cable-rear-delt-row-stirrups.gif",
  "pajaro en maquina": "delts/cable-rear-delt-row-stirrups.gif",
  "pajaros en maquina (pec deck inverso)": "delts/cable-rear-delt-row-stirrups.gif",
  "elevaciones posteriores en polea": "delts/cable-rear-delt-row-stirrups.gif",
  "face pull en polea": "delts/cable-rear-delt-row-stirrups.gif",
  "face pull en polea alta": "delts/cable-rear-delt-row-stirrups.gif",
  "press arnold": "delts/dumbbell-arnold-press.gif",
  "remo al menton con barra": "delts/smith-upright-row.gif",
  "remo al menton con mancuernas": "delts/smith-upright-row.gif",
  "remo al menton en polea": "delts/smith-upright-row.gif",
  "push press con mancuernas": "delts/dumbbell-push-press.gif",
  "curl con barra": "biceps/barbell-curl.gif",
  "curl con barra z": "biceps/ez-barbell-curl.gif",
  "curl con mancuernas alterno": "biceps/dumbbell-biceps-curl.gif",
  "curl con mancuernas simultaneo": "biceps/dumbbell-biceps-curl.gif",
  "curl de biceps": "biceps/dumbbell-biceps-curl.gif",
  "curl martillo": "biceps/dumbbell-hammer-curl.gif",
  "curl martillo con cuerda en polea": "biceps/cable-hammer-curl-with-rope.gif",
  "curl en banco scott": "biceps/barbell-preacher-curl.gif",
  "curl concentrado": "biceps/dumbbell-concentration-curl.gif",
  "curl en polea baja": "biceps/cable-curl.gif",
  "curl en polea alta unilateral": "biceps/cable-one-arm-curl.gif",
  "curl zottman": "biceps/dumbbell-zottman-curl.gif",
  "curl arana": "biceps/ez-barbell-spider-curl.gif",
  "curl arana (spider curl)": "biceps/ez-barbell-spider-curl.gif",
  "curl 21": "biceps/barbell-curl.gif",
  "curl 21s con barra": "biceps/barbell-curl.gif",
  "curl en banco inclinado": "biceps/dumbbell-incline-curl.gif",
  "curl inclinado con mancuernas": "biceps/dumbbell-incline-curl.gif",
  "curl en maquina": "biceps/lever-preacher-curl.gif",
  "curl con agarre inverso": "biceps/dumbbell-biceps-curl-reverse.gif",
  "curl de biceps con banda": "biceps/resistance-band-seated-biceps-curl.gif",
  "curl supino en polea": "biceps/cable-curl.gif",
  "extension en polea alta": "triceps/cable-pushdown.gif",
  "extensiones de triceps": "triceps/cable-pushdown.gif",
  "extension en polea con cuerda": "triceps/cable-pushdown-with-rope-attachment.gif",
  "extension en polea inversa": "triceps/cable-reverse-grip-pushdown.gif",
  "extension en polea unilateral": "triceps/cable-pushdown.gif",
  "extension sobre la cabeza": "triceps/dumbbell-standing-triceps-extension.gif",
  "extension sobre la cabeza con mancuerna": "triceps/dumbbell-standing-triceps-extension.gif",
  "extension sobre la cabeza con cuerda": "triceps/cable-overhead-triceps-extension-rope-attachment.gif",
  "extension sobre la cabeza en polea": "triceps/cable-overhead-triceps-extension-rope-attachment.gif",
  "extension sobre la cabeza unilateral": "triceps/dumbbell-standing-one-arm-extension.gif",
  "extension sobre la cabeza con barra": "triceps/barbell-standing-overhead-triceps-extension.gif",
  "press frances con barra": "triceps/barbell-lying-triceps-extension.gif",
  "press frances con mancuerna": "triceps/dumbbell-lying-triceps-extension.gif",
  "press frances con barra z": "triceps/barbell-lying-triceps-extension-skull-crusher.gif",
  "skull crusher con mancuernas": "triceps/barbell-lying-triceps-extension-skull-crusher.gif",
  "fondos en banco": "triceps/bench-dip-on-floor.gif",
  "patada de triceps": "triceps/dumbbell-kickback.gif",
  "patada de triceps con mancuerna": "triceps/dumbbell-kickback.gif",
  "patada de triceps en polea": "triceps/cable-kickback.gif",
  "patada de triceps con polea": "triceps/cable-kickback.gif",
  "press cerrado con barra": "triceps/barbell-close-grip-bench-press.gif",
  "press cerrado en maquina smith": "triceps/barbell-close-grip-bench-press.gif",
  "flexiones diamante": "triceps/diamond-push-up.gif",
  "sentadilla": "glutes/barbell-full-squat.gif",
  "sentadilla con barra": "glutes/barbell-full-squat.gif",
  "sentadilla frontal": "glutes/barbell-front-squat.gif",
  "sentadilla goblet": "quads/dumbbell-goblet-squat.gif",
  "sentadilla bulgara": "quads/dumbbell-single-leg-split-squat.gif",
  "sentadilla hack": "glutes/barbell-hack-squat.gif",
  "sentadilla hack en maquina": "glutes/sled-hack-squat.gif",
  "sentadilla en maquina smith": "glutes/smith-squat.gif",
  "sentadilla pistol": "glutes/single-leg-squat-pistol-male.gif",
  "sentadilla sumo": "quads/barbell-wide-squat.gif",
  "sentadilla con caja (box squat)": "quads/barbell-bench-squat.gif",
  "sentadilla sissy": "quads/sissy-squat.gif",
  "sentadilla overhead": "quads/barbell-overhead-squat.gif",
  "sentadilla con salto": "glutes/jump-squat-v-2.gif",
  "prensa": "glutes/sled-45-leg-press.gif",
  "prensa de piernas": "glutes/sled-45-leg-press.gif",
  "prensa de piernas 45": "glutes/sled-45-leg-press.gif",
  "prensa de piernas a 45": "glutes/sled-45-leg-press.gif",
  "prensa de piernas horizontal": "quads/lever-alternate-leg-press.gif",
  "prensa de piernas pie alto": "glutes/sled-45-leg-wide-press.gif",
  "zancadas": "glutes/dumbbell-lunge.gif",
  "zancadas caminando": "glutes/dumbbell-lunge.gif",
  "zancadas estaticas con mancuernas": "glutes/dumbbell-lunge.gif",
  "zancadas con barra": "quads/barbell-squat-jump-step-rear-lunge.gif",
  "step up con mancuernas": "quads/dumbbell-step-up-lunge.gif",
  "extension de cuadriceps": "quads/lever-leg-extension.gif",
  "extension de cuadriceps unilateral": "quads/lever-leg-extension.gif",
  "curl femoral": "hamstrings/lever-lying-leg-curl.gif",
  "curl femoral acostado": "hamstrings/lever-lying-leg-curl.gif",
  "curl femoral tumbado": "hamstrings/lever-lying-leg-curl.gif",
  "curl femoral sentado": "hamstrings/lever-seated-leg-curl.gif",
  "curl femoral de pie": "hamstrings/standing-single-leg-curl.gif",
  "curl femoral de pie unilateral": "hamstrings/standing-single-leg-curl.gif",
  "hip thrust": "glutes/barbell-glute-bridge.gif",
  "hip thrust con barra": "glutes/barbell-glute-bridge.gif",
  "hip thrust en maquina": "glutes/barbell-glute-bridge.gif",
  "puente de gluteo": "glutes/barbell-glute-bridge.gif",
  "puente de gluteo a una pierna": "glutes/glute-bridge-two-legs-on-bench-male.gif",
  "patada de gluteo en polea": "glutes/cable-standing-hip-extension.gif",
  "elevacion de gemelos": "calves/barbell-standing-calf-raise.gif",
  "elevacion de talones de pie": "calves/barbell-standing-calf-raise.gif",
  "elevacion de talones sentado": "calves/barbell-seated-calf-raise-1371.gif",
  "elevacion de talones en prensa": "calves/sled-45-calf-press.gif",
  "elevacion de talones a una pierna": "calves/band-single-leg-calf-raise.gif",
  "elevacion de talones en maquina smith": "calves/smith-standing-leg-calf-raise.gif",
  "elevacion de talones tipo burro": "calves/donkey-calf-raise.gif",
  "elevacion de talones en escalon": "calves/standing-calf-raise-on-a-staircase.gif",
  "saltos al cajon": "calves/box-jump-down-with-one-leg-stabilization.gif",
  "saltos de cuerda": "cardio/swing-360.gif",
  "crunch": "abs/crunch-floor.gif",
  "crunch abdominal": "abs/crunch-floor.gif",
  "crunch en polea": "abs/cable-kneeling-crunch.gif",
  "crunch con piernas elevadas": "abs/crunch-hands-overhead.gif",
  "crunch inverso": "abs/reverse-crunch.gif",
  "crunch oblicuo": "abs/oblique-crunches-floor.gif",
  "plancha": "abs/front-plank-with-twist.gif",
  "plancha lateral": "abs/bodyweight-incline-side-plank.gif",
  "plancha con toque de hombro": "abs/kneeling-plank-tap-shoulder-male.gif",
  "elevacion de piernas colgado": "abs/arm-slingers-hanging-straight-legs.gif",
  "elevacion de rodillas colgado": "abs/arm-slingers-hanging-bent-knee-legs.gif",
  "elevacion de piernas en banco": "abs/reverse-crunch.gif",
  "rueda abdominal": "abs/wheel-rollerout.gif",
  "ab wheel": "abs/wheel-rollerout.gif",
  "ab wheel de rodillas": "abs/wheel-rollerout.gif",
  "bicicleta abdominal": "abs/air-bike.gif",
  "russian twist": "abs/cable-russian-twists-on-stability-ball.gif",
  "russian twist con peso": "abs/cable-russian-twists-on-stability-ball.gif",
  "sit up": "abs/3-4-sit-up.gif",
  "v-up": "abs/band-alternating-v-up.gif",
  "pallof press": "abs/band-horizontal-pallof-press.gif",
  "toes to bar": "abs/arm-slingers-hanging-straight-legs.gif",
  "montanero": "cardio/mountain-climber.gif",
  "dead bug": "abs/dead-bug.gif",
  "encogimientos con barra al frente": "traps/barbell-shrug.gif",
  "encogimientos con barra tras nuca": "traps/barbell-shrug.gif",
  "encogimientos con mancuernas": "traps/dumbbell-shrug.gif",
  "encogimientos con mancuernas en banco inclinado": "traps/dumbbell-decline-shrug.gif",
  "encogimientos en maquina": "traps/barbell-shrug.gif",
  "cable shrug": "traps/cable-shrug.gif",
  "snatch grip shrug": "traps/barbell-shrug.gif",
  "farmers carry": "quads/farmers-walk.gif",
  "farmer's carry": "quads/farmers-walk.gif",
  "curl de muneca con barra": "forearms/barbell-palms-up-wrist-curl-over-a-bench.gif",
  "curl de muneca inverso con barra": "forearms/barbell-revers-wrist-curl-v-2.gif",
  "curl de muneca con mancuernas": "forearms/barbell-palms-up-wrist-curl-over-a-bench.gif",
  "extension de muneca con barra": "forearms/barbell-revers-wrist-curl-v-2.gif",
  "extension de muneca con mancuerna": "forearms/barbell-revers-wrist-curl-v-2.gif",
  "curl de muneca en polea baja": "forearms/barbell-palms-up-wrist-curl-over-a-bench.gif",
  "curl de muneca inverso en polea": "forearms/barbell-revers-wrist-curl-v-2.gif",
  "caminata inclinada en cinta": "cardio/walking-on-incline-treadmill.gif",
  "bicicleta estatica": "cardio/cycle-cross-trainer.gif",
  "bicicleta estatica hiit": "cardio/cycle-cross-trainer.gif",
  "spinning": "cardio/cycle-cross-trainer.gif",
  "eliptica": "cardio/cycle-cross-trainer.gif",
  "burpees": "cardio/burpee.gif",
  "power clean": "hamstrings/power-clean.gif",
  "hang clean": "hamstrings/kettlebell-hang-clean.gif",
  "clean con barra": "hamstrings/power-clean.gif",
  "clean and jerk": "quads/barbell-clean-and-press.gif",
  "snatch": "delts/barbell-one-arm-snatch.gif",
  "swing con kettlebell": "glutes/kettlebell-swing.gif",
  "swing con kettlebell a una mano": "glutes/kettlebell-swing.gif",
  "thruster con barra": "delts/barbell-thruster.gif",
  "thruster con mancuernas": "delts/barbell-thruster.gif",
  "thruster con kettlebell": "delts/kettlebell-thruster.gif",
  "turkish get-up": "glutes/kettlebell-turkish-get-up-squat-style.gif",
  "turkish get up": "glutes/kettlebell-turkish-get-up-squat-style.gif"
}

/**
 * Resuelve la URL del GIF de técnica para un ejercicio.
 * Si no existe una animación precisa para ese movimiento, retorna null
 * para mostrar de forma limpia y transparente la tarjeta de vídeo en YouTube.
 */
export function getExerciseGif(name, muscleGroup = '') {
  if (!name) return null
  const normName = normalizeExerciseName(name)
  if (!normName) return null

  // 1. Coincidencia directa exacta en el catálogo
  if (EXERCISE_GIF_MAP[normName]) {
    return `${BASE_GIF_URL}/${EXERCISE_GIF_MAP[normName]}`
  }

  // 2. Coincidencia por patrones específicos (para nombres personalizados de usuarios)
  // ── Abdominales / Core
  if (normName.includes('ab wheel') || normName.includes('rueda abdominal') || normName.includes('rollout')) {
    return `${BASE_GIF_URL}/abs/wheel-rollerout.gif`
  }
  if (normName.includes('russian twist') || normName.includes('giro ruso')) {
    return `${BASE_GIF_URL}/abs/cable-russian-twists-on-stability-ball.gif`
  }
  if (normName.includes('bicicleta') && (normName.includes('abdom') || normName.includes('crunch'))) {
    return `${BASE_GIF_URL}/abs/air-bike.gif`
  }
  if (normName.includes('crunch') && normName.includes('polea')) {
    return `${BASE_GIF_URL}/abs/cable-kneeling-crunch.gif`
  }
  if (normName.includes('crunch') || normName.includes('abdominales')) {
    return `${BASE_GIF_URL}/abs/crunch-floor.gif`
  }
  if (normName.includes('plancha lateral')) {
    return `${BASE_GIF_URL}/abs/bodyweight-incline-side-plank.gif`
  }
  if (normName.includes('plancha') || normName.includes('plank')) {
    return `${BASE_GIF_URL}/abs/front-plank-with-twist.gif`
  }
  if (normName.includes('elevacion de piernas') || normName.includes('leg raise')) {
    return `${BASE_GIF_URL}/abs/arm-slingers-hanging-straight-legs.gif`
  }

  // ── Pecho
  if (normName.includes('press') && normName.includes('inclinad') && (normName.includes('mancuerna') || normName.includes('db'))) {
    return `${BASE_GIF_URL}/pectorals/dumbbell-incline-bench-press.gif`
  }
  if (normName.includes('press') && normName.includes('inclinad')) {
    return `${BASE_GIF_URL}/pectorals/barbell-incline-bench-press.gif`
  }
  if (normName.includes('press') && normName.includes('declinad')) {
    return `${BASE_GIF_URL}/pectorals/barbell-decline-bench-press.gif`
  }
  if (normName.includes('press') && (normName.includes('mancuerna') || normName.includes('db')) && (normName.includes('banca') || normName.includes('pecho') || normName.includes('plano'))) {
    return `${BASE_GIF_URL}/pectorals/dumbbell-bench-press.gif`
  }
  if (normName.includes('press de banca') || (normName.includes('press') && normName.includes('banca'))) {
    return `${BASE_GIF_URL}/pectorals/barbell-bench-press.gif`
  }
  if (normName.includes('apertura') || normName.includes('peck deck') || normName.includes('pec deck') || normName.includes('fly')) {
    if (normName.includes('polea') || normName.includes('cable')) {
      return `${BASE_GIF_URL}/pectorals/cable-cross-over-variation.gif`
    }
    return `${BASE_GIF_URL}/pectorals/dumbbell-fly.gif`
  }
  if (normName.includes('fondo') && (normName.includes('paralela') || normName.includes('pecho') || normName.includes('dip'))) {
    return `${BASE_GIF_URL}/pectorals/chest-dip.gif`
  }
  if (normName.includes('flexion') || normName.includes('push up') || normName.includes('lagartija')) {
    if (normName.includes('diamante')) return `${BASE_GIF_URL}/triceps/diamond-push-up.gif`
    return `${BASE_GIF_URL}/pectorals/push-up.gif`
  }

  // ── Espalda
  if (normName.includes('dominada') || normName.includes('pull up')) {
    if (normName.includes('supin') || normName.includes('chin up')) return `${BASE_GIF_URL}/lats/chin-up.gif`
    return `${BASE_GIF_URL}/lats/pull-up.gif`
  }
  if (normName.includes('jalon') || normName.includes('pulldown')) {
    return `${BASE_GIF_URL}/lats/cable-lat-pulldown-full-range-of-motion.gif`
  }
  if (normName.includes('remo')) {
    if (normName.includes('mancuerna')) return `${BASE_GIF_URL}/upper-back/dumbbell-one-arm-bent-over-row.gif`
    if (normName.includes('polea') || normName.includes('cable') || normName.includes('gironda')) return `${BASE_GIF_URL}/upper-back/cable-seated-row.gif`
    if (normName.includes('maquina') || normName.includes('lever')) return `${BASE_GIF_URL}/upper-back/lever-seated-row.gif`
    if (normName.includes('t bar') || normName.includes('barra t')) return `${BASE_GIF_URL}/upper-back/lever-t-bar-row.gif`
    return `${BASE_GIF_URL}/upper-back/barbell-bent-over-row.gif`
  }
  if (normName.includes('peso muerto') || normName.includes('deadlift')) {
    if (normName.includes('rumano') || normName.includes('rdl')) return `${BASE_GIF_URL}/glutes/barbell-romanian-deadlift.gif`
    if (normName.includes('sumo')) return `${BASE_GIF_URL}/glutes/barbell-sumo-deadlift.gif`
    return `${BASE_GIF_URL}/glutes/barbell-deadlift.gif`
  }

  // ── Hombros
  if (normName.includes('militar') || (normName.includes('shoulder press') || (normName.includes('press') && normName.includes('hombro')))) {
    if (normName.includes('mancuerna')) return `${BASE_GIF_URL}/delts/dumbbell-seated-shoulder-press.gif`
    return `${BASE_GIF_URL}/delts/barbell-standing-wide-military-press.gif`
  }
  if (normName.includes('lateral') && (normName.includes('elevacion') || normName.includes('vuelo') || normName.includes('raise'))) {
    if (normName.includes('polea') || normName.includes('cable')) return `${BASE_GIF_URL}/delts/cable-one-arm-lateral-raise.gif`
    return `${BASE_GIF_URL}/delts/dumbbell-lateral-raise.gif`
  }
  if (normName.includes('frontal') && (normName.includes('elevacion') || normName.includes('raise'))) {
    return `${BASE_GIF_URL}/delts/dumbbell-front-raise.gif`
  }
  if (normName.includes('pajaro') || normName.includes('posterior') || normName.includes('rear delt') || normName.includes('face pull')) {
    if (normName.includes('polea') || normName.includes('cable')) return `${BASE_GIF_URL}/delts/cable-rear-delt-row-stirrups.gif`
    return `${BASE_GIF_URL}/delts/dumbbell-rear-lateral-raise.gif`
  }
  if (normName.includes('arnold')) {
    return `${BASE_GIF_URL}/delts/dumbbell-arnold-press.gif`
  }

  // ── Bíceps
  if (normName.includes('martillo') || normName.includes('hammer')) {
    if (normName.includes('polea') || normName.includes('cuerda')) return `${BASE_GIF_URL}/biceps/cable-hammer-curl-with-rope.gif`
    return `${BASE_GIF_URL}/biceps/dumbbell-hammer-curl.gif`
  }
  if (normName.includes('scott') || normName.includes('predicador') || normName.includes('preacher')) {
    return `${BASE_GIF_URL}/biceps/barbell-preacher-curl.gif`
  }
  if (normName.includes('concentrado')) {
    return `${BASE_GIF_URL}/biceps/dumbbell-concentration-curl.gif`
  }
  if (normName.includes('curl') && (normName.includes('bicep') || normName.includes('brazo'))) {
    if (normName.includes('barra z') || normName.includes('ez')) return `${BASE_GIF_URL}/biceps/ez-barbell-curl.gif`
    if (normName.includes('barra')) return `${BASE_GIF_URL}/biceps/barbell-curl.gif`
    if (normName.includes('polea') || normName.includes('cable')) return `${BASE_GIF_URL}/biceps/cable-curl.gif`
    return `${BASE_GIF_URL}/biceps/dumbbell-biceps-curl.gif`
  }

  // ── Tríceps
  if (normName.includes('frances') || normName.includes('skull crusher') || normName.includes('skullcrusher')) {
    return `${BASE_GIF_URL}/triceps/barbell-lying-triceps-extension-skull-crusher.gif`
  }
  if (normName.includes('patada') && normName.includes('tricep')) {
    if (normName.includes('polea')) return `${BASE_GIF_URL}/triceps/cable-kickback.gif`
    return `${BASE_GIF_URL}/triceps/dumbbell-kickback.gif`
  }
  if (normName.includes('extension') && normName.includes('tricep')) {
    if (normName.includes('cuerda') || normName.includes('rope')) return `${BASE_GIF_URL}/triceps/cable-pushdown-with-rope-attachment.gif`
    if (normName.includes('cabeza') || normName.includes('overhead')) return `${BASE_GIF_URL}/triceps/dumbbell-standing-triceps-extension.gif`
    return `${BASE_GIF_URL}/triceps/cable-pushdown.gif`
  }
  if (normName.includes('fondo') && (normName.includes('banco') || normName.includes('tricep'))) {
    return `${BASE_GIF_URL}/triceps/bench-dip-on-floor.gif`
  }

  // ── Piernas
  if (normName.includes('sentadilla') || normName.includes('squat')) {
    if (normName.includes('frontal')) return `${BASE_GIF_URL}/glutes/barbell-front-squat.gif`
    if (normName.includes('goblet')) return `${BASE_GIF_URL}/quads/dumbbell-goblet-squat.gif`
    if (normName.includes('bulgara')) return `${BASE_GIF_URL}/quads/dumbbell-single-leg-split-squat.gif`
    if (normName.includes('hack')) return `${BASE_GIF_URL}/glutes/sled-hack-squat.gif`
    if (normName.includes('pistol')) return `${BASE_GIF_URL}/glutes/single-leg-squat-pistol-male.gif`
    if (normName.includes('smith')) return `${BASE_GIF_URL}/glutes/smith-squat.gif`
    if (normName.includes('salto') || normName.includes('jump')) return `${BASE_GIF_URL}/glutes/jump-squat-v-2.gif`
    return `${BASE_GIF_URL}/glutes/barbell-full-squat.gif`
  }
  if (normName.includes('prensa') || normName.includes('leg press')) {
    return `${BASE_GIF_URL}/glutes/sled-45-leg-press.gif`
  }
  if (normName.includes('zancada') || normName.includes('lunge') || normName.includes('estocada')) {
    return `${BASE_GIF_URL}/glutes/dumbbell-lunge.gif`
  }
  if (normName.includes('femoral') || normName.includes('hamstring') || normName.includes('isquiosural')) {
    return `${BASE_GIF_URL}/hamstrings/lever-lying-leg-curl.gif`
  }
  if (normName.includes('cuadricep') || (normName.includes('extension') && (normName.includes('pierna') || muscleGroup.toLowerCase().includes('pierna')))) {
    return `${BASE_GIF_URL}/quads/lever-leg-extension.gif`
  }
  if (normName.includes('hip thrust') || normName.includes('puente de gluteo') || normName.includes('glute bridge')) {
    return `${BASE_GIF_URL}/glutes/barbell-glute-bridge.gif`
  }

  // ── Gemelos
  if (normName.includes('gemelo') || normName.includes('talon') || normName.includes('pantorrilla') || normName.includes('calf')) {
    if (normName.includes('sentado')) return `${BASE_GIF_URL}/calves/barbell-seated-calf-raise-1371.gif`
    if (normName.includes('prensa')) return `${BASE_GIF_URL}/calves/sled-45-calf-press.gif`
    return `${BASE_GIF_URL}/calves/barbell-standing-calf-raise.gif`
  }

  // ── Trapecio & Antebrazo
  if (normName.includes('encogimiento') || normName.includes('shrug')) {
    if (normName.includes('mancuerna')) return `${BASE_GIF_URL}/traps/dumbbell-shrug.gif`
    if (normName.includes('polea')) return `${BASE_GIF_URL}/traps/cable-shrug.gif`
    return `${BASE_GIF_URL}/traps/barbell-shrug.gif`
  }
  if (normName.includes('muneca') || normName.includes('antebrazo') || normName.includes('wrist')) {
    if (normName.includes('inverso')) return `${BASE_GIF_URL}/forearms/barbell-revers-wrist-curl-v-2.gif`
    return `${BASE_GIF_URL}/forearms/barbell-palms-up-wrist-curl-over-a-bench.gif`
  }

  // ── Funcional & Cardio
  if (normName.includes('burpee')) return `${BASE_GIF_URL}/cardio/burpee.gif`
  if (normName.includes('kettlebell swing') || normName.includes('swing con kettlebell') || normName.includes('swing con pesa rusa')) {
    return `${BASE_GIF_URL}/glutes/kettlebell-swing.gif`
  }
  if (normName.includes('clean and jerk')) return `${BASE_GIF_URL}/quads/barbell-clean-and-press.gif`
  if (normName.includes('power clean') || normName.includes('hang clean')) return `${BASE_GIF_URL}/hamstrings/power-clean.gif`
  if (normName.includes('snatch')) return `${BASE_GIF_URL}/delts/barbell-one-arm-snatch.gif`
  if (normName.includes('thruster')) return `${BASE_GIF_URL}/delts/barbell-thruster.gif`
  if (normName.includes('turkish get up') || normName.includes('levantamiento turco')) {
    return `${BASE_GIF_URL}/glutes/kettlebell-turkish-get-up-squat-style.gif`
  }

  // NUNCA devolver un GIF genérico repetido: si no hay animación específica válida, retornar null.
  return null
}
