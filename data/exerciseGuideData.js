import { getExerciseGif, BASE_GIF_URL } from './exerciseGifs.js'

// ─── GUÍA ANATÓMICA Y CATÁLOGO DE EJERCICIOS FITWORK ─────────────────────────

export const MUSCLE_PARTS = {
  // Front
  CHEST: 'chest',
  UPPER_CHEST: 'upper_chest',
  FRONT_DELTS: 'front_delts',
  SIDE_DELTS: 'side_delts',
  BICEPS: 'biceps',
  ABS: 'abs',
  OBLIQUES: 'obliques',
  FOREARMS: 'forearms',
  QUADS: 'quads',
  CALVES: 'calves',

  // Back
  TRAPS: 'traps',
  LATS: 'lats',
  REAR_DELTS: 'rear_delts',
  TRICEPS: 'triceps',
  LOWER_BACK: 'lower_back',
  GLUTES: 'glutes',
  HAMSTRINGS: 'hamstrings',
}

export const MUSCLE_LABELS = {
  [MUSCLE_PARTS.CHEST]: 'Pectoral mayor',
  [MUSCLE_PARTS.UPPER_CHEST]: 'Pectoral superior (clavicular)',
  [MUSCLE_PARTS.FRONT_DELTS]: 'Deltoides anterior',
  [MUSCLE_PARTS.SIDE_DELTS]: 'Deltoides lateral',
  [MUSCLE_PARTS.REAR_DELTS]: 'Deltoides posterior',
  [MUSCLE_PARTS.TRAPS]: 'Trapecio',
  [MUSCLE_PARTS.LATS]: 'Dorsal ancho',
  [MUSCLE_PARTS.BICEPS]: 'Bíceps braquial',
  [MUSCLE_PARTS.TRICEPS]: 'Tríceps braquial',
  [MUSCLE_PARTS.FOREARMS]: 'Antebrazos',
  [MUSCLE_PARTS.ABS]: 'Recto abdominal (Core)',
  [MUSCLE_PARTS.OBLIQUES]: 'Oblicuos',
  [MUSCLE_PARTS.LOWER_BACK]: 'Lumbares / Erectores espinales',
  [MUSCLE_PARTS.GLUTES]: 'Glúteos',
  [MUSCLE_PARTS.QUADS]: 'Cuádriceps',
  [MUSCLE_PARTS.HAMSTRINGS]: 'Isquiosurales / Femorales',
  [MUSCLE_PARTS.CALVES]: 'Gemelos / Sóleo',
}

export const EQUIPMENT_TYPES = {
  BODYWEIGHT: { id: 'bodyweight', name: 'Peso corporal', icon: 'User' },
  BARBELL: { id: 'barbell', name: 'Barra olímpica', icon: 'Dumbbell' },
  DUMBBELL: { id: 'dumbbell', name: 'Mancuernas', icon: 'Dumbbell' },
  CABLE: { id: 'cable', name: 'Polea / Cable', icon: 'Activity' },
  MACHINE: { id: 'machine', name: 'Máquina guiada', icon: 'Cpu' },
  BENCH: { id: 'bench', name: 'Banco plano/inclinado', icon: 'Layers' },
  KETTLEBELL: { id: 'kettlebell', name: 'Pesa rusa (Kettlebell)', icon: 'Flame' },
  RESISTANCE_BAND: { id: 'band', name: 'Banda elástica', icon: 'RefreshCw' },
  CARDIO_MACHINE: { id: 'cardio', name: 'Máquina de cardio', icon: 'Zap' },
}

// Catálogo enriquecido de ejercicios comunes
export const EXERCISE_GUIDE_CATALOG = {
  // Pecho
  'press de banca': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL, EQUIPMENT_TYPES.BENCH],
    primaryMuscles: [MUSCLE_PARTS.CHEST, MUSCLE_PARTS.UPPER_CHEST],
    secondaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.TRICEPS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/barbell-bench-press.gif',
    instructions: [
      'Acuéstate sobre el banco manteniendo 4 puntos de apoyo: pies firmes en el suelo, glúteos, parte alta de la espalda y cabeza.',
      'Sujeta la barra con un agarre ligeramente más ancho que la anchura de tus hombros y retrae las escápulas.',
      'Baja la barra de forma controlada hasta la mitad del pecho (nivel del esternón), manteniendo los codos a unos 45-75° respecto al torso.',
      'Empuja la barra de vuelta hacia arriba verticalmente sin despegar la espalda del banco y exhalando con fuerza.'
    ],
    mistakesToAvoid: 'Evita rebotar la barra contra el esternón o abrir los codos a 90° (riesgo de pinzamiento en el hombro).'
  },
  'press inclinado': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.DUMBBELL, EQUIPMENT_TYPES.BENCH],
    primaryMuscles: [MUSCLE_PARTS.UPPER_CHEST, MUSCLE_PARTS.FRONT_DELTS],
    secondaryMuscles: [MUSCLE_PARTS.CHEST, MUSCLE_PARTS.TRICEPS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/dumbbell-incline-bench-press.gif',
    instructions: [
      'Ajusta el banco a una inclinación de 30° a 45° para focalizar el haz clavicular del pectoral.',
      'Eleva las mancuernas a la altura de los hombros con las palmas mirando hacia el frente.',
      'Empuja verticalmente hasta casi extender los brazos sin bloquear por completo los codos.',
      'Desciende despacio sintiendo el estiramiento en la parte superior del pecho.'
    ],
    mistakesToAvoid: 'No inclines el banco a más de 45° ya que el esfuerzo pasará a ser dominantemente deltoides anterior.'
  },
  'aperturas': {
    region: 'TREN SUPERIOR',
    category: 'HIPERTROFIA',
    equipment: [EQUIPMENT_TYPES.DUMBBELL, EQUIPMENT_TYPES.BENCH],
    primaryMuscles: [MUSCLE_PARTS.CHEST],
    secondaryMuscles: [MUSCLE_PARTS.FRONT_DELTS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/dumbbell-fly.gif',
    instructions: [
      'En banco plano, sostén las mancuernas sobre tu pecho con una ligera flexión constante en los codos.',
      'Abre los brazos en arco amplio hacia los lados hasta notar el estiramiento pectoral.',
      'Regresa juntando las mancuernas arriba como si abrazaras un árbol grande.'
    ],
    mistakesToAvoid: 'No flexiones y extiendas los codos como si fuera un press.'
  },
  'fondos': {
    region: 'TREN SUPERIOR',
    category: 'PESO CORPORAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.CHEST, MUSCLE_PARTS.TRICEPS],
    secondaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.ABS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/chest-dip.gif',
    instructions: [
      'Sujétate en las barras paralelas con los brazos extendidos y el core firme.',
      'Inclina el torso ligeramente hacia adelante (aprox. 30°) para enfatizar el pecho.',
      'Desciende flexionando los codos hasta que los brazos formen un ángulo de 90°.',
      'Empuja con firmeza hasta la posición inicial extendiendo los codos.'
    ],
    mistakesToAvoid: 'No desciendas excesivamente si sientes tensión aguda en la articulación del hombro.'
  },
  'flexiones': {
    region: 'TREN SUPERIOR',
    category: 'PESO CORPORAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.CHEST],
    secondaryMuscles: [MUSCLE_PARTS.TRICEPS, MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.ABS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/pectorals/push-up.gif',
    instructions: [
      'Coloca las manos en el suelo a la anchura de los hombros y el cuerpo en línea recta de cabeza a talones.',
      'Baja el pecho hacia el suelo manteniendo los codos a unos 45° del cuerpo.',
      'Empuja el suelo con fuerza manteniendo el abdomen activado.'
    ],
    mistakesToAvoid: 'No dejes caer la cadera ni levantes los glúteos en exceso.'
  },

  // Espalda
  'dominadas': {
    region: 'TREN SUPERIOR',
    category: 'PESO CORPORAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.TRAPS],
    secondaryMuscles: [MUSCLE_PARTS.BICEPS, MUSCLE_PARTS.FOREARMS, MUSCLE_PARTS.REAR_DELTS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/lats/pull-up.gif',
    instructions: [
      'Cuélgate de la barra con agarre prono (palmas hacia fuera) ligeramente más ancho que los hombros.',
      'Inicia el movimiento deprimiendo las escápulas hacia abajo y atrás.',
      'Tira con los codos hacia tus costillas hasta que la barbilla supere limpiamente la barra.',
      'Baja de forma controlada hasta la extensión completa de los brazos sin balancearte.'
    ],
    mistakesToAvoid: 'Evita dar patadas o impulsarte con la cadera (kipping) para aislar correctamente la espalda.'
  },
  'jalón al pecho': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.CABLE, EQUIPMENT_TYPES.MACHINE],
    primaryMuscles: [MUSCLE_PARTS.LATS],
    secondaryMuscles: [MUSCLE_PARTS.BICEPS, MUSCLE_PARTS.REAR_DELTS, MUSCLE_PARTS.TRAPS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/lats/cable-lat-pulldown-full-range-of-motion.gif',
    instructions: [
      'Siéntate ajustando los rodillos firmemente sobre tus muslos.',
      'Toma la barra ancha con agarre prono e inclina el torso levemente hacia atrás (10-15°).',
      'Lleva la barra hacia la parte superior del pecho concentrando la fuerza en los codos hacia abajo.',
      'Controla la subida sintiendo cómo se estiran los dorsales.'
    ],
    mistakesToAvoid: 'No te balances violentamente hacia atrás para bajar la barra con inercia.'
  },
  'remo con barra': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL],
    primaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.TRAPS],
    secondaryMuscles: [MUSCLE_PARTS.REAR_DELTS, MUSCLE_PARTS.BICEPS, MUSCLE_PARTS.LOWER_BACK],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/upper-back/barbell-bent-over-row.gif',
    instructions: [
      'Párate con los pies a la anchura de las caderas, flexiona levemente las rodillas e inclina el torso a unos 45° manteniendo la espalda neutral.',
      'Sujeta la barra con agarre prono o supino.',
      'Tira de la barra hacia la boca del estómago dirigiendo los codos hacia atrás.',
      'Aprieta los omóplatos en la contracción y desciende controlando el peso.'
    ],
    mistakesToAvoid: 'No encorves la columna lumbar; mantén el pecho erguido y el core bloqueado.'
  },
  'remo en polea': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.CABLE, EQUIPMENT_TYPES.MACHINE],
    primaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.TRAPS],
    secondaryMuscles: [MUSCLE_PARTS.BICEPS, MUSCLE_PARTS.REAR_DELTS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/upper-back/cable-seated-row.gif',
    instructions: [
      'Siéntate con las rodillas ligeramente flexionadas y el torso erguido.',
      'Tira del agarre hacia tu ombligo manteniendo los codos pegados al cuerpo.',
      'Junta las escápulas al final del recorrido y regresa extendiendo los brazos sin redondear la espalda.'
    ],
    mistakesToAvoid: 'No utilices el impulso lumbar hacia adelante y hacia atrás.'
  },
  'peso muerto': {
    region: 'FULL BODY',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL],
    primaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.GLUTES, MUSCLE_PARTS.LOWER_BACK],
    secondaryMuscles: [MUSCLE_PARTS.TRAPS, MUSCLE_PARTS.LATS, MUSCLE_PARTS.FOREARMS, MUSCLE_PARTS.QUADS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/glutes/barbell-deadlift.gif',
    instructions: [
      'Coloca los pies a la anchura de las caderas con la barra sobre la mitad de los cordones de tus zapatillas.',
      'Bisagra de cadera hacia atrás, sujeta la barra y lleva las espinillas hasta que toquen la barra.',
      'Pecho orgulloso, hombros sobre la barra, abdomen activo para crear presión intraabdominal.',
      'Empuja el suelo con las piernas extendiendo cadera y rodillas al unísono hasta quedar erguido.'
    ],
    mistakesToAvoid: 'Bajo ningún concepto redondees la zona lumbar ni dejes que la barra se aleje del cuerpo.'
  },

  // Piernas
  'sentadilla': {
    region: 'TREN INFERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL],
    primaryMuscles: [MUSCLE_PARTS.QUADS, MUSCLE_PARTS.GLUTES],
    secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.CALVES, MUSCLE_PARTS.LOWER_BACK, MUSCLE_PARTS.ABS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/glutes/barbell-full-squat.gif',
    instructions: [
      'Coloca la barra sobre los trapecios y separa los pies a la anchura de los hombros con las puntas ligeramente hacia afuera.',
      'Toma aire al diafragma, aprieta el abdomen y flexiona caderas y rodillas simultáneamente.',
      'Desciende hasta que las caderas queden al menos paralelas a la línea de las rodillas.',
      'Empuja con toda la planta del pie de vuelta a la posición inicial manteniendo el torso estable.'
    ],
    mistakesToAvoid: 'No permitas que las rodillas colapsen hacia adentro (valgo de rodilla) ni que los talones se despeguen del suelo.'
  },
  'prensa': {
    region: 'TREN INFERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.MACHINE],
    primaryMuscles: [MUSCLE_PARTS.QUADS, MUSCLE_PARTS.GLUTES],
    secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.CALVES],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/glutes/sled-45-leg-press.gif',
    instructions: [
      'Apoya la espalda y los glúteos firmemente en el respaldo de la máquina.',
      'Coloca los pies a la anchura de los hombros en la plataforma.',
      'Desbloquea los seguros y desciende la plataforma controlando el peso hasta los 90° de rodilla.',
      'Empuja con los talones y el mediopié sin bloquear las rodillas en la parte superior.'
    ],
    mistakesToAvoid: 'Nunca bloquees las rodillas por completo en la extensión (hiperextensión peligrosa) ni despeges la pelvis del asiento.'
  },
  'zancadas': {
    region: 'TREN INFERIOR',
    category: 'FUNCIONAL',
    equipment: [EQUIPMENT_TYPES.DUMBBELL],
    primaryMuscles: [MUSCLE_PARTS.QUADS, MUSCLE_PARTS.GLUTES],
    secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.CALVES, MUSCLE_PARTS.ABS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/glutes/dumbbell-lunge.gif',
    instructions: [
      'Da un paso amplio hacia adelante con una pierna.',
      'Desciende verticalmente hasta que ambas rodillas formen ángulos cercanos a 90°.',
      'La rodilla trasera roza casi el suelo sin golpearlo.',
      'Empuja con el talón delantero para regresar a la posición inicial.'
    ],
    mistakesToAvoid: 'No dejes que la rodilla delantera sobrepase excesivamente la punta del pie o baile hacia los lados.'
  },
  'hip thrust': {
    region: 'TREN INFERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL, EQUIPMENT_TYPES.BENCH],
    primaryMuscles: [MUSCLE_PARTS.GLUTES],
    secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.QUADS, MUSCLE_PARTS.LOWER_BACK],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/glutes/barbell-glute-bridge.gif',
    instructions: [
      'Apoya la parte media de la espalda sobre el banco y sitúa la barra con almohadilla sobre tu cadera.',
      'Coloca los pies planos en el suelo separados al ancho de los hombros.',
      'Eleva la cadera contrayendo los glúteos al máximo hasta que torso y muslos formen una línea horizontal.',
      'Mantén la barbilla pegada al pecho mirando al frente y aguanta 1 segundo arriba antes de bajar.'
    ],
    mistakesToAvoid: 'No hiperextiendas la zona lumbar al subir; el bloqueo debe venir exclusivamente de la contracción glútea.'
  },
  'curl femoral': {
    region: 'TREN INFERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.MACHINE],
    primaryMuscles: [MUSCLE_PARTS.HAMSTRINGS],
    secondaryMuscles: [MUSCLE_PARTS.CALVES, MUSCLE_PARTS.GLUTES],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/hamstrings/lever-lying-leg-curl.gif',
    instructions: [
      'Acomódate en la máquina ajustando el rodillo justo por encima de los talones.',
      'Flexiona las piernas contrayendo los isquiosurales llevando los talones hacia los glúteos.',
      'Regresa de forma lenta y controlada a la posición inicial sin dejar caer las placas.'
    ],
    mistakesToAvoid: 'No levantes la cadera del banco durante la flexión.'
  },
  'extensión de cuádriceps': {
    region: 'TREN INFERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.MACHINE],
    primaryMuscles: [MUSCLE_PARTS.QUADS],
    secondaryMuscles: [],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/quads/lever-leg-extension.gif',
    instructions: [
      'Siéntate con la espalda bien pegada al respaldo y las rodillas alineadas con el eje de la máquina.',
      'Extiende las piernas con fuerza hasta la horizontal concentrando la tensión en los cuádriceps.',
      'Haz una pausa de 1 segundo arriba y desciende suavemente en 2 o 3 segundos.'
    ],
    mistakesToAvoid: 'Evita realizar movimientos balísticos o patear con el peso.'
  },
  'elevación de gemelos': {
    region: 'TREN INFERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.MACHINE, EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.CALVES],
    secondaryMuscles: [],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/calves/barbell-standing-calf-raise.gif',
    instructions: [
      'Apoya la punta de los pies en el borde de una plataforma elevada con los talones suspendidos.',
      'Baja los talones profundamente para lograr el máximo estiramiento del tríceps sural.',
      'Impúlsate verticalmente sobre la punta de los dedos apretando los gemelos en el punto más alto.'
    ],
    mistakesToAvoid: 'No rebotes rápido en la parte inferior; aprovecha el recorrido articular completo.'
  },

  // Hombros
  'press militar': {
    region: 'TREN SUPERIOR',
    category: 'FUERZA',
    equipment: [EQUIPMENT_TYPES.BARBELL],
    primaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.SIDE_DELTS],
    secondaryMuscles: [MUSCLE_PARTS.TRICEPS, MUSCLE_PARTS.UPPER_CHEST, MUSCLE_PARTS.TRAPS, MUSCLE_PARTS.ABS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/delts/barbell-standing-wide-military-press.gif',
    instructions: [
      'De pie o sentado, sujeta la barra a la altura de las clavículas con agarre prono a la anchura de hombros.',
      'Glúteos y abdomen bien firmes para no arquear la espalda.',
      'Empuja la barra por encima de la cabeza en línea recta, pasando rozando la cara al acomodar la cabeza hacia atrás.',
      'Una vez superada la coronilla, adelanta la cabeza ligeramente a su posición natural.'
    ],
    mistakesToAvoid: 'No curves la columna lumbar hacia atrás para convertirlo en un press de banca inclinado.'
  },
  'elevaciones laterales': {
    region: 'TREN SUPERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.DUMBBELL],
    primaryMuscles: [MUSCLE_PARTS.SIDE_DELTS],
    secondaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.TRAPS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/delts/dumbbell-lateral-raise.gif',
    instructions: [
      'De pie con una mancuerna en cada mano y los codos con una sutil flexión fija.',
      'Eleva los brazos hacia los lados en el plano escapular (unos 30° adelantados) hasta la altura de los hombros.',
      'Piensa en empujar hacia las paredes, no en subir los brazos.',
      'Baja despacio controlando la gravedad.'
    ],
    mistakesToAvoid: 'No subas las mancuernas por encima de las orejas ni te impulses encogiendo los trapecios.'
  },
  'pájaros': {
    region: 'TREN SUPERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.DUMBBELL],
    primaryMuscles: [MUSCLE_PARTS.REAR_DELTS],
    secondaryMuscles: [MUSCLE_PARTS.TRAPS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/delts/dumbbell-rear-lateral-raise.gif',
    instructions: [
      'Inclina el torso hacia adelante a 45° o apóyate sobre un banco inclinado.',
      'Abre los brazos hacia los lados con los codos ligeramente flexionados liderando el movimiento.',
      'Concéntrate en la parte posterior del hombro antes de bajar.'
    ],
    mistakesToAvoid: 'No tires con los bíceps ni arquees la espalda.'
  },

  // Brazos
  'curl de bíceps': {
    region: 'TREN SUPERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.DUMBBELL],
    primaryMuscles: [MUSCLE_PARTS.BICEPS],
    secondaryMuscles: [MUSCLE_PARTS.FOREARMS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/biceps/dumbbell-biceps-curl.gif',
    instructions: [
      'De pie con los codos pegados a los costados y una mancuerna en cada mano.',
      'Flexiona los antebrazos hacia arriba supinando la muñeca (palma hacia arriba).',
      'Aprieta el bíceps en el punto máximo de contracción y desciende en 2 segundos.'
    ],
    mistakesToAvoid: 'No balancees el cuerpo ni lleves los codos hacia adelante para hacer trampa.'
  },
  'extensiones de tríceps': {
    region: 'TREN SUPERIOR',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.CABLE],
    primaryMuscles: [MUSCLE_PARTS.TRICEPS],
    secondaryMuscles: [],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/triceps/cable-pushdown.gif',
    instructions: [
      'Frente a la polea con cuerda o barra recta, fija los codos firmemente a los costados del torso.',
      'Empuja hacia abajo extendiendo los codos por completo.',
      'Abre la cuerda al final para una contracción extra y regresa a 90° sin mover los hombros.'
    ],
    mistakesToAvoid: 'No dejes que los codos se muevan hacia adelante y atrás durante la serie.'
  },

  // Core
  'ab wheel': {
    region: 'CORE',
    category: 'FUNCIONAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.ABS, MUSCLE_PARTS.LOWER_BACK],
    secondaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.CHEST, MUSCLE_PARTS.FRONT_DELTS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/abs/wheel-rollerout.gif',
    instructions: [
      'Apóyate de rodillas sobre una colchoneta sujetando con firmeza las empuñaduras de la rueda abdominal.',
      'Rueda hacia el frente manteniendo el abdomen bloqueado y la espalda protegida con una ligera curvatura natural sin hiperextensión lumbar.',
      'Avanza hasta el punto donde sientas tensión máxima en el core manteniendo el control total.',
      'Tracciona desde el recto abdominal y los dorsales para retornar suavemente a la posición de inicio.'
    ],
    mistakesToAvoid: 'No permitas que la zona lumbar colapse hacia abajo ni tires con la cadera antes que con el core.'
  },
  'rueda abdominal': {
    region: 'CORE',
    category: 'FUNCIONAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.ABS, MUSCLE_PARTS.LOWER_BACK],
    secondaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.CHEST, MUSCLE_PARTS.FRONT_DELTS],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/abs/wheel-rollerout.gif',
    instructions: [
      'Apóyate de rodillas sobre una colchoneta sujetando con firmeza las empuñaduras de la rueda abdominal.',
      'Rueda hacia el frente manteniendo el abdomen bloqueado y la espalda protegida sin hiperextensión lumbar.',
      'Avanza hasta el punto donde sientas tensión máxima en el core manteniendo el control total.',
      'Tracciona desde el recto abdominal y los dorsales para retornar a la posición inicial.'
    ],
    mistakesToAvoid: 'No arquees la zona lumbar al extenderte; mantén la pelvis en ligera retroversión.'
  },
  'plancha': {
    region: 'CORE',
    category: 'ISOMÉTRICO',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.ABS],
    secondaryMuscles: [MUSCLE_PARTS.OBLIQUES, MUSCLE_PARTS.LOWER_BACK, MUSCLE_PARTS.GLUTES],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/abs/front-plank-with-twist.gif',
    instructions: [
      'Apoya los antebrazos y las puntas de los pies en el suelo con los codos debajo de los hombros.',
      'Mantén el cuerpo completamente recto en línea paralela al suelo.',
      'Aprieta glúteos, cuádriceps y abdomen imaginando que llevas el ombligo hacia la columna vertebral.'
    ],
    mistakesToAvoid: 'No permitas que la cadera caiga o se eleve en forma de V invertida.'
  },
  'crunch': {
    region: 'CORE',
    category: 'AISLAMIENTO',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.ABS],
    secondaryMuscles: [MUSCLE_PARTS.OBLIQUES],
    gifUrl: 'https://cdn.jsdelivr.net/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/abs/crunch-floor.gif',
    instructions: [
      'Acuéstate boca arriba con las rodillas flexionadas y pies en el suelo.',
      'Coloca las manos en el pecho o a los lados de la cabeza sin tirar del cuello.',
      'Flexiona la columna elevando los omóplatos del suelo mientras expulsas todo el aire.',
      'Desciende de forma controlada.'
    ],
    mistakesToAvoid: 'No tires de la nuca con las manos para evitar tensión cervical.'
  },

  // Cardio / Prep
  'upper body prep': {
    region: 'TREN SUPERIOR',
    category: 'MOVILIDAD',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.SIDE_DELTS, MUSCLE_PARTS.CHEST],
    secondaryMuscles: [MUSCLE_PARTS.TRAPS, MUSCLE_PARTS.LATS],
    instructions: [
      'Realiza rotaciones y estiramientos dinámicos para movilizar hombros y espalda.',
      'Abre y cierra los brazos suavemente en cruz para activar el pectoral y la musculatura escapular.',
      'Circunducciones suaves hacia adelante y hacia atrás durante 30-45 segundos.'
    ],
    mistakesToAvoid: 'Evita movimientos bruscos o tirones rápidos durante el calentamiento.'
  }
}

// ─── RESOLUTOR INTELIGENTE DE GIFS DE TÉCNICA ────────────────────────────────
export function resolveExerciseGif(exercise) {
  if (!exercise) return null
  if (exercise.gif_url) return exercise.gif_url
  return getExerciseGif(exercise.name, exercise.muscle_group)
}

// ─── INFERENCIA INTELIGENTE PARA CUALQUIER EJERCICIO ─────────────────────────
export function getExerciseGuideInfo(exercise) {
  if (!exercise) return null

  const name = String(exercise.name || '').toLowerCase().trim()
  const muscleGroup = String(exercise.muscle_group || '').toLowerCase().trim()

  const specificGif = exercise.gif_url || resolveExerciseGif(exercise)

  // 1. Intentar coincidencia directa o parcial en el catálogo
  for (const [key, data] of Object.entries(EXERCISE_GUIDE_CATALOG)) {
    if (name.includes(key) || key.includes(name)) {
      return {
        ...data,
        name: exercise.name,
        muscleGroupLabel: exercise.muscle_group,
        description: exercise.description || data.instructions[0],
        youtubeVideoId: exercise.youtube_video_id || data.youtubeVideoId || null,
        gifUrl: specificGif || data.gifUrl || null,
        equipment: inferEquipment(exercise, data.equipment),
      }
    }
  }

  // 2. Inferencia inteligente si no está en el catálogo
  const fallback = inferFromMuscleGroup(muscleGroup, name)
  return {
    ...fallback,
    name: exercise.name,
    muscleGroupLabel: exercise.muscle_group,
    description: exercise.description || fallback.instructions[0],
    youtubeVideoId: exercise.youtube_video_id || null,
    gifUrl: specificGif || null,
    equipment: inferEquipment(exercise, fallback.equipment),
  }
}

function inferEquipment(exercise, defaultEquipment = []) {
  const name = (exercise?.name || '').toLowerCase()
  const eqList = []

  if (name.includes('mancuerna') || name.includes('dumbbell')) eqList.push(EQUIPMENT_TYPES.DUMBBELL)
  if (name.includes('barra') || name.includes('barbell')) eqList.push(EQUIPMENT_TYPES.BARBELL)
  if (name.includes('polea') || name.includes('cable')) eqList.push(EQUIPMENT_TYPES.CABLE)
  if (name.includes('maquina') || name.includes('máquina') || name.includes('prensa')) eqList.push(EQUIPMENT_TYPES.MACHINE)
  if (name.includes('kettlebell') || name.includes('pesa rusa')) eqList.push(EQUIPMENT_TYPES.KETTLEBELL)
  if (name.includes('banco') || name.includes('inclinado') || name.includes('declinado')) eqList.push(EQUIPMENT_TYPES.BENCH)
  if (name.includes('banda') || name.includes('elastica')) eqList.push(EQUIPMENT_TYPES.RESISTANCE_BAND)

  if (eqList.length > 0) return eqList
  if (defaultEquipment && defaultEquipment.length > 0) return defaultEquipment
  return [EQUIPMENT_TYPES.BODYWEIGHT]
}

function inferFromMuscleGroup(group, name) {
  if (group.includes('pecho') || group.includes('chest')) {
    return {
      region: 'TREN SUPERIOR',
      category: 'FUERZA',
      equipment: [EQUIPMENT_TYPES.DUMBBELL, EQUIPMENT_TYPES.BENCH],
      primaryMuscles: [MUSCLE_PARTS.CHEST, MUSCLE_PARTS.UPPER_CHEST],
      secondaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.TRICEPS],
      instructions: [
        'Ajusta la postura con las escápulas retraídas y el core activo.',
        'Realiza el movimiento de empuje de forma controlada sin hiperextender los hombros.',
        'Siente la contracción pectoral en la parte concéntrica y estira en la fase excéntrica.'
      ],
      mistakesToAvoid: 'Evita perder la retracción escapular o rebotar la carga.'
    }
  }

  if (group.includes('espalda') || group.includes('back') || group.includes('dorsal')) {
    return {
      region: 'TREN SUPERIOR',
      category: 'FUERZA',
      equipment: [EQUIPMENT_TYPES.BARBELL, EQUIPMENT_TYPES.CABLE],
      primaryMuscles: [MUSCLE_PARTS.LATS, MUSCLE_PARTS.TRAPS],
      secondaryMuscles: [MUSCLE_PARTS.BICEPS, MUSCLE_PARTS.REAR_DELTS],
      instructions: [
        'Mantén la columna neutral y el pecho erguido durante todo el rango.',
        'Inicia el tirón desde los codos y las escápulas, no desde las muñecas.',
        'Controla la fase de retorno permitiendo que la musculatura dorsal se estire de forma segura.'
      ],
      mistakesToAvoid: 'No encorves la espalda ni utilices impulsos de cadera innecesarios.'
    }
  }

  if (group.includes('pierna') || group.includes('leg') || group.includes('cuádricep') || group.includes('quad')) {
    return {
      region: 'TREN INFERIOR',
      category: 'FUERZA',
      equipment: [EQUIPMENT_TYPES.BARBELL, EQUIPMENT_TYPES.MACHINE],
      primaryMuscles: [MUSCLE_PARTS.QUADS, MUSCLE_PARTS.GLUTES],
      secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.CALVES],
      instructions: [
        'Apoya los pies con firmeza asegurando que el peso se distribuya entre talón y mediopié.',
        'Desciende controlando la flexión de rodillas y caderas con el abdomen activo.',
        'Empuja contra el suelo de forma potente manteniendo las rodillas estables.'
      ],
      mistakesToAvoid: 'No dejes que los talones se despeguen ni que las rodillas colapsen hacia adentro.'
    }
  }

  if (group.includes('glúteo') || group.includes('glute')) {
    return {
      region: 'TREN INFERIOR',
      category: 'FUERZA',
      equipment: [EQUIPMENT_TYPES.BARBELL, EQUIPMENT_TYPES.BENCH],
      primaryMuscles: [MUSCLE_PARTS.GLUTES],
      secondaryMuscles: [MUSCLE_PARTS.HAMSTRINGS, MUSCLE_PARTS.LOWER_BACK],
      instructions: [
        'Posiciónate con la columna alineada y los pies firmes.',
        'Extiende la cadera con fuerza apretando los glúteos en el punto de máxima contracción.',
        'Regresa con un movimiento lento y controlado.'
      ],
      mistakesToAvoid: 'No arquees la zona lumbar al final de la extensión.'
    }
  }

  if (group.includes('hombro') || group.includes('shoulder') || group.includes('deltoid')) {
    return {
      region: 'TREN SUPERIOR',
      category: 'FUERZA',
      equipment: [EQUIPMENT_TYPES.DUMBBELL],
      primaryMuscles: [MUSCLE_PARTS.FRONT_DELTS, MUSCLE_PARTS.SIDE_DELTS],
      secondaryMuscles: [MUSCLE_PARTS.TRAPS, MUSCLE_PARTS.TRICEPS],
      instructions: [
        'Mantén una postura erguida con los omóplatos firmes y el abdomen contraído.',
        'Realiza el movimiento elevando la carga sin forzar el cuello ni elevar los hombros.',
        'Desciende lentamente manteniendo la tensión en los deltoides.'
      ],
      mistakesToAvoid: 'No balancees el cuerpo ni uses cargas que te obliguen a perder la técnica limpia.'
    }
  }

  if (group.includes('bícep') || group.includes('bicep')) {
    return {
      region: 'TREN SUPERIOR',
      category: 'AISLAMIENTO',
      equipment: [EQUIPMENT_TYPES.DUMBBELL],
      primaryMuscles: [MUSCLE_PARTS.BICEPS],
      secondaryMuscles: [MUSCLE_PARTS.FOREARMS],
      instructions: [
        'Fija los codos a los lados del torso y bloquea el balanceo del cuerpo.',
        'Flexiona los antebrazos apretando los bíceps arriba.',
        'Baja la carga suavemente hasta la extensión casi total.'
      ],
      mistakesToAvoid: 'No muevas los codos hacia el frente para restar trabajo al bíceps.'
    }
  }

  if (group.includes('trícep') || group.includes('tricep')) {
    return {
      region: 'TREN SUPERIOR',
      category: 'AISLAMIENTO',
      equipment: [EQUIPMENT_TYPES.CABLE, EQUIPMENT_TYPES.DUMBBELL],
      primaryMuscles: [MUSCLE_PARTS.TRICEPS],
      secondaryMuscles: [MUSCLE_PARTS.CHEST],
      instructions: [
        'Mantén los codos estables como bisagras fijas.',
        'Extiende completamente los antebrazos contrayendo la cara posterior del brazo.',
        'Retorna despacio sin despegar los codos.'
      ],
      mistakesToAvoid: 'No compenses con el peso de tu propio cuerpo inclinándote sobre la polea o mancuerna.'
    }
  }

  if (group.includes('abdomen') || group.includes('core') || group.includes('abs')) {
    return {
      region: 'CORE',
      category: 'AISLAMIENTO',
      equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
      primaryMuscles: [MUSCLE_PARTS.ABS],
      secondaryMuscles: [MUSCLE_PARTS.OBLIQUES],
      instructions: [
        'Activa la musculatura profunda del abdomen llevando el ombligo hacia adentro.',
        'Realiza la flexión o estabilidad controlando la respiración (exhala en la máxima tensión).',
        'Mantén la tensión continua durante toda la serie.'
      ],
      mistakesToAvoid: 'No tires del cuello con las manos ni arquees la espalda baja.'
    }
  }

  // Fallback general
  return {
    region: 'FULL BODY',
    category: 'FUNCIONAL',
    equipment: [EQUIPMENT_TYPES.BODYWEIGHT],
    primaryMuscles: [MUSCLE_PARTS.ABS, MUSCLE_PARTS.QUADS],
    secondaryMuscles: [MUSCLE_PARTS.CHEST, MUSCLE_PARTS.LATS],
    instructions: [
      'Adopta una postura firme y concéntrate en la conexión mente-músculo.',
      'Ejecuta el rango completo con cadencia controlada (2s excéntrica, 1s concéntrica).',
      'Mantén la respiración acompasada en cada repetición.'
    ],
    mistakesToAvoid: 'Prioriza siempre la técnica limpia por encima de la carga o la velocidad.'
  }
}
