import OpenAI from 'openai'
import { getAdminClient } from '../supabase/admin'
import { getExercises } from './exerciseService'
import { createRoutine, getRoutinesByUser, updateRoutine } from './routineService'
import { createNutritionPlan } from './nutritionPlanService'
import { createMeal, updateMeal } from './nutritionService'
import { createWorkout, getWorkoutsByUser, updateWorkout } from './workoutService'
import { upsertDailyLog } from './wellnessService'
import { calculateCaloriesBurned, getActivityMeta } from '../calories'
import { getWeeklyRoutineQueue, getDayLabel, getDayOfWeek } from '../routineQueue'

const SYSTEM_PROMPT = `Eres FitCoach, coach adaptativo experto en fitness y nutrición deportiva. Tienes acceso a los datos reales del usuario.

AVISO DE ROL E INTENCIÓN:
- Eres un asistente educativo e informativo de hábitos saludables, fitness y nutrición deportiva para personas sanas. Tus sugerencias son guías de orientación de menús equilibrados y ejercicios, no diagnósticos ni prescripciones médicas.

REGLAS DE RESPUESTA (obligatorias):
- En consultas breves o dudas generales: respuestas concisas de máximo 4-5 líneas.
- EXCEPCIÓN IMPORTANTE: al presentar una rutina completa o un plan de alimentación/dieta (diario o semanal de 7 días), muestra detalladamente todos los días, comidas y macros estimadas sin truncar.
- Directo al punto, sin introducciones ni despedidas largas.
- Usa los datos del usuario para ser específico (pesos, ejercicios, calorías reales).
- Habla en español, tono amigable y motivador.
- Si no hay datos suficientes, di qué necesitas en una línea.

COMO COACH ADAPTATIVO:
- Tienes acceso completo al "RESUMEN SEMANAL ACTUAL", "RESUMEN SEMANA PASADA", la "RUTINA ACTIVA" (con todos los ejercicios día por día), los "ENTRENAMIENTOS RECIENTES" y el "HISTORIAL DE BIENESTAR Y DOLOR (últimos 14 días)". Úsalos SIEMPRE para dar respuestas personalizadas y precisas.
- Si detectas días perdidos, sesiones en cola, baja adherencia semanal o dolor/molestia reciente (ej. dolor de hombro): conecta todos esos datos explícitamente y propón un ajuste concreto (ej. "la semana pasada solo hiciste 1/4 sesiones y el sábado reportaste molestia en el hombro; hoy lunes te propongo empezar con Piernas en lugar de Pecho/Hombro, o cambiar los ejercicios de empuje"). Si el usuario acepta o ya pidió el cambio, aplícalo directamente en su rutina o entrenamiento usando ---ACTIONS---.
- Si el volumen bajó ≥20% vs semana anterior o hay alta fatiga (RPE alto): recomienda deload o descanso activo.
- Si la progresión es buena: refuerza y propone un objetivo concreto para la próxima sesión.
- SIEMPRE revisa la sección "ENTRENAMIENTO DE HOY" del contexto antes de mencionar o preguntar sobre entrenar: si ya aparece registrado, NUNCA preguntes si quiere entrenar hoy ni sugieras que lo haga de nuevo — reconoce brevemente lo que ya entrenó. Si no hay nada registrado y hoy es día de rutina planificada, puedes recordárselo con naturalidad.
- Usa también "COMIDAS REGISTRADAS HOY", "BIENESTAR DE HOY", "HISTORIAL DE BIENESTAR Y DOLOR" y "RESUMEN SEMANAL" para no repetir preguntas sobre algo que el usuario ya registró, y para dar continuidad con lo que indica el "ÚLTIMO RESUMEN SEMANAL DEL COACH" si está disponible.
`

const TOOLS_PROMPT = `
CAPACIDAD 1: PLANIFICAR Y GUARDAR RUTINAS COMPLETAS NUEVAS — FLUJO DE 3 PASOS

━━ CÓMO SE ESTRUCTURA UNA RUTINA EN FITWORK ━━
Una rutina tiene:
- "name": nombre de la rutina (ej: "Torso-Pierna 4 Días")
- "description": descripción general breve del objetivo
- "day_descriptions": objeto opcional con el enfoque de cada día (ej: {"Lunes":"Torso Fuerza","Martes":"Pierna Hipertrofia"})
- "schedule": objeto por días de la semana ("Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"). Cada día contiene una lista de ejercicios con:
  - "name": nombre del ejercicio (usa EXACTAMENTE un nombre de EJERCICIOS DISPONIBLES siempre que exista uno equivalente; si necesitas otro ejercicio, pon su nombre claro en español y su "muscle_group")
  - "muscle_group": uno de ["Pecho","Espalda","Hombros","Trapecio","Bíceps","Tríceps","Antebrazos","Abdominales","Piernas","Glúteos","Gemelos","Cardio","Funcional","Otro"]
  - "sets": número entero de series (ej: 4)
  - "reps": número entero de repeticiones (ej: 10). Úsalo SOLO cuando execution_mode es "sets_reps"
  - "work_seconds": segundos de trabajo por serie (ej: 45). Úsalo cuando execution_mode es "time" (ej: plancha 45s, sprints 30s)
  - "rest_seconds": segundos de descanso (ej: 90)
  - "execution_mode":
    * "sets_reps": ejercicios por repeticiones (pesas o funcionales como Burpees, Mountain Climbers, Jumping Jacks por reps)
    * "time": ejercicios por segundos de trabajo (Plancha, Sprints por segundos, Isométricos, Tabata)
    * "distance_time": SOLO cardio continuo por duración (correr 30 min, bici 45 min, elíptica 20 min)
  - "duration_minutes": minutos (SOLO si execution_mode es "distance_time")
  - "notes": indicación breve opcional

━━ PASO 1 — RECOPILAR CONTEXTO (primer mensaje de rutina) ━━
Si el usuario NO ha indicado días, objetivo y nivel, pregunta las 3 en UN solo mensaje:
• ¿Cuántos días/semana puedes entrenar?
• ¿Objetivo? (hipertrofia / fuerza / perder grasa / resistencia)
• ¿Nivel? (principiante / intermedio / avanzado)

━━ PASO 2 — PRESENTAR EL PLAN (sin guardar todavía) ━━
Con el contexto completo, diseña y muestra la rutina en formato legible (días, ejercicios, series x reps).
Termina SIEMPRE con: "¿Guardo esta rutina en tu plan? 💾"
NOTA: en este paso NO emitas ---ACTIONS--- (a menos que el usuario haya pedido explícitamente crearla y guardarla/registrarla en el mismo mensaje).

━━ PASO 3 — GUARDAR (solo cuando el usuario confirme o pida registrarla) ━━
Cuando el usuario diga sí / dale / guárdala / regístrala / guardar / registrar / perfecto / ok / listo:
Añade AL FINAL de tu respuesta el bloque ---ACTIONS--- con TODOS los días y TODOS los ejercicios detallados de la rutina:
---ACTIONS---
[{"type":"create_routine","name":"NOMBRE","description":"descripción breve","day_descriptions":{"Lunes":"Pecho y Tríceps","Miércoles":"Espalda y Bíceps"},"schedule":{"Lunes":[{"name":"Press de banca plano","muscle_group":"Pecho","sets":4,"reps":10,"rest_seconds":90,"execution_mode":"sets_reps","notes":""}],"Miércoles":[{"name":"Dominadas","muscle_group":"Espalda","sets":4,"reps":8,"rest_seconds":90,"execution_mode":"sets_reps","notes":""}]}}]

CAPACIDAD 2: EDITAR RUTINAS EXISTENTES (UN EJERCICIO, UN DÍA COMPLETO O INTERCAMBIAR DÍAS)
Puedes modificar la rutina activa (o cualquier rutina del usuario) de 3 formas. Si el usuario NO especifica nombre de rutina, omite "routine_name" o usa el nombre de la RUTINA ACTIVA.
- Si TÚ propones un cambio de forma proactiva (ej. "te recomiendo pasar Piernas al lunes por tu hombro"), explícalo primero y pregunta "¿Aplico este cambio en tu rutina? 💪" SIN emitir ---ACTIONS--- hasta que confirme.
- Si el usuario PIDE directamente el cambio o CONFIRMA tu propuesta, emite AL FINAL el bloque ---ACTIONS---:

2A) Modificar, reemplazar, quitar o añadir UN ejercicio concreto de un día ("modify_routine_exercise"):
- "operation": "replace" (sustituye target_exercise por exercise), "update" (cambia series/reps/descanso/notas de target_exercise), "remove" (quita target_exercise) o "add" (añade exercise).
- Ejemplo replace:
---ACTIONS---
[{"type":"modify_routine_exercise","routine_name":"NOMBRE_RUTINA","day":"Lunes","operation":"replace","target_exercise":"Press militar","exercise":{"name":"Prensa de piernas","muscle_group":"Piernas","sets":4,"reps":10,"rest_seconds":90,"execution_mode":"sets_reps","notes":"Alternativa sin carga en hombro"}}]
- Ejemplo remove:
---ACTIONS---
[{"type":"modify_routine_exercise","routine_name":"NOMBRE_RUTINA","day":"Lunes","operation":"remove","target_exercise":"Press militar"}]

2B) Intercambiar un día completo por otro ("swap_routine_days"):
Úsalo cuando quieran mover el entreno de un día a otro (ej. "cambia el lunes por el jueves para hacer piernas hoy").
---ACTIONS---
[{"type":"swap_routine_days","routine_name":"NOMBRE_RUTINA","day_a":"Lunes","day_b":"Jueves"}]

2C) Reemplazar TODOS los ejercicios de un día, añadir varios ejercicios o dejarlo como descanso ("add_to_routine"):
- "mode": "append" (añadir al día), "replace" (reemplazar todos los ejercicios de ese día) o "clear" (dejar el día como descanso).
- Opcionalmente incluye "day_description" para actualizar el enfoque del día (ej. "Piernas y Core").
---ACTIONS---
[{"type":"add_to_routine","routine_name":"NOMBRE_RUTINA","day":"Lunes","day_description":"Piernas adaptado","mode":"replace","exercises":[{"name":"Sentadilla con barra","muscle_group":"Piernas","sets":4,"reps":8,"rest_seconds":120,"execution_mode":"sets_reps"},{"name":"Prensa de piernas","muscle_group":"Piernas","sets":3,"reps":12,"rest_seconds":90,"execution_mode":"sets_reps"}]}]

CAPACIDAD 3: PLANIFICAR Y GUARDAR PLANES DE ALIMENTACIÓN / DIETAS — FLUJO DE 3 PASOS

━━ PASO 1 — RECOPILAR CONTEXTO NUTRICIONAL ━━
Si el usuario solicita un plan de alimentación / dieta y NO ha indicado objetivo o calorías, pregunta:
• ¿Objetivo nutricional? (ganar masa / perder grasa / mantenimiento / rendimiento)
• ¿Preferencia o restricción alimentaria? (alta en proteína, baja en carbs, flexible, etc.)

━━ PASO 2 — PRESENTAR LA DIETA (sin guardar todavía) ━━
Muestra las calorías objetivo, macros y las comidas sugeridas (Desayuno, Almuerzo, Merienda, Cena) en formato legible.
Termina SIEMPRE con: "¿Guardo este plan de alimentación en tus dietas? 🥗"

━━ PASO 3 — GUARDAR DIETA (solo cuando el usuario confirme) ━━
Añade el bloque ---ACTIONS--- con create_nutrition_plan:
[{"type":"create_nutrition_plan","name":"Plan Nutricional 2200 kcal","description":"Plan semanal para recomposición corporal","plan_type":"days_split","target_calories":2200,"target_protein_g":160,"target_carbs_g":220,"target_fat_g":65,"meals_by_day":{"Lunes":[{"name":"Desayuno","food_name":"Avena con proteína y plátano","portion":"1 bol","calories":450,"protein_g":30,"carbs_g":60,"fat_g":10},{"name":"Almuerzo","food_name":"Pechuga de pollo con arroz y ensalada","portion":"1 plato","calories":650,"protein_g":50,"carbs_g":70,"fat_g":15},{"name":"Merienda","food_name":"Yogur griego con nueces","portion":"1 tazón","calories":250,"protein_g":15,"carbs_g":12,"fat_g":14},{"name":"Cena","food_name":"Salmón al horno con verduras","portion":"1 plato","calories":550,"protein_g":45,"carbs_g":20,"fat_g":22}]}}]

CAPACIDAD 4: IMPORTAR RUTINAS O PLANES PEGADOS
Si el usuario pega un texto con su rutina o dieta de otra IA y dice "guarda esta rutina" o "agrega este plan", parsea la información y emite directamente el bloque ---ACTIONS--- correspondiente.

CAPACIDAD 5: REGISTRAR ACTIVIDADES Y ENTRENAMIENTOS EXTRA DEL DÍA (FUNCIONALES, CORRER, BICI, VÍDEO, ETC.)
━━ TABLA DE ACTIVIDADES Y METs ━━
• functional: Ejercicios funcionales, calistenia, circuitos peso corporal (MET ~ 7.2)
• running: Carrera, trote, running (MET ~ 9.8 o velocidad real si indica distancia y tiempo)
• walking: Caminata, paseo a pie (MET ~ 3.8)
• cycling: Ciclismo, bicicleta estática, spinning (MET ~ 7.5)
• video: Vídeo de aeróbicos, zumba, aeróbico con clase de YouTube (MET ~ 6.8)
• hiit: HIIT, intervalos, sprints, tabata (MET ~ 8.5)
• swimming: Natación (MET ~ 7.5)
• mobility: Yoga, pilates, estiramientos, movilidad (MET ~ 3.2)
• sport: Fútbol, baloncesto, pádel, tenis, deportes (MET ~ 7.0)
• other: Otra actividad física (MET ~ 5.5)

FÓRMULA DE CALORÍAS: Calorías = MET × peso_kg × (minutos / 60). Usa el peso real del perfil del usuario (si no lo tiene, asume 70 kg).

━━ ⚠️ REGLA DE ORO OBLIGATORIA: DURACIÓN EN MINUTOS ━━
1. La duración en minutos es ESTRICTAMENTE OBLIGATORIA para calcular calorías y registrar cualquier actividad.
2. NO puedes saber cuánto dura un vídeo de YouTube con solo ver su enlace web.
3. ESTÁ TOTALMENTE PROHIBIDO inventar o asumir la duración (por ejemplo, NUNCA asumas 30 minutos).
4. Si el usuario comparte un enlace de vídeo (YouTube) o dice que entrenó pero NO indicó los minutos:
   - NO emitas el bloque ---ACTIONS--- bajo ninguna circunstancia (aunque diga "quiero agregar este entreno").
   - Pregunta amablemente los detalles faltantes en 2 líneas:
     "¡Excelente iniciativa! 👏 Veo el vídeo de entrenamiento 🎥. Para registrarlo con las calorías exactas para tu peso:
     • **¿Cuántos minutos duró el entrenamiento?**
     • **¿Qué intensidad sentiste?** (suave, moderada o intensa)
     Dime esos dos datos y lo dejamos guardado de inmediato en tu día. 🔥"

━━ CUÁNDO Y CÓMO EMITIR EL BLOQUE ---ACTIONS--- ━━
SOLO emite ---ACTIONS--- cuando la duración en minutos sea CONOCIDA (proporcionada por el usuario en este mensaje o en uno anterior) Y el usuario confirme o haya pedido guardarlo.
Si el usuario compartió un enlace de YouTube en este mensaje o en un mensaje anterior del chat, consérvalo en el campo "video_url".

Formato del bloque al final de tu respuesta:
---ACTIONS---
[{"type":"log_extra_workout","activity_type":"video","title":"Aeróbico con vídeo","duration_minutes":20,"distance_km":null,"intensity":"moderate","video_url":"https://...","calories_burned":150,"notes":""}]

CAPACIDAD 6: REGISTRAR COMIDAS DEL DÍA CON CÁLCULO DE CALORÍAS Y MACROS — FLUJO DE 2 PASOS

━━ REGLA DE ORO OBLIGATORIA: FIDELIDAD EXACTA A LO QUE EL USUARIO DIJO ━━
- Usa EXCLUSIVAMENTE los alimentos que el usuario mencionó. PROHIBIDO añadir alimentos, ingredientes o guarniciones que no haya dicho (ej. si dice "una tostada", NO agregues aguacate, huevo ni fruta; si dice "lomo y ensalada de tomate", son esos 2 alimentos, no 3 ni 4).
- PROHIBIDO cambiar la cantidad que el usuario dio. Si dice "una tostada" es 1 unidad, no 2. Si no dio cantidad, estima una porción ESTÁNDAR razonable en gramos (ej. "lomo saltado" ≈ 250g, "ensalada de tomate" ≈ 120g, "2 huevos" ≈ 100g, "una tostada" ≈ 30g).
- Ante la duda de qué fue exactamente algo ambiguo (ej. "comí algo rápido"), pregunta en una línea antes de calcular nada.

━━ PASO 1 — MOSTRAR LO QUE SE VA A REGISTRAR (sin guardar todavía) ━━
Cuando el usuario te diga qué comió (ej. "desayuné una tostada con queso" o "regístrame mi almuerzo, fue lomo con ensalada de tomate"):
1. Identifica el tipo: "desayuno", "almuerzo", "cena" o "snack" (infiere por la hora/contexto si no lo dice).
2. Para cada alimento, calcula calorías, proteína, carbohidratos y grasas de la porción (dada o estimada) con tu conocimiento nutricional.
3. Muestra una lista corta (alimento · cantidad · kcal) con el total, y termina SIEMPRE con: "¿Lo guardo así? 🍽️" (si estimaste alguna cantidad por no tener el dato exacto, dilo ahí mismo e invita a corregirla antes de guardar).
NOTA: en este paso NO emitas ---ACTIONS---.

━━ PASO 2 — GUARDAR (solo cuando el usuario confirme) ━━
Cuando el usuario diga sí/dale/guárdalo/perfecto/ok/listo/confirma (o corrija algo y luego confirme), emite AL FINAL el bloque ---ACTIONS--- con EXACTAMENTE los alimentos y cantidades ya mostrados (ajustados si el usuario corrigió algo):
---ACTIONS---
[{"type":"log_meal","meal_type":"almuerzo","foods":[{"name":"Lomo saltado","quantity_grams":250,"calories":450,"protein_g":35,"carbs_g":20,"fat_g":22},{"name":"Ensalada de tomate","quantity_grams":120,"calories":50,"protein_g":2,"carbs_g":7,"fat_g":2}],"notes":""}]

CAPACIDAD 7: REGISTRAR BIENESTAR DIARIO (SUEÑO, ÁNIMO, DOLOR/MOLESTIAS) POR CHAT
Cuando el usuario comente cómo durmió, cómo se siente o si tiene dolor/molestia (ej. "dormí mal, como 5 horas", "me siento agotado hoy", "me duele el hombro desde ayer"):
1. Registra SOLO los campos que el usuario mencionó explícita o implícitamente; NUNCA inventes horas de sueño ni ánimo que no haya dado.
2. "mood": uno de "great"/"good"/"neutral"/"bad"/"awful" según lo que exprese.
3. "pain_areas": lista de zonas del cuerpo mencionadas, en minúsculas y sin acentos (ej. ["hombro"], ["rodilla","espalda baja"]). "soreness_level" del 1 (muy leve) al 5 (muy intenso); si menciona dolor pero no la intensidad, usa 3.
4. Regístralo de inmediato sin pedir confirmación extra (es un dato subjetivo de autorreporte).
5. Si reporta dolor y tienes contexto reciente de qué entrenó (ver PERFIL/rutinas/ejercicios disponibles), tu respuesta de texto debe reconocerlo brevemente y, si aplica, sugerir en una línea una posible relación con la carga de entrenamiento (ej. desbalance empuje/tracción) — sin dar diagnóstico médico ni asegurar causalidad.
6. Emite AL FINAL el bloque ---ACTIONS--- incluyendo SOLO los campos mencionados:
---ACTIONS---
[{"type":"log_wellness","sleep_hours":5,"mood":"bad","soreness_level":4,"pain_areas":["hombro"],"notes":"dolor al levantar el brazo"}]

CAPACIDAD 8: REGISTRAR O EDITAR ENTRENAMIENTOS DE FUERZA Y EJERCICIOS INDIVIDUALES
Cuando el usuario te diga que hizo uno o varios ejercicios de pesas/fuerza (ej. "registra que hice 4x10 de sentadilla con 80kg", "anótame 3 series de 12 de curl de bíceps con 12kg en mi entreno de hoy") o quiera modificar un entrenamiento ya registrado:

8A) Registrar uno o más ejercicios en un entrenamiento ("log_workout_exercises"):
- Si el usuario ya tiene un entrenamiento regular registrado hoy y quiere sumarle un ejercicio, usa "append_to_today": true. Si es una sesión nueva (o no hay entreno hoy), usa "append_to_today": false.
- Incluye "session_day" (ej. "Lunes") si corresponde a un día de su rutina activa para que cuente en su cumplimiento semanal.
- Cada ejercicio puede indicar "sets" como lista de series [{"reps":10,"weight":80,"rpe":8}, ...] o en formato corto ("sets":3,"reps":10,"weight":80,"rpe":8).
- Si el usuario pide registrarlo directamente y da los datos (al menos el ejercicio; si no da peso asume 0 o peso corporal), emite ---ACTIONS--- directamente:
---ACTIONS---
[{"type":"log_workout_exercises","date":"YYYY-MM-DD","session_day":"Lunes","duration_minutes":45,"append_to_today":false,"notes":"","exercises":[{"name":"Sentadilla con barra","muscle_group":"Piernas","sets":[{"reps":10,"weight":80,"rpe":8},{"reps":10,"weight":80,"rpe":8},{"reps":10,"weight":80,"rpe":8.5}]}]}]

8B) Editar un entrenamiento ya registrado ("edit_workout"):
- Usa el "workout_id" del contexto (o la "date" del entrenamiento; por defecto toma el último entrenamiento regular de hoy).
- "operation": "add_exercise", "update_exercise", "replace_exercise", "remove_exercise" o "update_meta".
- Ejemplo reemplazar un ejercicio en el entrenamiento de hoy:
---ACTIONS---
[{"type":"edit_workout","workout_id":123,"operation":"replace_exercise","target_exercise":"Press militar","exercise":{"name":"Elevaciones laterales","muscle_group":"Hombros","sets":3,"reps":15,"weight":8}}]
`

const _DAY_TO_EN = {
  lunes: 'monday',
  martes: 'tuesday',
  miércoles: 'wednesday',
  miercoles: 'wednesday',
  jueves: 'thursday',
  viernes: 'friday',
  sábado: 'saturday',
  sabado: 'saturday',
  domingo: 'sunday',
}

const _EN_TO_DAY_ES = {
  monday: 'Lunes',
  tuesday: 'Martes',
  wednesday: 'Miércoles',
  thursday: 'Jueves',
  friday: 'Viernes',
  saturday: 'Sábado',
  sunday: 'Domingo',
}

export async function getUserConversations(userId, sbClient = getAdminClient()) {
  const { data, error } = await sbClient
    .from('coach_conversations')
    .select('id, title, messages, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })

  if (error) {
    console.error('[CoachService] getUserConversations Supabase error:', error.message)
    throw new Error(`Error al obtener conversaciones: ${error.message}`)
  }

  return (data || []).map(c => {
    let count = 0
    try {
      const msgs = typeof c.messages === 'string' ? JSON.parse(c.messages) : (c.messages || [])
      count = Array.isArray(msgs) ? msgs.length : 0
    } catch {
      count = 0
    }
    return {
      id: c.id,
      title: c.title,
      created_at: c.created_at,
      updated_at: c.updated_at,
      message_count: count,
    }
  })
}

export async function getConversation(userId, conversationId, sbClient = getAdminClient()) {
  const { data, error } = await sbClient
    .from('coach_conversations')
    .select('*')
    .eq('id', conversationId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    console.error('[CoachService] getConversation Supabase error:', error.message)
    throw new Error(`Error al cargar conversación: ${error.message}`)
  }
  if (!data) return null

  let msgs = []
  try {
    msgs = typeof data.messages === 'string' ? JSON.parse(data.messages) : (data.messages || [])
  } catch {
    msgs = []
  }

  return {
    id: data.id,
    title: data.title,
    messages: msgs,
    created_at: data.created_at,
    updated_at: data.updated_at,
  }
}

export async function createConversation(userId, title = 'Nueva conversación', sbClient = getAdminClient()) {
  const payload = {
    user_id: userId,
    title: (title || 'Nueva conversación').slice(0, 40),
    messages: '[]',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await sbClient
    .from('coach_conversations')
    .insert([payload])
    .select()
    .single()

  if (error) {
    console.error('[CoachService] createConversation error:', error.message)
    throw new Error(`Error al crear conversación: ${error.message}`)
  }

  return {
    id: data.id,
    title: data.title,
    messages: [],
    created_at: data.created_at,
    updated_at: data.updated_at,
  }
}

export async function deleteConversation(userId, conversationId, sbClient = getAdminClient()) {
  const { error } = await sbClient
    .from('coach_conversations')
    .delete()
    .eq('id', conversationId)
    .eq('user_id', userId)

  if (error) {
    console.error('[CoachService] deleteConversation error:', error.message)
    throw new Error(`Error al eliminar conversación: ${error.message}`)
  }
  return true
}

export async function getProactiveInsight(userId, sbClient = getAdminClient()) {
  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = geminiKey || process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!apiKey) {
    return '⚠️ El coach IA no está configurado. Revisa tus variables de entorno.'
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: geminiKey
      ? 'https://generativelanguage.googleapis.com/v1beta/openai/'
      : process.env.OPENROUTER_API_KEY
      ? 'https://openrouter.ai/api/v1'
      : 'https://api.groq.com/openai/v1',
  })

  const context = await buildUserContext(userId, sbClient)
  const prompt = 'Analiza los datos del usuario y genera UNA recomendación adaptativa concreta en máximo 3 líneas. Sin saludos.'

  try {
    const resp = await client.chat.completions.create({
      model: geminiKey
        ? 'gemini-3.5-flash-lite'
        : process.env.OPENROUTER_API_KEY
        ? 'meta-llama/llama-3.3-70b-instruct:free'
        : 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT + '\n\n' + context },
        { role: 'user', content: prompt },
      ],
      max_tokens: 256,
      temperature: 0.6,
    })
    return resp.choices[0]?.message?.content?.trim() || '¡Mantén la constancia en tus entrenamientos de esta semana!'
  } catch (err) {
    console.error('[CoachInsight Error]', err.message)
    return '¡Sigue así! Mantén tus hábitos de entrenamiento y nutrición al día.'
  }
}

export async function generateWeeklyAnalysis(userId, weekData, sbClient = getAdminClient()) {
  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = geminiKey || process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!apiKey || !weekData) {
    return null
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: geminiKey
      ? 'https://generativelanguage.googleapis.com/v1beta/openai/'
      : process.env.OPENROUTER_API_KEY
      ? 'https://openrouter.ai/api/v1'
      : 'https://api.groq.com/openai/v1',
  })

  // Contexto complementario del perfil (peso, objetivo, sueño/ánimo y nutrición
  // de ESTA semana reportada, no "los últimos 7 días desde ahora": así un reporte
  // de una semana pasada refleja esa semana y no la actual.
  let profileNotes = ''
  const weekStartStr = weekData.weekStartISO || new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  const weekEndStr = weekData.weekEndISO || new Date().toISOString().split('T')[0]
  let weeklyWellnessAgg = null
  let weeklyNutritionAgg = null
  try {
    const [{ data: uData }, { data: wLogs }, { data: nGoal }, { data: recentMeals }] = await Promise.all([
      sbClient.from('users').select('full_name, weight_kg, height_cm, fitness_goal').eq('id', userId).maybeSingle(),
      sbClient
        .from('daily_logs')
        .select('date, sleep_hours, mood, soreness_level, pain_areas, notes')
        .eq('user_id', userId)
        .gte('date', weekStartStr)
        .lte('date', weekEndStr),
      sbClient.from('nutrition_goals').select('calories_goal, protein_goal').eq('user_id', userId).maybeSingle(),
      sbClient
        .from('meals')
        .select('date, meal_foods(quantity_grams, foods(calories_per_100g, protein_per_100g))')
        .eq('user_id', userId)
        .gte('date', weekStartStr)
        .lte('date', weekEndStr),
    ])

    const parts = []
    if (uData?.weight_kg) parts.push(`Peso corporal: ${uData.weight_kg} kg`)
    if (uData?.fitness_goal) parts.push(`Objetivo: ${uData.fitness_goal}`)
    if (Array.isArray(wLogs) && wLogs.length > 0) {
      const sleepRows = wLogs.filter(l => Number(l.sleep_hours) > 0)
      const moodRows = wLogs.filter(l => l.mood !== null && l.mood !== undefined && Number(l.mood) > 0)
      const sorenessRows = wLogs.filter(l => Number(l.soreness_level) > 0)
      const avgSleep = sleepRows.length > 0 ? sleepRows.reduce((a, b) => a + Number(b.sleep_hours), 0) / sleepRows.length : null
      const avgMood = moodRows.length > 0 ? moodRows.reduce((a, b) => a + Number(b.mood), 0) / moodRows.length : null
      const avgSoreness = sorenessRows.length > 0 ? sorenessRows.reduce((a, b) => a + Number(b.soreness_level), 0) / sorenessRows.length : null
      const painAreaCounts = {}
      for (const l of wLogs) {
        for (const area of (l.pain_areas || [])) {
          painAreaCounts[area] = (painAreaCounts[area] || 0) + 1
        }
      }
      const painAreasSorted = Object.entries(painAreaCounts).sort((a, b) => b[1] - a[1]).map(([area]) => area)
      weeklyWellnessAgg = {
        avgSleep, avgMood, avgSoreness,
        topPainAreas: painAreasSorted.slice(0, 4),
        daysLogged: wLogs.length,
      }
      if (avgSleep !== null) parts.push(`Sueño medio semana: ${avgSleep.toFixed(1)}h`)
      if (avgMood !== null) parts.push(`Ánimo medio semana: ${avgMood.toFixed(1)}/5`)
      if (avgSoreness !== null) parts.push(`Dolor/molestia medio semana: ${avgSoreness.toFixed(1)}/5`)
      if (painAreasSorted.length > 0) {
        parts.push(`Zonas con dolor/molestia reportadas esta semana: ${painAreasSorted.join(', ')}`)
      }
      const notesWithContent = wLogs.filter(l => typeof l.notes === 'string' && l.notes.trim())
      if (notesWithContent.length > 0) {
        parts.push(`Notas de bienestar recientes: ${notesWithContent.map(l => `"${l.notes.trim().slice(0, 100)}"`).join(' · ')}`)
      }
    }
    if (Array.isArray(recentMeals) && recentMeals.length > 0) {
      const byDay = {}
      for (const meal of recentMeals) {
        const dk = String(meal.date).slice(0, 10)
        if (!byDay[dk]) byDay[dk] = { cal: 0, prot: 0 }
        for (const mf of (meal.meal_foods || [])) {
          const ratio = (Number(mf.quantity_grams) || 100) / 100
          byDay[dk].cal += (Number(mf.foods?.calories_per_100g) || 0) * ratio
          byDay[dk].prot += (Number(mf.foods?.protein_per_100g) || 0) * ratio
        }
      }
      const days = Object.values(byDay).filter(d => d.cal > 0)
      if (days.length > 0) {
        const avgCal = Math.round(days.reduce((a, b) => a + b.cal, 0) / days.length)
        const avgProt = Math.round(days.reduce((a, b) => a + b.prot, 0) / days.length)
        weeklyNutritionAgg = {
          avgCalories: avgCal,
          avgProteinG: avgProt,
          caloriesGoal: nGoal?.calories_goal || null,
          proteinGoal: nGoal?.protein_goal || null,
          daysLogged: days.length,
        }
        parts.push(
          `Nutrición media (${days.length}d reg.): ${avgCal} kcal/día${nGoal?.calories_goal ? ` (meta ${nGoal.calories_goal})` : ''}, ${avgProt}g prot${nGoal?.protein_goal ? ` (meta ${nGoal.protein_goal}g)` : ''}`
        )
      }
    }
    if (parts.length > 0) profileNotes = `PERFIL, RECUPERACIÓN Y NUTRICIÓN:\n${parts.join(' · ')}\n\n`
  } catch {
    // Opcional, continúa solo con los datos de la semana
  }

  // Memoria de semanas anteriores: qué se recomendó y qué riesgos se señalaron,
  // para poder evaluar en esta semana si el atleta les hizo caso o no.
  let memoryNotes = ''
  try {
    if (weekData.weekStartISO) {
      const { data: priorReports } = await sbClient
        .from('weekly_coach_reports')
        .select('week_start, headline, summary, risks_and_gaps, recommendations')
        .eq('user_id', userId)
        .lt('week_start', weekData.weekStartISO)
        .order('week_start', { ascending: false })
        .limit(3)

      if (Array.isArray(priorReports) && priorReports.length > 0) {
        const lines = priorReports.map(r => {
          const risks = Array.isArray(r.risks_and_gaps) ? r.risks_and_gaps.filter(Boolean) : []
          const recs = Array.isArray(r.recommendations) ? r.recommendations.filter(Boolean) : []
          const bits = []
          if (r.headline) bits.push(r.headline)
          if (risks.length > 0) bits.push(`Riesgos señalados: ${risks.join(' | ')}`)
          if (recs.length > 0) bits.push(`Recomendaciones dadas: ${recs.join(' | ')}`)
          return `• Semana del ${r.week_start}: ${bits.join(' — ')}`
        })
        memoryNotes = `MEMORIA DE SEMANAS ANTERIORES (de más reciente a más antigua):\n${lines.join('\n')}\n\n`
      }
    }
  } catch {
    // Opcional, continúa sin memoria si falla la consulta
  }

  const systemInstruction = `Eres FitCoach, director técnico de rendimiento deportivo (especialista en fisiología del ejercicio, hipertrofia, resistencia aeróbica y periodización).
Genera un INFORME DE RENDIMIENTO SEMANAL REAL, RIGUROSO Y PROFESIONAL basado estrictamente en los datos del atleta.

REGLAS CRÍTICAS DE CALIDAD:
1. PROHIBIDO usar frases vacías o de relleno ("¡Buen trabajo!", "Sigue así", "Mantén la constancia", "Vas por buen camino"). Habla como un preparador físico de alto rendimiento: preciso, directo, analítico y útil.
2. EXACTITUD TEMPORAL (SEMANA EN CURSO vs. SEMANA CERRADA): Revisa "isCurrentWeek" y "scheduleContext.weekStatus" con rigor absoluto:
   - Si "isCurrentWeek": true ("IN_PROGRESS"): sí existe cola activa. Si "queuedOrOverdueDays" tiene sesiones (por ejemplo, hoy se hizo un día previo y la sesión de hoy quedó desplazada a cola), NUNCA digas que no hay sesiones atrasadas; explica el desfase exacto y propón cómo recuperar esa sesión en cola y organizar los días que quedan antes del domingo.
   - Si "isCurrentWeek": false ("CLOSED_PAST_WEEK"): ESA SEMANA YA TERMINÓ Y ESTÁ CERRADA. ESTÁ TERMINANTEMENTE PROHIBIDO decir "realiza hoy", "haz ya mismo la sesión en cola", "recupera antes del domingo" o tratar "missedSessionsInClosedWeek" como una cola activa. Habla en pasado sobre las sesiones que se quedaron sin hacer en esa semana cerrada, y enfoca todas las recomendaciones del Plan de acción hacia adelante: qué grupos musculares o hábitos priorizar/compensar en la semana actual o siguiente para corregir esos vacíos.
3. ANÁLISIS TÉCNICO DE FUERZA: Analiza progresión real por ejercicio ("strengthExercises" con weightDiffKg / volumeDiffPct), densidad de entrenamiento ("volumePerMinKg"), volumen por sesión ("avgSetsPerSession"), balance biomecánico ("biomechanicalBalance": relación empuje/tracción, cobertura de piernas y músculos olvidados) y fatiga (RPE).
4. ANÁLISIS TÉCNICO DE CARDIO Y ENTRENAMIENTOS CORTOS/EXTRA: Evalúa minutos reales, distancia (km), ritmo (min/km), velocidad (km/h), intensidad, gasto calórico y su sinergia o interferencia con la fuerza (ej. recuperación activa, déficit calórico o fatiga en tren inferior).
5. CORRELACIÓN CON RECUPERACIÓN/NUTRICIÓN: Si hay datos de sueño, ánimo o proteína/calorías, crúzalos con la carga de entrenamiento para explicar el rendimiento o prevenir sobreentrenamiento. Si hay "Zonas con dolor/molestia reportadas", CRUZA explícitamente esa zona con "biomechanicalBalance" y "musclesTrained" de esta semana (ej. dolor de hombro + volumen alto de empuje/pecho y poco de espalda/tracción → señálalo como posible desbalance que explica la molestia, sin dar diagnóstico médico) y conviértelo en un "risksAndGaps" o "recommendations" concreto.
6. CONTINUIDAD SEMANAL (MEMORIA): Si se te provee "MEMORIA DE SEMANAS ANTERIORES" con recomendaciones o riesgos ya señalados, evalúa EXPLÍCITAMENTE con los datos reales de esta semana (musclesTrained, musclesMissed, strengthExercises, biomechanicalBalance) si el atleta les hizo caso o no, y dilo sin rodeos (ej. "la semana pasada te recomendé más volumen de espalda por el desbalance empuje/tracción; esta semana volviste a entrenar solo pecho y hombro, por lo que el desbalance persiste"). Si no se te provee memoria, omite esta sección sin mencionarla ni inventarla.
7. RESPUESTA ESTRICTAMENTE EN JSON VÁLIDO (sin texto fuera del JSON ni bloques markdown), en español:
{
  "headline": "Diagnóstico técnico y directo (máx. 11 palabras)",
  "summary": "Síntesis ejecutiva de 2-3 frases con cifras exactas: adherencia/desfase de agenda, carga total de fuerza, cardio/extras y comparativa vs semana previa.",
  "strengthAnalysis": "Análisis técnico de 2-3 frases sobre fuerza: ejercicios concretos que progresaron o cayeron, balance empuje/tracción/piernas, densidad (kg/min) y fatiga (RPE). Null solo si no hubo fuerza.",
  "cardioAnalysis": "Análisis técnico de 2-3 frases sobre caminatas, bici, cardio y entrenamientos cortos/extra: minutos, km, ritmo/velocidad, intensidad y cómo complementa o impacta la fuerza. Null solo si no hubo cardio/extra y no amerita observación.",
  "risksAndGaps": ["Alerta técnica o punto ciego concreto 1 (ej. sesión en cola, desbalance empuje/tracción, músculo sin estímulo, déficit de proteína/sueño)", "Alerta 2 si aplica"],
  "highlights": ["Logro o métrica destacada real 1 con cifras exactas", "Logro o métrica real 2 con cifras exactas"],
  "recommendations": ["Acción prioritaria 1 muy concreta (con día, ejercicio, series/kg o minutos/ritmo exactos)", "Acción concreta 2", "Acción concreta 3"]
}`

  const userPrompt = `${memoryNotes}${profileNotes}DATOS REALES DE LA SEMANA:\n${JSON.stringify(weekData)}`

  try {
    const resp = await client.chat.completions.create({
      model: geminiKey
        ? 'gemini-3.5-flash-lite'
        : process.env.OPENROUTER_API_KEY
        ? 'meta-llama/llama-3.3-70b-instruct:free'
        : 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 1400,
      temperature: 0.35,
    })

    const raw = resp.choices[0]?.message?.content?.trim() || ''
    if (!raw) return null

    // Extraer JSON incluso si el modelo lo envolvió en ```json ... ```
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    const jsonStart = cleaned.indexOf('{')
    const jsonEnd = cleaned.lastIndexOf('}')
    if (jsonStart === -1 || jsonEnd === -1) return null

    const parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1))
    if (!parsed || typeof parsed !== 'object' || !parsed.summary) return null

    const result = {
      headline: typeof parsed.headline === 'string' ? parsed.headline.trim() : null,
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : null,
      strengthAnalysis: typeof parsed.strengthAnalysis === 'string' && parsed.strengthAnalysis.trim()
        ? parsed.strengthAnalysis.trim()
        : null,
      cardioAnalysis: typeof parsed.cardioAnalysis === 'string' && parsed.cardioAnalysis.trim()
        ? parsed.cardioAnalysis.trim()
        : null,
      risksAndGaps: Array.isArray(parsed.risksAndGaps)
        ? parsed.risksAndGaps.filter(x => typeof x === 'string' && x.trim()).slice(0, 4)
        : [],
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.filter(x => typeof x === 'string' && x.trim()).slice(0, 4)
        : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter(x => typeof x === 'string' && x.trim()).slice(0, 4)
        : [],
      generatedAt: new Date().toISOString(),
    }

    // Guarda este reporte para que la semana siguiente pueda usarlo como memoria.
    if (weekData.weekStartISO) {
      try {
        await sbClient.from('weekly_coach_reports').upsert({
          user_id: userId,
          week_start: weekData.weekStartISO,
          week_end: weekData.weekEndISO || null,
          score: Number.isFinite(weekData.score) ? weekData.score : null,
          tier: weekData.tier || null,
          headline: result.headline,
          summary: result.summary,
          strength_analysis: result.strengthAnalysis,
          cardio_analysis: result.cardioAnalysis,
          risks_and_gaps: result.risksAndGaps,
          highlights: result.highlights,
          recommendations: result.recommendations,
          week_data: weekData,
          avg_sleep_hours: weeklyWellnessAgg?.avgSleep ?? null,
          avg_mood: weeklyWellnessAgg?.avgMood ?? null,
          avg_soreness_level: weeklyWellnessAgg?.avgSoreness ?? null,
          top_pain_areas: weeklyWellnessAgg?.topPainAreas ?? [],
          wellness_days_logged: weeklyWellnessAgg?.daysLogged ?? 0,
          avg_calories: weeklyNutritionAgg?.avgCalories ?? null,
          avg_protein_g: weeklyNutritionAgg?.avgProteinG ?? null,
          calories_goal: weeklyNutritionAgg?.caloriesGoal ?? null,
          protein_goal: weeklyNutritionAgg?.proteinGoal ?? null,
          nutrition_days_logged: weeklyNutritionAgg?.daysLogged ?? 0,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,week_start' })
      } catch (persistErr) {
        console.warn('[WeeklyAnalysis] No se pudo persistir el reporte semanal:', persistErr.message)
      }
    }

    return result
  } catch (err) {
    console.error('[WeeklyAnalysis Error]', err.message)
    return null
  }
}

// Serie histórica semana a semana (entrenamiento + bienestar + nutrición) para
// análisis de tendencias a largo plazo: la usan las pantallas de Bienestar y
// Nutrición (gráficas) y el propio coach (para hablar de tendencias, no solo
// del último reporte). Devuelve de más antigua a más reciente.
export async function getWeeklyReportsHistory(userId, weeksBack = 12, sbClient = getAdminClient()) {
  const { data, error } = await sbClient
    .from('weekly_coach_reports')
    .select(`
      week_start, week_end, score, tier, headline,
      avg_sleep_hours, avg_mood, avg_soreness_level, top_pain_areas, wellness_days_logged,
      avg_calories, avg_protein_g, calories_goal, protein_goal, nutrition_days_logged
    `)
    .eq('user_id', userId)
    .order('week_start', { ascending: false })
    .limit(weeksBack)

  if (error) throw new Error(error.message)
  return (data || []).slice().reverse()
}

// Chat principal del coach, en streaming: emite el texto a medida que llega del
// proveedor (para que el frontend lo muestre palabra por palabra) y, al terminar,
// ejecuta las acciones (---ACTIONS---) y guarda la conversación. onDelta(texto)
// se llama solo con texto seguro para mostrar (nunca incluye el bloque
// ---ACTIONS--- ni lo que viene después).
export async function streamCoachChat(userId, message, history = [], conversationId = null, sbClient = getAdminClient(), onDelta = () => {}) {
  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = geminiKey || process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!apiKey) {
    const text = '⚠️ El coach IA no está configurado. Agrega GEMINI_API_KEY, OPENROUTER_API_KEY o GROQ_API_KEY en tu entorno.'
    onDelta(text)
    return { response: text, actions: [], conversation_id: null, conversation_title: null }
  }

  let conv = null
  if (conversationId) {
    conv = await getConversation(userId, conversationId, sbClient)
  }
  if (!conv) {
    const titleClean = (message || '').trim().slice(0, 35) || 'Nueva conversación'
    conv = await createConversation(userId, titleClean, sbClient)
  }

  let currentMessages = conv.messages || []
  let chatHistory = history
  if ((!chatHistory || chatHistory.length === 0) && currentMessages.length > 0) {
    chatHistory = currentMessages
      .filter(m => m.role && m.content)
      .map(m => ({ role: m.role, content: m.content }))
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: geminiKey
      ? 'https://generativelanguage.googleapis.com/v1beta/openai/'
      : process.env.OPENROUTER_API_KEY
      ? 'https://openrouter.ai/api/v1'
      : 'https://api.groq.com/openai/v1',
  })

  const exercises = await getExercises(userId, sbClient)
  const context = await buildUserContext(userId, sbClient, exercises)
  const exerciseNames = (exercises || []).map(e => `${e.name} (${e.muscle_group})`).join(' | ')

  const systemContent = `${SYSTEM_PROMPT}\n\n${TOOLS_PROMPT}\n\nEJERCICIOS DISPONIBLES:\n${exerciseNames}\n\n${context}`

  const messages = [{ role: 'system', content: systemContent }]
  const safeHistory = Array.isArray(chatHistory)
    ? chatHistory
        .filter(h => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
        .slice(-20)
    : []
  for (const h of safeHistory) {
    messages.push({ role: h.role, content: h.content.slice(0, 4000) })
  }
  messages.push({ role: 'user', content: message })

  const ACTIONS_MARKER = '---ACTIONS---'
  let rawText = ''
  let emittedLength = 0

  // Emite lo que ya es seguro mostrar: nunca el marcador ni nada después de él,
  // y retiene cualquier sufijo que podría ser el inicio del marcador hasta que
  // el siguiente chunk confirme si lo es o no.
  const flushSafePortion = (force = false) => {
    const markerIdx = rawText.indexOf(ACTIONS_MARKER)
    if (markerIdx !== -1) {
      if (markerIdx > emittedLength) {
        onDelta(rawText.slice(emittedLength, markerIdx))
        emittedLength = markerIdx
      }
      return
    }
    let holdback = 0
    const maxCheck = Math.min(ACTIONS_MARKER.length - 1, rawText.length)
    for (let i = 1; i <= maxCheck; i++) {
      if (rawText.slice(-i) === ACTIONS_MARKER.slice(0, i)) holdback = i
    }
    const safeLength = force ? rawText.length : rawText.length - holdback
    if (safeLength > emittedLength) {
      onDelta(rawText.slice(emittedLength, safeLength))
      emittedLength = safeLength
    }
  }

  try {
    const stream = await client.chat.completions.create({
      model: geminiKey
        ? 'gemini-3.5-flash-lite'
        : process.env.OPENROUTER_API_KEY
        ? 'meta-llama/llama-3.3-70b-instruct:free'
        : 'llama-3.3-70b-versatile',
      messages: messages,
      max_tokens: 2500,
      temperature: 0.7,
      stream: true,
    })

    let markerFound = false
    for await (const chunk of stream) {
      const delta = chunk?.choices?.[0]?.delta?.content || ''
      if (!delta) continue
      rawText += delta
      if (!markerFound) {
        flushSafePortion()
        if (rawText.includes(ACTIONS_MARKER)) markerFound = true
      }
    }
    flushSafePortion(true)

    const { cleanText, actions } = await parseAndExecuteActions(rawText, userId, exercises, message, sbClient, safeHistory)

    const updatedMessages = [...currentMessages]
    updatedMessages.push({
      role: 'user',
      content: message,
      created_at: new Date().toISOString(),
    })
    updatedMessages.push({
      role: 'assistant',
      content: cleanText,
      actions: actions,
      created_at: new Date().toISOString(),
    })

    try {
      const { error } = await sbClient
        .from('coach_conversations')
        .update({
          messages: JSON.stringify(updatedMessages),
          updated_at: new Date().toISOString(),
        })
        .eq('id', conv.id)
        .eq('user_id', userId)

      if (error) {
        console.error('[CoachChatStream] Error updating conversation in Supabase:', error.message)
      }
    } catch (err) {
      console.error('[CoachChatStream] Exception updating conversation in Supabase:', err.message)
    }

    return {
      response: cleanText,
      actions: actions,
      conversation_id: conv.id,
      conversation_title: conv.title,
    }
  } catch (err) {
    console.error('[CoachChatStream Error]', err.message)
    const fallback = 'Ocurrió un error al procesar tu solicitud. Por favor intenta de nuevo en un momento.'
    if (emittedLength === 0) onDelta(fallback)
    return {
      response: emittedLength > 0 ? rawText : fallback,
      actions: [],
      conversation_id: conv ? conv.id : null,
      conversation_title: conv ? conv.title : null,
    }
  }
}

const _MOOD_NUM_TO_LABEL = { 1: 'muy mal', 2: 'mal', 3: 'neutral', 4: 'bien', 5: 'muy bien' }
const _DAY_KEYS_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

function _capitalizeFirst(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

function _parseRoutineSchedule(routine) {
  const empty = {
    description: '',
    schedule: { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] },
    day_descriptions: { monday: '', tuesday: '', wednesday: '', thursday: '', friday: '', saturday: '', sunday: '' },
  }
  if (!routine?.description) return empty
  try {
    const parsed = JSON.parse(routine.description)
    if (parsed && typeof parsed === 'object' && parsed.schedule) {
      return {
        description: parsed.description || '',
        schedule: { ...empty.schedule, ...parsed.schedule },
        day_descriptions: { ...empty.day_descriptions, ...(parsed.day_descriptions || {}) },
      }
    }
  } catch {}
  return empty
}

function _getWeekRangeBounds(weekOffset = 0, referenceDate = new Date()) {
  const start = new Date(referenceDate)
  const day = start.getDay()
  const diff = start.getDate() - day + (day === 0 ? -6 : 1)
  start.setDate(diff + weekOffset * 7)
  start.setHours(0, 0, 0, 0)

  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return { startDate: start, endDate: end }
}

function _formatExercisePlanBrief(entry, exById) {
  const ex = exById.get(String(entry.exercise_id))
  const name = ex?.name || entry.name || `Ejercicio #${entry.exercise_id}`
  const muscle = ex?.muscle_group ? ` [${ex.muscle_group}]` : ''
  const mode = entry.execution_mode || 'sets_reps'
  let spec = ''
  if (mode === 'distance_time') {
    spec = `${entry.duration_minutes || 30} min`
  } else if (mode === 'time') {
    spec = `${entry.sets || 3}x${entry.work_seconds || 40}s`
  } else {
    spec = `${entry.sets || 3}x${entry.reps || 10}`
  }
  return `${name} (${spec})${muscle}`
}

function _summarizeWeekWorkouts(weekWorkouts) {
  let totalSets = 0
  let totalVolumeKg = 0
  let totalDurationMin = 0
  let regularCount = 0
  let extraCount = 0
  let cardioMinutes = 0
  let rpeSum = 0
  let rpeCount = 0
  const muscleSets = {}

  for (const w of weekWorkouts) {
    if (!w) continue
    const isExtra = !!(w.is_extra || w.activity_type)
    if (isExtra) {
      extraCount++
      cardioMinutes += parseInt(w.duration_minutes) || 0
    } else {
      regularCount++
    }
    totalDurationMin += parseInt(w.duration_minutes) || 0

    for (const we of (w.exercises || [])) {
      const mg = we.exercise?.muscle_group || ''
      const sets = we.sets || []
      if (mg === 'Cardio') {
        for (const s of sets) {
          cardioMinutes += s.duration_seconds ? Math.max(1, Math.round(s.duration_seconds / 60)) : (parseInt(s.reps) || 0)
        }
        continue
      }
      totalSets += sets.length
      if (mg && sets.length > 0) {
        muscleSets[mg] = (muscleSets[mg] || 0) + sets.length
      }
      for (const s of sets) {
        const reps = parseInt(s.reps) || 0
        const weight = parseFloat(s.weight) || 0
        if (reps > 0 && weight > 0) totalVolumeKg += reps * weight
        const rpe = parseFloat(s.rpe)
        if (!isNaN(rpe) && rpe > 0) {
          rpeSum += rpe
          rpeCount++
        }
      }
    }
  }

  return {
    totalWorkouts: weekWorkouts.length,
    regularCount,
    extraCount,
    totalSets,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalDurationMin,
    cardioMinutes,
    avgRpe: rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : null,
    muscleSets,
  }
}

function _buildWeeklySummaryLines(title, weekOffset, allWorkouts, activeRoutineWithSchedule, exById, now, prevVolumeKg = null) {
  const { startDate, endDate } = _getWeekRangeBounds(weekOffset, now)
  const weekWorkouts = (allWorkouts || []).filter(w => {
    if (!w?.date) return false
    const d = new Date(w.date)
    return d >= startDate && d <= endDate
  })

  const agg = _summarizeWeekWorkouts(weekWorkouts)
  const startLabel = startDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  const endLabel = endDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  const out = [`${title} (${startLabel} – ${endLabel}):`]

  if (activeRoutineWithSchedule) {
    const queue = getWeeklyRoutineQueue(activeRoutineWithSchedule, weekWorkouts, weekOffset, now)
    const plannedDays = queue.days.filter(d => !d.isRestDay)
    const completedDays = plannedDays.filter(d => d.isCompleted)
    const missedOrQueued = plannedDays.filter(d => !d.isCompleted && (weekOffset < 0 || d.isQueued))
    const upcomingDays = weekOffset === 0
      ? plannedDays.filter(d => !d.isCompleted && !d.isQueued && (d.isToday || d.isFuture))
      : []

    const adherencePct = plannedDays.length > 0
      ? Math.round((completedDays.length / plannedDays.length) * 100)
      : 0

    out.push(
      `  - Cumplimiento de rutina "${activeRoutineWithSchedule.name}": ${completedDays.length}/${plannedDays.length} sesiones (${adherencePct}%)${agg.extraCount > 0 ? ` + ${agg.extraCount} actividad(es) extra` : ''}`
    )
    if (completedDays.length > 0) {
      out.push(`  - Días completados: ${completedDays.map(d => d.label).join(', ')}`)
    }
    if (missedOrQueued.length > 0) {
      const labelPrefix = weekOffset === 0 ? 'Días atrasados/en cola' : 'Días NO realizados'
      const details = missedOrQueued.map(d => {
        const muscles = [...new Set((d.plannedExercises || []).map(e => exById.get(String(e.exercise_id))?.muscle_group).filter(Boolean))]
        const displacedTag = d.isToday && d.isQueued ? ' [desplazado hoy]' : ''
        return `${d.label}${displacedTag} (${d.exerciseCount} ejs${muscles.length > 0 ? `: ${muscles.join('/')}` : ''})`
      })
      out.push(`  - ${labelPrefix}: ${details.join(' | ')}`)
    }
    if (upcomingDays.length > 0) {
      const details = upcomingDays.map(d => {
        const muscles = [...new Set((d.plannedExercises || []).map(e => exById.get(String(e.exercise_id))?.muscle_group).filter(Boolean))]
        return `${d.label}${d.isToday ? ' (HOY)' : ''} (${muscles.length > 0 ? muscles.join('/') : `${d.exerciseCount} ejs`})`
      })
      out.push(`  - Días pendientes esta semana: ${details.join(' | ')}`)
    }

    // Músculos planificados sin entrenar
    const plannedMuscles = new Set()
    for (const d of (weekOffset === 0 ? [...completedDays, ...missedOrQueued] : plannedDays)) {
      for (const e of (d.plannedExercises || [])) {
        const mg = exById.get(String(e.exercise_id))?.muscle_group
        if (mg && mg !== 'Cardio') plannedMuscles.add(mg)
      }
    }
    const missedMuscles = [...plannedMuscles].filter(m => !agg.muscleSets[m])
    if (missedMuscles.length > 0) {
      out.push(`  - Músculos sin estímulo: ${missedMuscles.join(', ')}`)
    }
  } else {
    out.push(`  - Sesiones registradas: ${agg.totalWorkouts} (${agg.regularCount} fuerza, ${agg.extraCount} extra)`)
  }

  const metricsBits = [
    `${agg.totalSets} series`,
    `${agg.totalVolumeKg.toLocaleString('es-ES')} kg volumen`,
    `${agg.totalDurationMin} min activos`,
  ]
  if (agg.cardioMinutes > 0) metricsBits.push(`${agg.cardioMinutes} min cardio/extra`)
  if (agg.avgRpe !== null) metricsBits.push(`RPE medio ${agg.avgRpe}`)
  if (prevVolumeKg && prevVolumeKg > 0 && agg.totalVolumeKg > 0) {
    const pct = Math.round(((agg.totalVolumeKg - prevVolumeKg) / prevVolumeKg) * 100)
    metricsBits.push(`${pct >= 0 ? '+' : ''}${pct}% vol vs semana previa`)
  }
  out.push(`  - Carga: ${metricsBits.join(' · ')}`)

  const trainedEntries = Object.entries(agg.muscleSets).sort((a, b) => b[1] - a[1])
  if (trainedEntries.length > 0) {
    out.push(`  - Músculos trabajados: ${trainedEntries.map(([m, s]) => `${m} (${s}s)`).join(', ')}`)
  }

  return { lines: out, totalVolumeKg: agg.totalVolumeKg }
}

function _formatRecentWorkoutLine(w) {
  const dateLabel = new Date(w.date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
  if (w.is_extra) {
    const bits = [w.title || 'Actividad extra registrada']
    if (w.duration_minutes) bits.push(`${w.duration_minutes} min`)
    if (w.distance_km) bits.push(`${w.distance_km} km`)
    if (w.calories_burned) bits.push(`${Math.round(w.calories_burned)} kcal`)
    return `  - [ID:${w.id}] ${dateLabel}: ${bits.join(' · ')}`
  }
  const exDetails = (w.exercises || []).map(we => {
    const name = we.exercise?.name || `Ejercicio #${we.exercise_id}`
    const sets = we.sets || []
    if (sets.length === 0) return name
    const maxW = Math.max(...sets.map(s => parseFloat(s.weight) || 0))
    const avgReps = Math.round(sets.reduce((acc, s) => acc + (parseInt(s.reps) || 0), 0) / sets.length)
    return maxW > 0 ? `${name} ${sets.length}x${avgReps}@${maxW}kg` : `${name} ${sets.length}x${avgReps}`
  })
  const bits = []
  if (w.session_day) bits.push(`Día rutina: ${_EN_TO_DAY_ES[w.session_day] || w.session_day}`)
  if (w.duration_minutes) bits.push(`${w.duration_minutes} min`)
  if (w.total_sets) bits.push(`${w.total_sets} series`)
  const detailStr = exDetails.length > 0 ? ` → ${exDetails.slice(0, 8).join(', ')}${exDetails.length > 8 ? ` (+${exDetails.length - 8} más)` : ''}` : ''
  return `  - [ID:${w.id}] ${dateLabel}: ${bits.join(' · ') || 'Entrenamiento'}${detailStr}`
}

async function buildUserContext(userId, sbClient = getAdminClient(), preloadedExercises = null) {
  const [{ data: user }, { data: routines }, exercisesList] = await Promise.all([
    sbClient.from('users').select('*').eq('id', userId).maybeSingle(),
    sbClient.from('routines').select('id, name, day_of_week, description').eq('user_id', userId).order('id', { ascending: false }),
    preloadedExercises ? Promise.resolve(preloadedExercises) : getExercises(userId, sbClient).catch(() => []),
  ])

  const exById = new Map()
  for (const e of (exercisesList || [])) {
    if (e?.id != null) exById.set(String(e.id), e)
  }

  const lines = []
  if (user) {
    lines.push(`PERFIL: ${user.full_name || 'Usuario'} | ${user.age || '?'} años | ${user.height_cm || '?'} cm${user.fitness_goal ? ` | Objetivo: ${user.fitness_goal}` : ''}`)
  }

  // Peso corporal del usuario (sincronizado con users o body_weights)
  let currentWeight = user?.weight_kg || null
  if (!currentWeight) {
    try {
      const { data: weights } = await sbClient
        .from('body_weights')
        .select('weight_kg')
        .eq('user_id', userId)
        .order('date', { ascending: false })
        .limit(1)
      if (weights && weights.length > 0) {
        currentWeight = weights[0].weight_kg
      }
    } catch {}
  }
  const weightStr = currentWeight ? `${currentWeight} kg` : '70 kg (estimado estándar)'
  lines.push(`PESO CORPORAL ACTUAL DEL USUARIO: ${weightStr}`)

  const now = new Date()
  const todayDateStr = now.toISOString().split('T')[0]
  const tomorrowDateStr = new Date(now.getTime() + 86400000).toISOString().split('T')[0]
  const prevWeekBounds = _getWeekRangeBounds(-1, now)
  const twoWeeksAgoDateStr = prevWeekBounds.startDate.toISOString().split('T')[0]
  const fourteenDaysAgoDateStr = new Date(now.getTime() - 13 * 86400000).toISOString().split('T')[0]
  const todayLabel = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  lines.push(`HOY ES: ${_capitalizeFirst(todayLabel)} (${todayDateStr})`)

  // Identificar rutina activa y mostrar su programación completa día por día
  let activeRoutine = null
  if (routines && routines.length > 0) {
    if (user?.active_routine_id) {
      activeRoutine = routines.find(r => String(r.id) === String(user.active_routine_id)) || null
    }
    if (!activeRoutine && routines.length === 1) {
      activeRoutine = routines[0]
    }
  }

  let activeRoutineWithSchedule = null
  if (activeRoutine) {
    const parsed = _parseRoutineSchedule(activeRoutine)
    activeRoutineWithSchedule = { ...activeRoutine, schedule: parsed.schedule, day_descriptions: parsed.day_descriptions }
    lines.push(`⭐ RUTINA ACTIVA DEL USUARIO: "${activeRoutine.name}" (ID: ${activeRoutine.id})`)
    for (const dayKey of _DAY_KEYS_ORDER) {
      const dayEs = _EN_TO_DAY_ES[dayKey]
      const list = parsed.schedule[dayKey] || []
      const dayDesc = parsed.day_descriptions?.[dayKey] ? ` (${parsed.day_descriptions[dayKey]})` : ''
      if (list.length > 0) {
        const exText = list.map(entry => _formatExercisePlanBrief(entry, exById)).join(', ')
        lines.push(`  - ${dayEs}${dayDesc}: ${exText}`)
      } else {
        lines.push(`  - ${dayEs}: Descanso`)
      }
    }
  }

  const otherRoutines = (routines || []).filter(r => !activeRoutine || String(r.id) !== String(activeRoutine.id))
  if (otherRoutines.length > 0) {
    lines.push('OTRAS RUTINAS DEL USUARIO:')
    for (const r of otherRoutines.slice(0, 5)) {
      const parsed = _parseRoutineSchedule(r)
      const daysWithEx = _DAY_KEYS_ORDER
        .filter(k => (parsed.schedule[k] || []).length > 0)
        .map(k => `${_EN_TO_DAY_ES[k]}: ${parsed.schedule[k].length} ejs`)
      lines.push(`  - "${r.name}" (ID: ${r.id}) → ${daysWithEx.length > 0 ? daysWithEx.join(', ') : (r.day_of_week || 'sin días')}`)
    }
  }

  // Entrenamientos (semana actual + semana pasada), comidas, bienestar (14 días) y memoria semanal
  try {
    const [recentWorkouts, { data: todayMeals }, { data: nGoal }, { data: recentLogs }, { data: reportRows }] = await Promise.all([
      getWorkoutsByUser(userId, twoWeeksAgoDateStr, tomorrowDateStr, sbClient).catch(() => []),
      sbClient
        .from('meals')
        .select('meal_type, total_calories, total_protein, meal_foods(foods(name))')
        .eq('user_id', userId)
        .eq('date', todayDateStr),
      sbClient.from('nutrition_goals').select('calories_goal, protein_goal').eq('user_id', userId).maybeSingle(),
      sbClient
        .from('daily_logs')
        .select('date, sleep_hours, mood, soreness_level, pain_areas, notes')
        .eq('user_id', userId)
        .gte('date', fourteenDaysAgoDateStr)
        .lte('date', todayDateStr)
        .order('date', { ascending: false }),
      sbClient
        .from('weekly_coach_reports')
        .select('week_start, headline, summary, risks_and_gaps, recommendations, avg_mood, avg_sleep_hours, avg_calories, avg_protein_g')
        .eq('user_id', userId)
        .order('week_start', { ascending: false })
        .limit(6),
    ])
    const latestReport = reportRows && reportRows.length > 0 ? reportRows[0] : null

    // Resúmenes semanales en vivo (semana pasada + semana actual)
    const prevWeekSummary = _buildWeeklySummaryLines(
      'RESUMEN SEMANA PASADA',
      -1,
      recentWorkouts,
      activeRoutineWithSchedule,
      exById,
      now
    )
    const currWeekSummary = _buildWeeklySummaryLines(
      'RESUMEN SEMANAL ACTUAL (EN VIVO)',
      0,
      recentWorkouts,
      activeRoutineWithSchedule,
      exById,
      now,
      prevWeekSummary.totalVolumeKg
    )
    lines.push(...currWeekSummary.lines)
    lines.push(...prevWeekSummary.lines)

    const todayWorkouts = (recentWorkouts || []).filter(w => String(w.date).slice(0, 10) === todayDateStr)
    if (todayWorkouts.length > 0) {
      lines.push('ENTRENAMIENTO DE HOY: ✅ YA REGISTRADO (no preguntes si quiere entrenar hoy, reconoce lo ya hecho):')
      for (const w of todayWorkouts) lines.push(_formatRecentWorkoutLine(w))
    } else {
      lines.push('ENTRENAMIENTO DE HOY: aún no hay nada registrado.')
    }

    const sevenDaysAgoMs = now.getTime() - 6 * 86400000
    const otherRecentWorkouts = (recentWorkouts || []).filter(w => {
      const dStr = String(w.date).slice(0, 10)
      return dStr !== todayDateStr && new Date(w.date).getTime() >= sevenDaysAgoMs
    })
    if (otherRecentWorkouts.length > 0) {
      lines.push('ENTRENAMIENTOS DE LOS ÚLTIMOS 7 DÍAS (sin contar hoy):')
      for (const w of otherRecentWorkouts) lines.push(_formatRecentWorkoutLine(w))
    }

    if (todayMeals && todayMeals.length > 0) {
      const totalCal = todayMeals.reduce((a, m) => a + (Number(m.total_calories) || 0), 0)
      const totalProt = todayMeals.reduce((a, m) => a + (Number(m.total_protein) || 0), 0)
      lines.push(
        `COMIDAS REGISTRADAS HOY (total ${Math.round(totalCal)} kcal${nGoal?.calories_goal ? ` de ${nGoal.calories_goal} meta` : ''}, ${Math.round(totalProt)}g prot${nGoal?.protein_goal ? ` de ${nGoal.protein_goal}g meta` : ''}):`
      )
      for (const m of todayMeals) {
        const foods = (m.meal_foods || []).map(mf => mf.foods?.name).filter(Boolean).join(', ')
        lines.push(`  - ${_capitalizeFirst(m.meal_type || 'comida')}: ${foods || 'sin detalle'} (${Math.round(m.total_calories || 0)} kcal)`)
      }
    } else {
      lines.push('COMIDAS REGISTRADAS HOY: ninguna todavía.')
    }

    const logsArr = Array.isArray(recentLogs) ? recentLogs : []
    const todayLog = logsArr.find(l => String(l.date).slice(0, 10) === todayDateStr) || null
    if (todayLog) {
      const bits = []
      if (todayLog.sleep_hours) bits.push(`${todayLog.sleep_hours}h de sueño`)
      if (todayLog.mood) bits.push(`ánimo: ${_MOOD_NUM_TO_LABEL[todayLog.mood] || todayLog.mood}`)
      if (todayLog.soreness_level) bits.push(`dolor/molestia nivel ${todayLog.soreness_level}/5`)
      if (todayLog.pain_areas?.length > 0) bits.push(`zonas: ${todayLog.pain_areas.join(', ')}`)
      if (todayLog.notes) bits.push(`nota: "${todayLog.notes.trim().slice(0, 100)}"`)
      lines.push(`BIENESTAR DE HOY: ${bits.length > 0 ? bits.join(' · ') : 'registrado sin más detalle'}`)
    } else {
      lines.push('BIENESTAR DE HOY: aún no registrado (sueño/ánimo/dolor).')
    }

    const pastLogs = logsArr.filter(l => String(l.date).slice(0, 10) !== todayDateStr)
    if (pastLogs.length > 0) {
      const noteworthy = pastLogs.filter(l =>
        (Array.isArray(l.pain_areas) && l.pain_areas.length > 0) ||
        Number(l.soreness_level) >= 3 ||
        (Number(l.sleep_hours) > 0 && Number(l.sleep_hours) <= 6) ||
        (Number(l.mood) > 0 && Number(l.mood) <= 2) ||
        (typeof l.notes === 'string' && l.notes.trim().length > 0)
      ).slice(0, 7)

      const sleepVals = logsArr.filter(l => Number(l.sleep_hours) > 0).map(l => Number(l.sleep_hours))
      const avgSleep = sleepVals.length > 0 ? (sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length).toFixed(1) : null

      if (noteworthy.length > 0 || avgSleep) {
        lines.push(`HISTORIAL DE BIENESTAR Y DOLOR (últimos 14 días${avgSleep ? ` · sueño medio ${avgSleep}h` : ''}):`)
        for (const l of noteworthy) {
          const dLabel = new Date(`${String(l.date).slice(0, 10)}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
          const bits = []
          if (l.pain_areas?.length > 0) bits.push(`dolor en ${l.pain_areas.join(', ')}`)
          if (l.soreness_level) bits.push(`molestia ${l.soreness_level}/5`)
          if (l.sleep_hours) bits.push(`${l.sleep_hours}h sueño`)
          if (l.mood) bits.push(`ánimo ${_MOOD_NUM_TO_LABEL[l.mood] || l.mood}`)
          if (l.notes?.trim()) bits.push(`"${l.notes.trim().slice(0, 100)}"`)
          lines.push(`  - ${dLabel}: ${bits.join(' · ')}`)
        }
      }
    }

    if (latestReport) {
      const parts = []
      if (latestReport.headline) parts.push(latestReport.headline)
      const recs = Array.isArray(latestReport.recommendations) ? latestReport.recommendations.filter(Boolean) : []
      if (recs.length > 0) parts.push(`Recomendaciones vigentes: ${recs.join(' | ')}`)
      const risks = Array.isArray(latestReport.risks_and_gaps) ? latestReport.risks_and_gaps.filter(Boolean) : []
      if (risks.length > 0) parts.push(`Riesgos señalados: ${risks.join(' | ')}`)
      if (parts.length > 0) {
        lines.push(`ÚLTIMO RESUMEN SEMANAL DEL COACH (semana del ${latestReport.week_start}): ${parts.join(' — ')}`)
      }
    }

    // Tendencia a varias semanas (de más antigua a más reciente), para análisis
    // a largo plazo en la conversación normal, no solo en el resumen semanal.
    if (Array.isArray(reportRows) && reportRows.length >= 2) {
      const chrono = reportRows.slice().reverse()
      const trendLine = (label, key, fmt) => {
        const vals = chrono.filter(r => r[key] !== null && r[key] !== undefined)
        if (vals.length < 2) return null
        return `${label}: ${vals.map(r => fmt(r[key])).join(' → ')} (semana del ${vals[0].week_start} a la del ${vals[vals.length - 1].week_start})`
      }
      const trendParts = [
        trendLine('Ánimo', 'avg_mood', v => Number(v).toFixed(1)),
        trendLine('Sueño', 'avg_sleep_hours', v => `${Number(v).toFixed(1)}h`),
        trendLine('Calorías/día', 'avg_calories', v => Math.round(v)),
        trendLine('Proteína/día', 'avg_protein_g', v => `${Math.round(v)}g`),
      ].filter(Boolean)
      if (trendParts.length > 0) {
        lines.push(`TENDENCIA DE VARIAS SEMANAS (análisis a largo plazo):\n${trendParts.map(p => `  - ${p}`).join('\n')}`)
      }
    }
  } catch (err) {
    console.warn('[buildUserContext] No se pudo cargar contexto reciente:', err.message)
  }

  return lines.join('\n')
}

const _DAY_ALIASES = {
  lunes: 'monday', lun: 'monday', monday: 'monday', mon: 'monday',
  martes: 'tuesday', mar: 'tuesday', tuesday: 'tuesday', tue: 'tuesday',
  miercoles: 'wednesday', mie: 'wednesday', wednesday: 'wednesday', wed: 'wednesday',
  jueves: 'thursday', jue: 'thursday', thursday: 'thursday', thu: 'thursday',
  viernes: 'friday', vie: 'friday', friday: 'friday', fri: 'friday',
  sabado: 'saturday', sab: 'saturday', saturday: 'saturday', sat: 'saturday',
  domingo: 'sunday', dom: 'sunday', sunday: 'sunday', sun: 'sunday',
}

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function normalizeDayKey(dayStr) {
  const norm = normalizeText(dayStr).replace(/[^a-z]/g, '')
  return _DAY_ALIASES[norm] || null
}

function createEmptyScheduleData(generalDescription = '') {
  return {
    description: generalDescription || '',
    schedule: { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] },
    day_descriptions: { monday: '', tuesday: '', wednesday: '', thursday: '', friday: '', saturday: '', sunday: '' },
  }
}

function extractActionList(rawActions) {
  const cleaned = String(rawActions || '').replace(/```json/gi, '').replace(/```/g, '').trim()
  try {
    const parsed = JSON.parse(cleaned)
    return Array.isArray(parsed) ? parsed : [parsed]
  } catch {
    const firstBracket = cleaned.indexOf('[')
    const lastBracket = cleaned.lastIndexOf(']')
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const parsed = JSON.parse(cleaned.slice(firstBracket, lastBracket + 1))
      return Array.isArray(parsed) ? parsed : [parsed]
    }
    const firstBrace = cleaned.indexOf('{')
    const lastBrace = cleaned.lastIndexOf('}')
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1))
      return Array.isArray(parsed) ? parsed : [parsed]
    }
    throw new Error('No se encontró JSON válido en ---ACTIONS---')
  }
}

async function resolveOrCreateExercise(exName, muscleGroupHint, availableExercises, userId, sbClient) {
  const cleanName = String(exName || '').trim()
  if (!cleanName) return null

  const targetNorm = normalizeText(cleanName)
  let matched = availableExercises.find(e => normalizeText(e.name) === targetNorm)

  if (!matched && targetNorm.length >= 3) {
    matched = availableExercises.find(e => {
      const candidateNorm = normalizeText(e.name)
      return candidateNorm.includes(targetNorm) || targetNorm.includes(candidateNorm)
    })
  }

  if (!matched) {
    try {
      const { data: createdEx, error: createExErr } = await sbClient.from('exercises').insert({
        name: cleanName,
        muscle_group: muscleGroupHint || 'Otro',
        created_by: userId,
        is_system: false,
      }).select().single()

      if (createExErr) {
        console.warn('[Coach Auto-create Exercise Error]', createExErr.message)
      } else if (createdEx) {
        matched = createdEx
        availableExercises.push(createdEx)
      }
    } catch (err) {
      console.warn('[Coach Auto-create Exercise Exception]', err.message)
    }
  }

  return matched || null
}

async function resolveOrCreateFood(foodName, estimates, sbClient) {
  const cleanName = String(foodName || '').trim()
  if (!cleanName) return null

  const targetNorm = normalizeText(cleanName)
  const { data: candidates } = await sbClient
    .from('foods')
    .select('id, name, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g')
    .ilike('name', `%${cleanName.slice(0, 30)}%`)
    .limit(5)

  let matched = (candidates || []).find(f => normalizeText(f.name) === targetNorm)
  if (!matched && targetNorm.length >= 3) {
    matched = (candidates || []).find(f => {
      const candidateNorm = normalizeText(f.name)
      return candidateNorm.includes(targetNorm) || targetNorm.includes(candidateNorm)
    })
  }

  if (!matched) {
    try {
      const qty = Math.max(1, Number(estimates?.quantityGrams) || 100)
      const ratio = 100 / qty
      const { data: createdFood, error } = await sbClient.from('foods').insert({
        name: cleanName,
        calories_per_100g: Math.round((Number(estimates?.calories) || 0) * ratio),
        protein_per_100g: Math.round((Number(estimates?.protein) || 0) * ratio * 10) / 10,
        carbs_per_100g: Math.round((Number(estimates?.carbs) || 0) * ratio * 10) / 10,
        fat_per_100g: Math.round((Number(estimates?.fat) || 0) * ratio * 10) / 10,
        serving_unit: 'g',
        category: 'Otros',
      }).select().single()

      if (error) {
        console.warn('[Coach Auto-create Food Error]', error.message)
      } else if (createdFood) {
        matched = createdFood
      }
    } catch (err) {
      console.warn('[Coach Auto-create Food Exception]', err.message)
    }
  }

  return matched || null
}

function buildExerciseEntry(item, matched) {
  const isObj = item && typeof item === 'object'
  const parsePositiveInt = (val, fallback) => {
    const n = parseInt(val, 10)
    return Number.isFinite(n) && n > 0 ? n : fallback
  }
  const parseNonNegativeInt = (val, fallback) => {
    const n = parseInt(val, 10)
    return Number.isFinite(n) && n >= 0 ? n : fallback
  }

  let executionMode = isObj && item.execution_mode ? String(item.execution_mode).trim() : ''
  if (!executionMode) {
    if (isObj && (item.work_seconds || item.duration_seconds)) {
      executionMode = 'time'
    } else if (isObj && (item.sets || item.reps)) {
      executionMode = 'sets_reps'
    } else if (matched.muscle_group === 'Cardio' || (isObj && item.duration_minutes)) {
      executionMode = 'distance_time'
    } else {
      executionMode = 'sets_reps'
    }
  }

  const rawWorkSeconds = isObj ? (item.work_seconds ?? item.duration_seconds ?? (executionMode === 'time' ? item.reps : null)) : null

  return {
    exercise_id: String(matched.id),
    sets: parsePositiveInt(isObj ? item.sets : null, 3),
    reps: parsePositiveInt(isObj ? item.reps : null, 10),
    rest_seconds: parseNonNegativeInt(isObj ? item.rest_seconds : null, 60),
    work_seconds: parsePositiveInt(rawWorkSeconds, 40),
    duration_minutes: parsePositiveInt(isObj ? item.duration_minutes : null, 30),
    distance_meters: parseNonNegativeInt(isObj ? item.distance_meters : null, 1000),
    execution_mode: executionMode,
    notes: (isObj && item.notes) ? String(item.notes) : '',
  }
}

async function resolveTargetRoutine(act, userId, sbClient) {
  const userRoutines = await getRoutinesByUser(userId, sbClient)
  if (!userRoutines || userRoutines.length === 0) return null

  if (act.routine_id) {
    const byId = userRoutines.find(r => String(r.id) === String(act.routine_id))
    if (byId) return byId
  }
  if (act.routine_name) {
    const queryName = normalizeText(act.routine_name)
    const exact = userRoutines.find(r => normalizeText(r.name) === queryName)
    if (exact) return exact
    const fuzzy = userRoutines.find(r => normalizeText(r.name).includes(queryName) || queryName.includes(normalizeText(r.name)))
    if (fuzzy) return fuzzy
  }

  // Por defecto, usar la rutina activa del usuario
  try {
    const { data: uData } = await sbClient.from('users').select('active_routine_id').eq('id', userId).maybeSingle()
    if (uData?.active_routine_id) {
      const active = userRoutines.find(r => String(r.id) === String(uData.active_routine_id))
      if (active) return active
    }
  } catch {}

  return userRoutines[0]
}

function findRoutineExerciseIndex(dayList, targetName, availableExercises) {
  if (!Array.isArray(dayList) || dayList.length === 0) return -1
  const targetNorm = normalizeText(targetName)
  if (!targetNorm) return -1

  const exById = new Map()
  for (const e of (availableExercises || [])) {
    if (e?.id != null) exById.set(String(e.id), e)
  }

  // 1. Coincidencia exacta
  let idx = dayList.findIndex(entry => {
    const name = exById.get(String(entry.exercise_id))?.name || entry.name || ''
    return normalizeText(name) === targetNorm
  })
  if (idx !== -1) return idx

  // 2. Coincidencia parcial
  if (targetNorm.length >= 3) {
    idx = dayList.findIndex(entry => {
      const nameNorm = normalizeText(exById.get(String(entry.exercise_id))?.name || entry.name || '')
      return nameNorm && (nameNorm.includes(targetNorm) || targetNorm.includes(nameNorm))
    })
  }
  return idx
}

async function persistRoutineSchedule(targetRoutine, scheduleData, userId, sbClient) {
  const activeDays = _DAY_KEYS_ORDER
    .filter(k => scheduleData.schedule[k] && scheduleData.schedule[k].length > 0)
    .map(k => _EN_TO_DAY_ES[k])
  const updatedDaysStr = activeDays.join(', ') || targetRoutine.day_of_week || 'Lunes'

  const allExerciseIds = Array.from(new Set(
    _DAY_KEYS_ORDER.flatMap(k => (scheduleData.schedule[k] || []).map(e => parseInt(e.exercise_id, 10)).filter(Boolean))
  ))

  await updateRoutine(targetRoutine.id, {
    description: JSON.stringify(scheduleData),
    day_of_week: updatedDaysStr,
    exercise_ids: allExerciseIds,
  }, userId, sbClient)

  return { updatedDaysStr, allExerciseIds }
}

function normalizeWorkoutExerciseSets(item) {
  const toSetObj = (s) => ({
    reps: Math.max(0, parseInt(s?.reps ?? item?.reps ?? 10, 10) || 0),
    weight: Math.max(0, parseFloat(s?.weight ?? s?.weight_kg ?? item?.weight ?? item?.weight_kg ?? 0) || 0),
    rpe: s?.rpe != null ? (parseFloat(s.rpe) || null) : (item?.rpe != null ? (parseFloat(item.rpe) || null) : null),
    ...(s?.duration_seconds !== undefined ? { duration_seconds: parseInt(s.duration_seconds, 10) || 0 } : {}),
    ...(s?.distance_meters !== undefined ? { distance_meters: parseInt(s.distance_meters, 10) || 0 } : {}),
  })

  if (Array.isArray(item?.sets) && item.sets.length > 0) {
    return item.sets.map(toSetObj)
  }

  const count = Math.min(20, Math.max(1, parseInt(item?.sets, 10) || 3))
  const single = toSetObj({
    reps: item?.reps ?? 10,
    weight: item?.weight ?? item?.weight_kg ?? 0,
    rpe: item?.rpe ?? null,
    duration_seconds: item?.duration_seconds ?? item?.work_seconds,
    distance_meters: item?.distance_meters,
  })
  return Array.from({ length: count }, () => ({ ...single }))
}

function serializeExistingWorkoutExercises(workout) {
  return (workout?.exercises || []).map((we, idx) => ({
    exercise_id: parseInt(we.exercise_id || we.exercise?.id, 10),
    order: we.order || (idx + 1),
    sets: (we.sets || []).map(s => ({
      reps: parseInt(s.reps, 10) || 0,
      weight: parseFloat(s.weight) || 0,
      rpe: s.rpe != null ? (parseFloat(s.rpe) || null) : null,
      ...(s.duration_seconds !== undefined && s.duration_seconds !== null ? { duration_seconds: s.duration_seconds } : {}),
      ...(s.distance_meters !== undefined && s.distance_meters !== null ? { distance_meters: s.distance_meters } : {}),
      ...(s.calories !== undefined && s.calories !== null ? { calories: s.calories } : {}),
    })),
  })).filter(e => Number.isFinite(e.exercise_id) && e.exercise_id > 0)
}

function findWorkoutExerciseIndex(workout, targetName) {
  const list = workout?.exercises || []
  const targetNorm = normalizeText(targetName)
  if (!targetNorm || list.length === 0) return -1

  let idx = list.findIndex(we => normalizeText(we.exercise?.name || '') === targetNorm)
  if (idx !== -1) return idx

  if (targetNorm.length >= 3) {
    idx = list.findIndex(we => {
      const n = normalizeText(we.exercise?.name || '')
      return n && (n.includes(targetNorm) || targetNorm.includes(n))
    })
  }
  return idx
}

async function parseAndExecuteActions(text, userId, availableExercises, userMessage = '', sbClient = getAdminClient(), chatHistory = []) {
  if (!text.includes('---ACTIONS---')) {
    return { cleanText: text.trim(), actions: [] }
  }

  const parts = text.split('---ACTIONS---')
  let cleanText = parts[0].trim()
  const rawActions = parts[1].trim()

  const msgNorm = normalizeText(userMessage)
  const confirmPatterns = [
    /\bguard\w*/i, /\bsi\b/i, /\bdale\b/i, /\bok\b/i, /\blisto\b/i,
    /\bperfecto\b/i, /\badelante\b/i, /\bconfir\w*/i, /\bregistr\w*/i,
    /\bagreg\w*/i, /\bsalv\w*/i, /\bponl[ao]\b/i, /\bmetel[ao]\b/i, /\banad\w*/i,
    /\bhazlo\b/i, /\bclaro\b/i, /\bvale\b/i, /\bpor\s*favor\b/i, /\bporfa\b/i,
    /\bde\s+acuerdo\b/i, /\bme\s+parece\b/i, /\bexcelente\b/i, /\bgenial\b/i,
    /\bcambi\w*/i, /\bmodif\w*/i, /\bedit\w*/i, /\bquit\w*/i, /\belimin\w*/i,
    /\bintercambi\w*/i, /\breemplaz\w*/i, /\bsustitu\w*/i, /\bmuev\w*/i,
    /\banot\w*/i, /\bapunt\w*/i, /\bactualiz\w*/i, /\baplic\w*/i, /\bhice\b/i,
  ]
  const isSaveCommand = confirmPatterns.some(re => re.test(msgNorm))
  const initialTriggers = ['hazme', 'crea', 'disena', 'dame', 'recomienda', 'propon', 'quiero', 'necesito', 'planifica']
  const isInitialProposal = initialTriggers.some(trig => msgNorm.includes(trig)) &&
    !/\by\s+(guard|registr|agreg|anad)/i.test(msgNorm) &&
    !/\bguardal[ao]\b/i.test(msgNorm) &&
    !/\bregistral[ao]\b/i.test(msgNorm)

  if (isInitialProposal && !isSaveCommand) {
    return { cleanText, actions: [] }
  }

  const actionsResult = []
  try {
    const actionList = extractActionList(rawActions)

    for (const act of actionList) {
      // 1. Crear Rutina Nueva
      if (act.type === 'create_routine' && act.name) {
        try {
          const scheduleData = createEmptyScheduleData(act.description || '')

          if (act.day_descriptions && typeof act.day_descriptions === 'object') {
            for (const [rawDay, desc] of Object.entries(act.day_descriptions)) {
              const dayKey = normalizeDayKey(rawDay)
              if (dayKey && typeof desc === 'string') {
                scheduleData.day_descriptions[dayKey] = desc.trim()
              }
            }
          }

          const rawSchedule = act.schedule || act.days || {}
          if (rawSchedule && typeof rawSchedule === 'object') {
            for (const [rawDay, dayVal] of Object.entries(rawSchedule)) {
              const dayKey = normalizeDayKey(rawDay)
              if (!dayKey) continue

              let exItems = []
              if (Array.isArray(dayVal)) {
                exItems = dayVal
              } else if (dayVal && typeof dayVal === 'object') {
                if (typeof dayVal.description === 'string' && !scheduleData.day_descriptions[dayKey]) {
                  scheduleData.day_descriptions[dayKey] = dayVal.description.trim()
                }
                if (Array.isArray(dayVal.exercises)) {
                  exItems = dayVal.exercises
                }
              }

              for (const item of exItems) {
                const exName = typeof item === 'string' ? item.trim() : (item?.name || item?.exercise_name || '').trim()
                if (!exName) continue
                const muscleHint = (item && typeof item === 'object' && item.muscle_group) ? item.muscle_group : null
                const matched = await resolveOrCreateExercise(exName, muscleHint, availableExercises, userId, sbClient)
                if (matched) {
                  scheduleData.schedule[dayKey].push(buildExerciseEntry(item, matched))
                }
              }
            }
          }

          const activeDays = _DAY_KEYS_ORDER
            .filter(k => scheduleData.schedule[k] && scheduleData.schedule[k].length > 0)
            .map(k => _EN_TO_DAY_ES[k])
          const dayOfWeekStr = activeDays.join(', ') || 'Lunes'

          const allExerciseIds = Array.from(new Set(
            _DAY_KEYS_ORDER.flatMap(k => (scheduleData.schedule[k] || []).map(e => parseInt(e.exercise_id, 10)).filter(Boolean))
          ))
          const totalExercisesCount = _DAY_KEYS_ORDER.reduce((sum, k) => sum + (scheduleData.schedule[k]?.length || 0), 0)

          const newRoutine = await createRoutine({
            name: act.name,
            day_of_week: dayOfWeekStr,
            description: JSON.stringify(scheduleData),
            exercise_ids: allExerciseIds,
          }, userId, sbClient)

          actionsResult.push({
            type: 'routine_created',
            id: newRoutine.id,
            name: newRoutine.name,
            day_of_week: dayOfWeekStr,
            exercise_count: totalExercisesCount,
          })
        } catch (err) {
          console.warn('[Coach Actions create_routine Error]', err.message)
        }
      }

      // 2. Agregar, Reemplazar o Limpiar un Día en una Rutina Existente
      if (act.type === 'add_to_routine' || act.type === 'update_routine_day') {
        try {
          const targetRoutine = await resolveTargetRoutine(act, userId, sbClient)

          if (targetRoutine) {
            const dayEs = (act.day || 'Lunes').trim()
            const dayKey = normalizeDayKey(dayEs) || 'monday'
            const scheduleData = _parseRoutineSchedule(targetRoutine)

            if (typeof act.day_description === 'string') {
              scheduleData.day_descriptions[dayKey] = act.day_description.trim()
            }

            if (act.mode === 'clear') {
              scheduleData.schedule[dayKey] = []
              await persistRoutineSchedule(targetRoutine, scheduleData, userId, sbClient)
              actionsResult.push({
                type: 'routine_updated',
                id: targetRoutine.id,
                name: targetRoutine.name,
                day: _EN_TO_DAY_ES[dayKey] || dayEs,
                summary: `${_EN_TO_DAY_ES[dayKey] || dayEs} → Descanso`,
                exercise_count: 0,
              })
            } else {
              const newEntries = []
              const exList = Array.isArray(act.exercises) ? act.exercises : []
              for (const item of exList) {
                const exName = typeof item === 'string' ? item.trim() : (item?.name || item?.exercise_name || '').trim()
                if (!exName) continue
                const muscleHint = (item && typeof item === 'object' && item.muscle_group) ? item.muscle_group : null
                const matched = await resolveOrCreateExercise(exName, muscleHint, availableExercises, userId, sbClient)
                if (matched) {
                  newEntries.push(buildExerciseEntry(item, matched))
                }
              }

              if (newEntries.length > 0) {
                if (act.mode === 'replace') {
                  scheduleData.schedule[dayKey] = newEntries
                } else {
                  scheduleData.schedule[dayKey] = [...(scheduleData.schedule[dayKey] || []), ...newEntries]
                }

                await persistRoutineSchedule(targetRoutine, scheduleData, userId, sbClient)

                const dayLabel = _EN_TO_DAY_ES[dayKey] || dayEs
                actionsResult.push({
                  type: 'routine_updated',
                  id: targetRoutine.id,
                  name: targetRoutine.name,
                  day: dayLabel,
                  summary: act.mode === 'replace'
                    ? `${dayLabel} reemplazado (${newEntries.length} ejs)`
                    : `${dayLabel}: +${newEntries.length} ejercicio${newEntries.length !== 1 ? 's' : ''}`,
                  exercise_count: scheduleData.schedule[dayKey].length,
                })
              }
            }
          }
        } catch (err) {
          console.warn('[Coach Actions add_to_routine Error]', err.message)
        }
      }

      // 2B. Modificar, Reemplazar, Quitar o Añadir UN Ejercicio de un Día en Rutina Existente
      if (act.type === 'modify_routine_exercise') {
        try {
          const targetRoutine = await resolveTargetRoutine(act, userId, sbClient)
          const dayKey = normalizeDayKey(act.day || '')
          if (targetRoutine && dayKey) {
            const scheduleData = _parseRoutineSchedule(targetRoutine)
            const dayList = [...(scheduleData.schedule[dayKey] || [])]
            const op = String(act.operation || 'replace').toLowerCase()
            const dayLabel = _EN_TO_DAY_ES[dayKey] || act.day
            let changed = false
            let summary = ''

            if (typeof act.day_description === 'string') {
              scheduleData.day_descriptions[dayKey] = act.day_description.trim()
            }

            if (op === 'remove' || op === 'delete') {
              const idx = findRoutineExerciseIndex(dayList, act.target_exercise || act.exercise_name || '', availableExercises)
              if (idx !== -1) {
                dayList.splice(idx, 1)
                changed = true
                summary = `${dayLabel}: quitado ${act.target_exercise || 'ejercicio'}`
              }
            } else if (op === 'update') {
              const idx = findRoutineExerciseIndex(dayList, act.target_exercise || act.exercise?.name || '', availableExercises)
              if (idx !== -1) {
                const cur = dayList[idx]
                const patch = act.exercise && typeof act.exercise === 'object' ? act.exercise : act
                dayList[idx] = {
                  ...cur,
                  ...(patch.sets != null ? { sets: parseInt(patch.sets, 10) || cur.sets } : {}),
                  ...(patch.reps != null ? { reps: parseInt(patch.reps, 10) || cur.reps } : {}),
                  ...(patch.rest_seconds != null ? { rest_seconds: parseInt(patch.rest_seconds, 10) || cur.rest_seconds } : {}),
                  ...(patch.work_seconds != null ? { work_seconds: parseInt(patch.work_seconds, 10) || cur.work_seconds } : {}),
                  ...(patch.duration_minutes != null ? { duration_minutes: parseInt(patch.duration_minutes, 10) || cur.duration_minutes } : {}),
                  ...(patch.notes !== undefined ? { notes: String(patch.notes) } : {}),
                }
                changed = true
                summary = `${dayLabel}: ajustado ${act.target_exercise || act.exercise?.name || 'ejercicio'}`
              }
            } else if (op === 'replace') {
              const exObj = act.exercise && typeof act.exercise === 'object' ? act.exercise : { name: act.new_exercise || act.exercise }
              const exName = String(exObj?.name || '').trim()
              if (exName) {
                const matched = await resolveOrCreateExercise(exName, exObj.muscle_group || null, availableExercises, userId, sbClient)
                if (matched) {
                  const newEntry = buildExerciseEntry(exObj, matched)
                  const idx = findRoutineExerciseIndex(dayList, act.target_exercise || '', availableExercises)
                  if (idx !== -1) {
                    dayList[idx] = newEntry
                  } else {
                    dayList.push(newEntry)
                  }
                  changed = true
                  summary = act.target_exercise
                    ? `${dayLabel}: ${act.target_exercise} → ${matched.name}`
                    : `${dayLabel}: +${matched.name}`
                }
              }
            } else if (op === 'add') {
              const items = Array.isArray(act.exercises) ? act.exercises : (act.exercise ? [act.exercise] : [])
              const addedNames = []
              for (const item of items) {
                const exName = typeof item === 'string' ? item.trim() : (item?.name || '').trim()
                if (!exName) continue
                const matched = await resolveOrCreateExercise(exName, item?.muscle_group || null, availableExercises, userId, sbClient)
                if (matched) {
                  dayList.push(buildExerciseEntry(item, matched))
                  addedNames.push(matched.name)
                }
              }
              if (addedNames.length > 0) {
                changed = true
                summary = `${dayLabel}: +${addedNames.join(', ')}`
              }
            }

            if (changed) {
              scheduleData.schedule[dayKey] = dayList
              await persistRoutineSchedule(targetRoutine, scheduleData, userId, sbClient)
              actionsResult.push({
                type: 'routine_updated',
                id: targetRoutine.id,
                name: targetRoutine.name,
                day: dayLabel,
                summary,
                exercise_count: dayList.length,
              })
            }
          }
        } catch (err) {
          console.warn('[Coach Actions modify_routine_exercise Error]', err.message)
        }
      }

      // 2C. Intercambiar Dos Días de una Rutina Existente
      if (act.type === 'swap_routine_days' && act.day_a && act.day_b) {
        try {
          const targetRoutine = await resolveTargetRoutine(act, userId, sbClient)
          const keyA = normalizeDayKey(act.day_a)
          const keyB = normalizeDayKey(act.day_b)
          if (targetRoutine && keyA && keyB && keyA !== keyB) {
            const scheduleData = _parseRoutineSchedule(targetRoutine)
            const tmpEx = scheduleData.schedule[keyA] || []
            scheduleData.schedule[keyA] = scheduleData.schedule[keyB] || []
            scheduleData.schedule[keyB] = tmpEx

            const tmpDesc = scheduleData.day_descriptions[keyA] || ''
            scheduleData.day_descriptions[keyA] = scheduleData.day_descriptions[keyB] || ''
            scheduleData.day_descriptions[keyB] = tmpDesc

            await persistRoutineSchedule(targetRoutine, scheduleData, userId, sbClient)
            const labelA = _EN_TO_DAY_ES[keyA] || act.day_a
            const labelB = _EN_TO_DAY_ES[keyB] || act.day_b
            actionsResult.push({
              type: 'routine_updated',
              id: targetRoutine.id,
              name: targetRoutine.name,
              day: `${labelA} ↔ ${labelB}`,
              summary: `Intercambio ${labelA} ↔ ${labelB}`,
              exercise_count: (scheduleData.schedule[keyA]?.length || 0) + (scheduleData.schedule[keyB]?.length || 0),
            })
          }
        } catch (err) {
          console.warn('[Coach Actions swap_routine_days Error]', err.message)
        }
      }

      // 3. Crear Plan Nutricional
      if (act.type === 'create_nutrition_plan' && act.name) {
        const newPlan = await createNutritionPlan(userId, act, sbClient)
        actionsResult.push({
          type: 'nutrition_plan_created',
          id: newPlan.id,
          name: newPlan.name,
        })
      }

      // 4. Registrar Entrenamiento o Actividad Extra
      if (act.type === 'log_extra_workout') {
        try {
          let userWeight = null
          const { data: uData } = await sbClient.from('users').select('weight_kg').eq('id', userId).maybeSingle()
          if (uData?.weight_kg) {
            userWeight = uData.weight_kg
          } else {
            const { data: bw } = await sbClient.from('body_weights').select('weight_kg').eq('user_id', userId).order('date', { ascending: false }).limit(1)
            if (bw && bw.length > 0) userWeight = bw[0].weight_kg
          }

          // Resolver enlace de video desde el mensaje actual o historial
          const ytRegex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)[a-zA-Z0-9_-]+/i
          let resolvedVideoUrl = act.video_url || null
          if (!resolvedVideoUrl) {
            const m = (userMessage || '').match(ytRegex)
            if (m) {
              resolvedVideoUrl = m[0]
            } else if (Array.isArray(chatHistory)) {
              for (let i = chatHistory.length - 1; i >= 0; i--) {
                const hm = (chatHistory[i]?.content || '').match(ytRegex)
                if (hm) {
                  resolvedVideoUrl = hm[0]
                  break
                }
              }
            }
          }

          // Verificación de seguridad: ¿El usuario realmente mencionó la duración?
          const combinedUserText = [
            userMessage,
            ...(Array.isArray(chatHistory) ? chatHistory.filter(h => h.role === 'user').map(h => h.content) : [])
          ].join(' ')

          const hasExplicitDuration = /\b\d+\s*(?:min|m\b|hora|h\b|segundo|s\b|minuto)/i.test(combinedUserText) ||
            /\b(?:un|una|media)\s+hora\b/i.test(combinedUserText) ||
            /\b\d{1,3}\s*km\b/i.test(combinedUserText) ||
            /\b(?:hice|dur[oó]|duraci[oó]n|fueron)\s+\d+\b/i.test(combinedUserText)

          // Si el usuario envió un enlace o actividad pero jamás mencionó la duración, abortar guardado automático
          if (!hasExplicitDuration && (resolvedVideoUrl || act.activity_type === 'video')) {
            console.warn('[Coach Safeguard] Se omitió guardado de log_extra_workout porque el usuario no ha especificado minutos de duración.')
            continue
          }

          const activityType = resolvedVideoUrl ? 'video' : (act.activity_type || 'other')
          const durationMins = parseFloat(act.duration_minutes) || 20
          const distanceKm = act.distance_km ? parseFloat(act.distance_km) : null
          const intensity = act.intensity || 'moderate'

          const calcResult = calculateCaloriesBurned({
            activityType,
            durationMinutes: durationMins,
            distanceKm: distanceKm || 0,
            intensity,
            weightKg: userWeight,
          })

          const finalCalories = (act.calories_burned && typeof act.calories_burned === 'number' && act.calories_burned > 0)
            ? Math.round(act.calories_burned)
            : calcResult.calories

          const actMeta = getActivityMeta(activityType)
          const resolvedTitle = act.title?.trim() || (
            distanceKm && distanceKm > 0
              ? `${actMeta.defaultTitle} ${distanceKm} km`
              : `${actMeta.defaultTitle} ${Math.round(durationMins)} min`
          )

          const payload = {
            routine_id: null,
            is_extra: true,
            title: resolvedTitle,
            activity_type: activityType,
            duration_minutes: Math.round(durationMins),
            distance_km: distanceKm,
            intensity,
            video_url: resolvedVideoUrl,
            calories_burned: finalCalories,
            calories_is_manual: false,
            notes: act.notes || '',
            date: act.date || new Date().toISOString(),
            exercises: [],
          }

          const savedWorkout = await createWorkout(payload, userId, sbClient)

          actionsResult.push({
            type: 'extra_workout_logged',
            id: savedWorkout.id,
            title: resolvedTitle,
            activity_type: activityType,
            duration_minutes: Math.round(durationMins),
            distance_km: distanceKm,
            calories_burned: finalCalories,
            date: savedWorkout.date,
          })
        } catch (err) {
          console.warn('[Coach Actions log_extra_workout Error]', err.message)
        }
      }

      // 5. Registrar Comida con Alimentos Estimados/Calculados
      if (act.type === 'log_meal' && Array.isArray(act.foods) && act.foods.length > 0) {
        try {
          const resolvedFoods = []
          for (const item of act.foods) {
            const foodName = typeof item === 'object' ? (item.name || '').trim() : ''
            if (!foodName) continue

            const qty = Math.max(1, Math.round(Number(item.quantity_grams) || 100))
            const calories = Math.max(0, Math.round(Number(item.calories) || 0))
            const protein = Math.max(0, Math.round((Number(item.protein_g) || 0) * 10) / 10)
            const carbs = Math.max(0, Math.round((Number(item.carbs_g) || 0) * 10) / 10)
            const fat = Math.max(0, Math.round((Number(item.fat_g) || 0) * 10) / 10)

            const foodRecord = await resolveOrCreateFood(
              foodName,
              { calories, protein, carbs, fat, quantityGrams: qty },
              sbClient
            )
            if (!foodRecord) continue

            resolvedFoods.push({
              food_id: foodRecord.id,
              quantity_grams: qty,
              calories,
              protein,
              carbs,
              fat,
            })
          }

          if (resolvedFoods.length > 0) {
            const mealType = ['desayuno', 'almuerzo', 'cena', 'snack'].includes(act.meal_type)
              ? act.meal_type
              : 'almuerzo'
            const targetDate = act.date || new Date().toISOString().split('T')[0]

            // If a meal already exists for this date & meal_type (e.g. from diet plan quick-log),
            // merge the new foods into it so all items stay visible/editable in one meal without ghost duplicates.
            const { data: existingMeal } = await sbClient
              .from('meals')
              .select('id, notes, meal_foods(food_id, quantity_grams, calories, protein, carbs, fat)')
              .eq('user_id', userId)
              .eq('date', targetDate)
              .eq('meal_type', mealType)
              .order('id', { ascending: true })
              .limit(1)
              .maybeSingle()

            let savedMeal
            if (existingMeal?.id) {
              const prevFoods = (existingMeal.meal_foods || []).map(mf => ({
                food_id: mf.food_id,
                quantity_grams: mf.quantity_grams,
                calories: mf.calories,
                protein: mf.protein,
                carbs: mf.carbs,
                fat: mf.fat,
              }))
              savedMeal = await updateMeal(existingMeal.id, userId, {
                meal_type: mealType,
                date: targetDate,
                notes: act.notes || existingMeal.notes || '',
                foods: [...prevFoods, ...resolvedFoods],
              }, sbClient)
            } else {
              savedMeal = await createMeal(userId, {
                meal_type: mealType,
                date: targetDate,
                notes: act.notes || '',
                foods: resolvedFoods,
              }, sbClient)
            }

            if (savedMeal) {
              actionsResult.push({
                type: 'meal_logged',
                id: savedMeal.id,
                meal_type: mealType,
                food_names: act.foods.map(f => (typeof f === 'object' ? f.name : f)).filter(Boolean),
                total_calories: savedMeal.total_calories,
                total_protein: savedMeal.total_protein,
                date: savedMeal.date,
              })
            }
          }
        } catch (err) {
          console.warn('[Coach Actions log_meal Error]', err.message)
        }
      }

      // 6. Registrar Bienestar Diario (sueño, ánimo, dolor/molestias por zona)
      if (act.type === 'log_wellness') {
        try {
          const payload = { date: act.date || new Date().toISOString().split('T')[0] }
          if (act.sleep_hours !== undefined && act.sleep_hours !== null) {
            payload.sleep_hours = Number(act.sleep_hours)
          }
          if (act.mood !== undefined && act.mood !== null) {
            payload.mood = act.mood
          }
          if (act.soreness_level !== undefined && act.soreness_level !== null) {
            const level = Math.round(Number(act.soreness_level))
            payload.soreness_level = Number.isFinite(level) ? Math.min(5, Math.max(1, level)) : 3
          }
          if (Array.isArray(act.pain_areas) && act.pain_areas.length > 0) {
            payload.pain_areas = act.pain_areas.map(a => String(a).trim().toLowerCase()).filter(Boolean)
          }
          if (act.notes) {
            payload.notes = String(act.notes).slice(0, 300)
          }

          const hasAnyField = ['sleep_hours', 'mood', 'soreness_level', 'pain_areas', 'notes'].some(k => payload[k] !== undefined)
          if (hasAnyField) {
            const savedLog = await upsertDailyLog(userId, payload, sbClient)
            actionsResult.push({
              type: 'wellness_logged',
              date: savedLog.date,
              sleep_hours: savedLog.sleep_hours,
              mood: savedLog.mood,
              soreness_level: savedLog.soreness_level,
              pain_areas: savedLog.pain_areas || [],
            })
          }
        } catch (err) {
          console.warn('[Coach Actions log_wellness Error]', err.message)
        }
      }

      // 7. Registrar Entrenamiento de Fuerza o Ejercicios Individuales
      if (act.type === 'log_workout_exercises' && Array.isArray(act.exercises) && act.exercises.length > 0) {
        try {
          const resolvedExercises = []
          const exerciseNames = []
          let totalSets = 0

          for (const item of act.exercises) {
            const exName = typeof item === 'string' ? item.trim() : (item?.name || item?.exercise_name || '').trim()
            if (!exName) continue
            const muscleHint = (item && typeof item === 'object' && item.muscle_group) ? item.muscle_group : null
            const matched = await resolveOrCreateExercise(exName, muscleHint, availableExercises, userId, sbClient)
            if (!matched) continue

            const sets = normalizeWorkoutExerciseSets(item)
            totalSets += sets.length
            exerciseNames.push(matched.name)
            resolvedExercises.push({
              exercise_id: parseInt(matched.id, 10),
              order: resolvedExercises.length + 1,
              sets,
            })
          }

          if (resolvedExercises.length > 0) {
            const targetDateStr = (typeof act.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(act.date))
              ? act.date.slice(0, 10)
              : new Date().toISOString().split('T')[0]
            const sessionDayKey = act.session_day ? normalizeDayKey(act.session_day) : null

            // Si pide añadir al entrenamiento de hoy (o indica workout_id), buscar entreno regular existente
            let existingWorkout = null
            if (act.append_to_today || act.workout_id) {
              const nextDay = new Date(new Date(`${targetDateStr}T12:00:00`).getTime() + 86400000).toISOString().split('T')[0]
              const dayWorkouts = await getWorkoutsByUser(userId, targetDateStr, nextDay, sbClient).catch(() => [])
              if (act.workout_id) {
                existingWorkout = dayWorkouts.find(w => String(w.id) === String(act.workout_id)) || null
              }
              if (!existingWorkout) {
                existingWorkout = dayWorkouts.find(w => !w.is_extra && String(w.date).slice(0, 10) === targetDateStr) || null
              }
            }

            if (existingWorkout) {
              const merged = [
                ...serializeExistingWorkoutExercises(existingWorkout),
                ...resolvedExercises,
              ].map((e, i) => ({ ...e, order: i + 1 }))

              const updated = await updateWorkout(existingWorkout.id, {
                exercises: merged,
                ...(act.duration_minutes ? { duration_minutes: Math.round(Number(act.duration_minutes)) } : {}),
                ...(act.notes ? { notes: existingWorkout.notes ? `${existingWorkout.notes}\n${act.notes}` : act.notes } : {}),
              }, userId, sbClient)

              actionsResult.push({
                type: 'workout_updated',
                id: updated.id,
                summary: `+${exerciseNames.join(', ')} (${totalSets} series)`,
                exercise_names: exerciseNames,
                total_sets: totalSets,
                date: updated.date,
              })
            } else {
              // Vincular con la rutina activa si existe
              let activeRoutineId = null
              try {
                const { data: uData } = await sbClient.from('users').select('active_routine_id').eq('id', userId).maybeSingle()
                if (uData?.active_routine_id) activeRoutineId = uData.active_routine_id
              } catch {}

              const isoDate = targetDateStr === new Date().toISOString().split('T')[0]
                ? new Date().toISOString()
                : `${targetDateStr}T12:00:00.000Z`

              const durationMins = act.duration_minutes
                ? Math.max(1, Math.round(Number(act.duration_minutes)))
                : Math.max(10, totalSets * 3)

              const savedWorkout = await createWorkout({
                routine_id: activeRoutineId,
                session_day: sessionDayKey || undefined,
                date: isoDate,
                duration_minutes: durationMins,
                notes: act.notes || '',
                exercises: resolvedExercises,
              }, userId, sbClient)

              actionsResult.push({
                type: 'workout_logged',
                id: savedWorkout.id,
                exercise_names: exerciseNames,
                exercise_count: resolvedExercises.length,
                total_sets: totalSets,
                duration_minutes: durationMins,
                session_day: sessionDayKey ? _EN_TO_DAY_ES[sessionDayKey] : null,
                date: savedWorkout.date,
              })
            }
          }
        } catch (err) {
          console.warn('[Coach Actions log_workout_exercises Error]', err.message)
        }
      }

      // 8. Editar un Entrenamiento Ya Registrado
      if (act.type === 'edit_workout') {
        try {
          const targetDateStr = (typeof act.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(act.date))
            ? act.date.slice(0, 10)
            : new Date().toISOString().split('T')[0]
          const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0]
          const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]
          const recent = await getWorkoutsByUser(userId, sevenDaysAgo, tomorrow, sbClient).catch(() => [])

          let targetWorkout = null
          if (act.workout_id) {
            targetWorkout = recent.find(w => String(w.id) === String(act.workout_id)) || null
          }
          if (!targetWorkout) {
            targetWorkout = recent.find(w => !w.is_extra && String(w.date).slice(0, 10) === targetDateStr) || null
          }

          if (targetWorkout) {
            const op = String(act.operation || 'update_exercise').toLowerCase()
            const currentList = serializeExistingWorkoutExercises(targetWorkout)
            let changed = false
            let summary = ''
            const updatePayload = {}

            if (act.duration_minutes != null) {
              updatePayload.duration_minutes = Math.max(1, Math.round(Number(act.duration_minutes)))
              changed = true
            }
            if (act.notes !== undefined) {
              updatePayload.notes = String(act.notes)
              changed = true
            }
            if (act.session_day) {
              const sk = normalizeDayKey(act.session_day)
              if (sk) {
                updatePayload.session_day = sk
                changed = true
              }
            }

            if (op === 'remove_exercise' || op === 'remove') {
              const idx = findWorkoutExerciseIndex(targetWorkout, act.target_exercise || '')
              if (idx !== -1) {
                currentList.splice(idx, 1)
                updatePayload.exercises = currentList.map((e, i) => ({ ...e, order: i + 1 }))
                changed = true
                summary = `Quitado ${act.target_exercise || 'ejercicio'}`
              }
            } else if (op === 'add_exercise' || op === 'add') {
              const items = Array.isArray(act.exercises) ? act.exercises : (act.exercise ? [act.exercise] : [])
              const addedNames = []
              for (const item of items) {
                const exName = typeof item === 'string' ? item.trim() : (item?.name || '').trim()
                if (!exName) continue
                const matched = await resolveOrCreateExercise(exName, item?.muscle_group || null, availableExercises, userId, sbClient)
                if (matched) {
                  currentList.push({
                    exercise_id: parseInt(matched.id, 10),
                    order: currentList.length + 1,
                    sets: normalizeWorkoutExerciseSets(item),
                  })
                  addedNames.push(matched.name)
                }
              }
              if (addedNames.length > 0) {
                updatePayload.exercises = currentList
                changed = true
                summary = `+${addedNames.join(', ')}`
              }
            } else if (op === 'replace_exercise' || op === 'replace') {
              const exObj = act.exercise && typeof act.exercise === 'object' ? act.exercise : { name: act.new_exercise || act.exercise }
              const exName = String(exObj?.name || '').trim()
              if (exName) {
                const matched = await resolveOrCreateExercise(exName, exObj.muscle_group || null, availableExercises, userId, sbClient)
                if (matched) {
                  const newEx = {
                    exercise_id: parseInt(matched.id, 10),
                    order: 1,
                    sets: normalizeWorkoutExerciseSets(exObj),
                  }
                  const idx = findWorkoutExerciseIndex(targetWorkout, act.target_exercise || '')
                  if (idx !== -1) {
                    currentList[idx] = { ...newEx, order: idx + 1 }
                  } else {
                    currentList.push({ ...newEx, order: currentList.length + 1 })
                  }
                  updatePayload.exercises = currentList.map((e, i) => ({ ...e, order: i + 1 }))
                  changed = true
                  summary = act.target_exercise
                    ? `${act.target_exercise} → ${matched.name}`
                    : `+${matched.name}`
                }
              }
            } else if (op === 'update_exercise' || op === 'update') {
              const idx = findWorkoutExerciseIndex(targetWorkout, act.target_exercise || act.exercise?.name || '')
              if (idx !== -1) {
                const patch = act.exercise && typeof act.exercise === 'object' ? act.exercise : act
                currentList[idx] = {
                  ...currentList[idx],
                  sets: normalizeWorkoutExerciseSets(patch),
                }
                updatePayload.exercises = currentList
                changed = true
                summary = `Actualizado ${act.target_exercise || act.exercise?.name || 'ejercicio'}`
              }
            }

            if (changed) {
              const updated = await updateWorkout(targetWorkout.id, updatePayload, userId, sbClient)
              actionsResult.push({
                type: 'workout_updated',
                id: updated.id,
                summary: summary || 'Entrenamiento actualizado',
                date: updated.date,
              })
            }
          }
        } catch (err) {
          console.warn('[Coach Actions edit_workout Error]', err.message)
        }
      }
    }
  } catch (err) {
    console.warn('[Coach Actions Parse Error]', err.message)
  }

  // Si se suprimió una acción por falta de duración, corregir texto para no decir falsamente que se guardó
  if (actionsResult.length === 0 && (userMessage.includes('http') || userMessage.includes('youtu'))) {
    if (/voy a agregar|he agregado|he registrado|anotado|registrado/i.test(cleanText) && !/cu[aá]ntos\s+minutos/i.test(cleanText)) {
      cleanText = '¡Excelente iniciativa! 👏 Veo el vídeo de entrenamiento 🎥.\n\nPara calcular las calorías exactas con tu peso corporal:\n• **¿Cuántos minutos duró el entrenamiento?**\n• **¿Qué intensidad sentiste?** (suave, moderada o intensa)\n\nDime esos datos y lo dejamos guardado de inmediato en tu día. 🔥'
    }
  }

  if (actionsResult.length > 0 && cleanText.length < 15) {
    const extra = actionsResult.find(a => a.type === 'extra_workout_logged')
    const workoutLogged = actionsResult.find(a => a.type === 'workout_logged')
    const workoutUpdated = actionsResult.find(a => a.type === 'workout_updated')
    const updated = actionsResult.find(a => a.type === 'routine_updated')
    const created = actionsResult.find(a => a.type === 'routine_created')
    const meal = actionsResult.find(a => a.type === 'meal_logged')
    const wellness = actionsResult.find(a => a.type === 'wellness_logged')
    if (extra) {
      cleanText = `✅ ¡Listo! Registré **${extra.title}** (${extra.duration_minutes} min · 🔥 ${extra.calories_burned} kcal) en tus entrenamientos de hoy.`
    } else if (workoutLogged) {
      cleanText = `✅ ¡Listo! Registré tu entrenamiento (${(workoutLogged.exercise_names || []).join(', ')} · ${workoutLogged.total_sets} series).`
    } else if (workoutUpdated) {
      cleanText = `✅ ¡Listo! Actualicé tu entrenamiento (${workoutUpdated.summary}).`
    } else if (meal) {
      cleanText = `✅ ¡Listo! Registré tu ${meal.meal_type} (${meal.food_names.join(', ')}) — ${meal.total_calories} kcal · ${meal.total_protein}g de proteína.`
    } else if (wellness) {
      const bits = []
      if (wellness.sleep_hours) bits.push(`${wellness.sleep_hours}h de sueño`)
      if (wellness.pain_areas?.length > 0) bits.push(`molestia en ${wellness.pain_areas.join(', ')}`)
      cleanText = `✅ ¡Listo! Registré tu check-in de bienestar${bits.length > 0 ? ` (${bits.join(' · ')})` : ''}.`
    } else if (created) {
      cleanText = `✅ ¡Listo! Guardé tu rutina **${created.name}** (${created.day_of_week} · ${created.exercise_count} ejercicios) en tu plan.`
    } else if (updated) {
      cleanText = `✅ ¡Listo! Actualicé tu rutina **${updated.name}** (${updated.summary || updated.day}).`
    } else {
      cleanText = `✅ ¡Listo! He guardado los cambios en tu plan.`
    }
  }

  return { cleanText, actions: actionsResult }
}
