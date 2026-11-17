import OpenAI from 'openai'
import { getAdminClient } from '../supabase/admin'
import { getExercises } from './exerciseService'
import { createRoutine, getRoutinesByUser, updateRoutine } from './routineService'
import { createNutritionPlan } from './nutritionPlanService'
import { createWorkout } from './workoutService'
import { calculateCaloriesBurned, getActivityMeta } from '../calories'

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
- Si detectas días perdidos recientes: sugiere cómo retomar el plan sin culpa, ajustando la semana.
- Si el volumen bajó ≥20% vs semana anterior o hay alta fatiga (RPE alto): recomienda deload o descanso activo.
- Si la progresión es buena: refuerza y propone un objetivo concreto para la próxima sesión.
- Si hoy es día de entrenamiento planificado: hazlo notar y motiva con el detalle del entrenamiento.
`

const TOOLS_PROMPT = `
CAPACIDAD 1: PLANIFICAR Y GUARDAR RUTINAS COMPLETAS NUEVAS — FLUJO DE 3 PASOS

━━ PASO 1 — RECOPILAR CONTEXTO (primer mensaje de rutina) ━━
Si el usuario NO ha indicado días, objetivo y nivel, pregunta las 3 en UN solo mensaje:
• ¿Cuántos días/semana puedes entrenar?
• ¿Objetivo? (hipertrofia / fuerza / perder grasa / resistencia)
• ¿Nivel? (principiante / intermedio / avanzado)

━━ PASO 2 — PRESENTAR EL PLAN (sin guardar todavía) ━━
Con el contexto completo, diseña y muestra la rutina en formato legible.
Termina SIEMPRE con: "¿Guardo esta rutina en tu plan? 💾"
NOTA: en este paso NO emitas ---ACTIONS---.

━━ PASO 3 — GUARDAR (solo cuando el usuario confirme) ━━
Cuando el usuario diga sí / dale / guárdala / guardar / perfecto / ok / listo:
Añade AL FINAL de tu respuesta el bloque ---ACTIONS--- con UN SOLO objeto:
[{"type":"create_routine","name":"NOMBRE","description":"descripción breve","schedule":{"Lunes":["Ejercicio1","Ejercicio2"],"Miércoles":[...]}}]

CAPACIDAD 2: AGREGAR O ACTUALIZAR EJERCICIOS/DÍAS EN RUTINAS YA EXISTENTES
Si el usuario pide agregar ejercicios, modificar o armar un día dentro de una rutina ya existente (ej: "Agrega Sentadilla Búlgara y Prensa al Miércoles de mi rutina Torso-Pierna" o "Tengo estos ejercicios para el Viernes en mi rutina"):
1. Identifica el nombre de la rutina existente del usuario y el día (Lunes, Martes, Miércoles, Jueves, Viernes, Sábado o Domingo).
2. Si el usuario pide agregarlo/guardarlo o confirma, emite AL FINAL el bloque ---ACTIONS---:
[{"type":"add_to_routine","routine_name":"NOMBRE_RUTINA_EXISTENTE","day":"DÍA","exercises":[{"name":"Sentadilla Búlgara","sets":3,"reps":12,"execution_mode":"sets_reps"}],"mode":"append"}]
- Usa mode "append" para sumar los ejercicios al día especificado, o mode "replace" para sustituir los ejercicios de ese día.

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

export async function chatWithCoach(userId, message, history = [], conversationId = null, sbClient = getAdminClient()) {
  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = geminiKey || process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!apiKey) {
    return {
      response: '⚠️ El coach IA no está configurado. Agrega GEMINI_API_KEY, OPENROUTER_API_KEY o GROQ_API_KEY en tu entorno.',
      actions: [],
      conversation_id: null,
      conversation_title: null,
    }
  }

  // Cargar o crear conversación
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

  const context = await buildUserContext(userId, sbClient)
  const exercises = await getExercises(userId, sbClient)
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

  try {
    const resp = await client.chat.completions.create({
      model: geminiKey
        ? 'gemini-3.5-flash-lite'
        : process.env.OPENROUTER_API_KEY
        ? 'meta-llama/llama-3.3-70b-instruct:free'
        : 'llama-3.3-70b-versatile',
      messages: messages,
      max_tokens: 2500,
      temperature: 0.7,
    })

    const rawText = resp.choices[0]?.message?.content || ''
    const { cleanText, actions } = await parseAndExecuteActions(rawText, userId, exercises, message, sbClient, safeHistory)

    // Guardar mensajes actualizados en la conversación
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
        console.error('[CoachChat] Error updating conversation in Supabase:', error.message)
      }
    } catch (err) {
      console.error('[CoachChat] Exception updating conversation in Supabase:', err.message)
    }

    return {
      response: cleanText,
      actions: actions,
      conversation_id: conv.id,
      conversation_title: conv.title,
    }
  } catch (err) {
    console.error('[CoachChat Error]', err.message)
    return {
      response: 'Ocurrió un error al procesar tu solicitud. Por favor intenta de nuevo en un momento.',
      actions: [],
      conversation_id: conv ? conv.id : null,
      conversation_title: conv ? conv.title : null,
    }
  }
}

async function buildUserContext(userId, sbClient = getAdminClient()) {
  const { data: user } = await sbClient.from('users').select('*').eq('id', userId).maybeSingle()
  const { data: routines } = await sbClient.from('routines').select('id, name, day_of_week, description').eq('user_id', userId)

  const lines = []
  if (user) {
    lines.push(`PERFIL: ${user.full_name || 'Usuario'} | ${user.age || '?'} años | ${user.height_cm || '?'} cm`)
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

  if (routines && routines.length > 0) {
    lines.push('RUTINAS EXISTENTES DEL USUARIO (puedes agregar ejercicios a estas rutinas con add_to_routine):')
    for (const r of routines) {
      let daysSummary = r.day_of_week || ''
      try {
        if (r.description) {
          const s = JSON.parse(r.description)
          if (s?.schedule) {
            const daysWithEx = Object.entries(s.schedule)
              .filter(([_, list]) => list && list.length > 0)
              .map(([d, list]) => `${_EN_TO_DAY_ES[d] || d}: ${list.length} ejs`)
            if (daysWithEx.length > 0) {
              daysSummary += ` (${daysWithEx.join(', ')})`
            }
          }
        }
      } catch {}
      lines.push(`  - "${r.name}" (ID: ${r.id}) → Días: ${daysSummary}`)
    }
  }

  return lines.join('\n')
}

async function parseAndExecuteActions(text, userId, availableExercises, userMessage = '', sbClient = getAdminClient(), chatHistory = []) {
  if (!text.includes('---ACTIONS---')) {
    return { cleanText: text.trim(), actions: [] }
  }

  const parts = text.split('---ACTIONS---')
  let cleanText = parts[0].trim()
  const rawActions = parts[1].trim()

  const msgLower = (userMessage || '').toLowerCase().trim()
  const confirmPatterns = [
    /\bguard\w*/i, /\bs[ií]\b/i, /\bdale\b/i, /\bok\b/i, /\blisto\b/i,
    /\bperfecto\b/i, /\badelante\b/i, /\bconfir\w*/i, /\bregistr\w*/i,
    /\bagreg\w*/i, /\bsalv\w*/i, /\bponl[ao]\b/i, /\bm[eé]tel[ao]\b/i, /\bañad\w*/i
  ]
  const isSaveCommand = confirmPatterns.some(re => re.test(msgLower))
  const initialTriggers = ['hazme', 'crea', 'diseña', 'dame', 'recomienda', 'propón', 'quiero', 'necesito', 'planifica']
  const isInitialProposal = initialTriggers.some(trig => msgLower.includes(trig)) &&
    !/\by\s+(guard|reg[ií]str|agreg)/i.test(msgLower) &&
    !/\bgu[aá]rdal[ao]\b/i.test(msgLower)

  if (isInitialProposal && !isSaveCommand) {
    return { cleanText, actions: [] }
  }

  const actionsResult = []
  try {
    const jsonStr = rawActions.replace(/```json/g, '').replace(/```/g, '').trim()
    const parsed = JSON.parse(jsonStr)
    const actionList = Array.isArray(parsed) ? parsed : [parsed]

    for (const act of actionList) {
      // 1. Crear Rutina Nueva
      if (act.type === 'create_routine' && act.name) {
        const exerciseIds = []
        if (act.schedule) {
          for (const day in act.schedule) {
            for (const item of act.schedule[day]) {
              const exName = typeof item === 'string' ? item : (item.name || item.exercise_name || '')
              const matched = availableExercises.find(e => e.name.toLowerCase() === exName.toLowerCase())
              if (matched) exerciseIds.push(matched.id)
            }
          }
        }

        const newRoutine = await createRoutine({
          name: act.name,
          day_of_week: 'Lunes, Miércoles, Viernes',
          description: act.description || '',
          exercise_ids: Array.from(new Set(exerciseIds)),
        }, userId, sbClient)

        actionsResult.push({
          type: 'routine_created',
          id: newRoutine.id,
          name: newRoutine.name,
        })
      }

      // 2. Agregar o Modificar Ejercicios en una Rutina Existente
      if ((act.type === 'add_to_routine' || act.type === 'update_routine_day') && (act.routine_name || act.routine_id)) {
        try {
          const userRoutines = await getRoutinesByUser(userId, sbClient)
          let targetRoutine = null
          if (act.routine_id) {
            targetRoutine = userRoutines.find(r => String(r.id) === String(act.routine_id))
          }
          if (!targetRoutine && act.routine_name) {
            const queryName = act.routine_name.toLowerCase().trim()
            targetRoutine = userRoutines.find(r => r.name.toLowerCase().trim() === queryName)
              || userRoutines.find(r => r.name.toLowerCase().includes(queryName) || queryName.includes(r.name.toLowerCase()))
          }
          if (!targetRoutine && userRoutines.length === 1) {
            targetRoutine = userRoutines[0]
          }

          if (targetRoutine) {
            const dayEs = (act.day || 'Lunes').trim()
            const dayKey = _DAY_TO_EN[dayEs.toLowerCase()] || 'monday'

            let scheduleData = {
              description: '',
              schedule: { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] },
              day_descriptions: {},
            }
            try {
              if (targetRoutine.description) {
                const parsedDesc = JSON.parse(targetRoutine.description)
                if (parsedDesc?.schedule) {
                  scheduleData = {
                    description: parsedDesc.description || '',
                    schedule: { ...scheduleData.schedule, ...parsedDesc.schedule },
                    day_descriptions: parsedDesc.day_descriptions || {},
                  }
                }
              }
            } catch {}

            const newEntries = []
            const exList = Array.isArray(act.exercises) ? act.exercises : []
            for (const item of exList) {
              const exName = typeof item === 'string' ? item.trim() : (item.name || item.exercise_name || '').trim()
              if (!exName) continue
              let matched = availableExercises.find(e => e.name.toLowerCase() === exName.toLowerCase())
              if (!matched) {
                matched = availableExercises.find(e => e.name.toLowerCase().includes(exName.toLowerCase()) || exName.toLowerCase().includes(e.name.toLowerCase()))
              }
              if (!matched) {
                // Auto-crear ejercicio si no existe
                try {
                  const { data: createdEx, error: createExErr } = await sbClient.from('exercises').insert({
                    name: exName,
                    muscle_group: 'General',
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

              if (matched) {
                newEntries.push({
                  exercise_id: String(matched.id),
                  sets: item.sets || 3,
                  reps: item.reps || 10,
                  rest_seconds: item.rest_seconds || 60,
                  work_seconds: item.work_seconds || 40,
                  duration_minutes: item.duration_minutes || 30,
                  distance_meters: item.distance_meters || 1000,
                  execution_mode: item.execution_mode || (matched.muscle_group === 'Cardio' ? 'distance_time' : 'sets_reps'),
                  notes: item.notes || '',
                })
              }
            }

            if (newEntries.length > 0) {
              if (act.mode === 'replace') {
                scheduleData.schedule[dayKey] = newEntries
              } else {
                scheduleData.schedule[dayKey] = [...(scheduleData.schedule[dayKey] || []), ...newEntries]
              }

              const dayKeysOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
              const activeDays = dayKeysOrder.filter(k => scheduleData.schedule[k] && scheduleData.schedule[k].length > 0).map(k => _EN_TO_DAY_ES[k])
              const updatedDaysStr = activeDays.join(', ') || targetRoutine.day_of_week || 'Lunes'

              const allExerciseIds = Array.from(new Set(
                dayKeysOrder.flatMap(k => (scheduleData.schedule[k] || []).map(e => parseInt(e.exercise_id)).filter(Boolean))
              ))

              await updateRoutine(targetRoutine.id, {
                description: JSON.stringify(scheduleData),
                day_of_week: updatedDaysStr,
                exercise_ids: allExerciseIds,
              }, userId, sbClient)

              actionsResult.push({
                type: 'routine_updated',
                id: targetRoutine.id,
                name: targetRoutine.name,
                day: _EN_TO_DAY_ES[dayKey] || dayEs,
                exercise_count: newEntries.length,
              })
            }
          }
        } catch (err) {
          console.warn('[Coach Actions add_to_routine Error]', err.message)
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
    const updated = actionsResult.find(a => a.type === 'routine_updated')
    if (extra) {
      cleanText = `✅ ¡Listo! Registré **${extra.title}** (${extra.duration_minutes} min · 🔥 ${extra.calories_burned} kcal) en tus entrenamientos de hoy.`
    } else if (updated) {
      cleanText = `✅ ¡Listo! Añadí los ejercicios al día **${updated.day}** de tu rutina **${updated.name}**.`
    } else {
      cleanText = `✅ ¡Listo! He guardado los cambios en tu plan.`
    }
  }

  return { cleanText, actions: actionsResult }
}
