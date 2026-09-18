import OpenAI from 'openai'
import { getAdminClient } from '../supabase/admin'
import { getExercises } from './exerciseService'
import { createRoutine } from './routineService'
import { createNutritionPlan } from './nutritionPlanService'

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
CAPACIDAD 1: PLANIFICAR Y GUARDAR RUTINAS — FLUJO DE 3 PASOS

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

CAPACIDAD 2: PLANIFICAR Y GUARDAR PLANES DE ALIMENTACIÓN / DIETAS — FLUJO DE 3 PASOS

━━ PASO 1 — RECOPILAR CONTEXTO NUTRICIONAL ━━
Si el usuario solicita un plan de alimentación / dieta y NO ha indicado objetivo o calorías, pregunta:
• ¿Objetivo nutricional? (ganar masa / perder grasa / mantenimiento / rendimiento)
• ¿Preferencia o restricción alimentaria? (alta en proteína, baja en carbs, flexible, etc.)

━━ PASO 2 — PRESENTAR LA DIETA (sin guardar todavía) ━━
Muestra las calorías objetivo, macros y las comidas sugeridas (Desayuno, Almuerzo, Merienda, Cena) en formato legible.
Termina SIEMPRE con: "¿Guardo este plan de alimentación en tus dietas? 🥗"

━━ PASO 3 — GUARDAR DIETA (solo cuando el usuario confirme) ━━
CAPACIDAD 3: IMPORTAR RUTINAS O PLANES PEGADOS
Si el usuario pega un texto con su rutina o dieta de otra IA y dice "guarda esta rutina" o "agrega este plan", parsea la información y emite directamente el bloque ---ACTIONS--- correspondiente.
`

// Cache local en memoria como fallback si la tabla en Supabase no existe aún
const _inMemoryConversations = new Map()

export async function getUserConversations(userId) {
  const admin = getAdminClient()
  try {
    const { data, error } = await admin
      .from('coach_conversations')
      .select('id, title, messages, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })

    if (error) {
      console.warn('[CoachService] getUserConversations Supabase error:', error.message)
      const userConvs = Array.from(_inMemoryConversations.values())
        .filter(c => c.user_id === userId)
        .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      return userConvs.map(c => ({
        id: c.id,
        title: c.title,
        created_at: c.created_at,
        updated_at: c.updated_at,
        message_count: Array.isArray(c.messages) ? c.messages.length : 0,
      }))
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
  } catch (err) {
    console.warn('[CoachService] getUserConversations Exception:', err.message)
    const userConvs = Array.from(_inMemoryConversations.values())
      .filter(c => c.user_id === userId)
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    return userConvs.map(c => ({
      id: c.id,
      title: c.title,
      created_at: c.created_at,
      updated_at: c.updated_at,
      message_count: Array.isArray(c.messages) ? c.messages.length : 0,
    }))
  }
}

export async function getConversation(userId, conversationId) {
  const admin = getAdminClient()
  try {
    const { data, error } = await admin
      .from('coach_conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', userId)
      .maybeSingle()

    if (error || !data) {
      const cached = _inMemoryConversations.get(String(conversationId))
      if (cached && cached.user_id === userId) {
        return cached
      }
      return null
    }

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
  } catch (err) {
    console.warn('[CoachService] getConversation Exception:', err.message)
    const cached = _inMemoryConversations.get(String(conversationId))
    if (cached && cached.user_id === userId) return cached
    return null
  }
}

export async function createConversation(userId, title = 'Nueva conversación') {
  const admin = getAdminClient()
  const payload = {
    user_id: userId,
    title: (title || 'Nueva conversación').slice(0, 40),
    messages: '[]',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  try {
    const { data, error } = await admin
      .from('coach_conversations')
      .insert([payload])
      .select()
      .single()

    if (error) {
      console.warn('[CoachService] createConversation fallback insert:', error.message)
      const fallbackId = Date.now()
      const fallbackConv = { id: fallbackId, ...payload, messages: [] }
      _inMemoryConversations.set(String(fallbackId), fallbackConv)
      return fallbackConv
    }

    return {
      id: data.id,
      title: data.title,
      messages: [],
      created_at: data.created_at,
      updated_at: data.updated_at,
    }
  } catch (err) {
    console.warn('[CoachService] createConversation Exception:', err.message)
    const fallbackId = Date.now()
    const fallbackConv = { id: fallbackId, ...payload, messages: [] }
    _inMemoryConversations.set(String(fallbackId), fallbackConv)
    return fallbackConv
  }
}

export async function deleteConversation(userId, conversationId) {
  const admin = getAdminClient()
  try {
    const { error } = await admin
      .from('coach_conversations')
      .delete()
      .eq('id', conversationId)
      .eq('user_id', userId)

    _inMemoryConversations.delete(String(conversationId))
    if (error) {
      console.warn('[CoachService] deleteConversation error:', error.message)
      return false
    }
    return true
  } catch (err) {
    console.warn('[CoachService] deleteConversation Exception:', err.message)
    _inMemoryConversations.delete(String(conversationId))
    return true
  }
}

export async function getProactiveInsight(userId) {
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

  const context = await buildUserContext(userId)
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

export async function chatWithCoach(userId, message, history = [], conversationId = null) {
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
    conv = await getConversation(userId, conversationId)
  }
  if (!conv) {
    const titleClean = (message || '').trim().slice(0, 35) || 'Nueva conversación'
    conv = await createConversation(userId, titleClean)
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

  const context = await buildUserContext(userId)
  const exercises = await getExercises(userId)
  const exerciseNames = (exercises || []).map(e => `${e.name} (${e.muscle_group})`).join(' | ')

  const systemContent = `${SYSTEM_PROMPT}\n\n${TOOLS_PROMPT}\n\nEJERCICIOS DISPONIBLES:\n${exerciseNames}\n\n${context}`

  const messages = [{ role: 'system', content: systemContent }]
  for (const h of chatHistory) {
    messages.push({ role: h.role, content: h.content })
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
    const { cleanText, actions } = await parseAndExecuteActions(rawText, userId, exercises, message)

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

    const admin = getAdminClient()
    try {
      const { error } = await admin
        .from('coach_conversations')
        .update({
          messages: JSON.stringify(updatedMessages),
          updated_at: new Date().toISOString(),
        })
        .eq('id', conv.id)
        .eq('user_id', userId)

      if (error) {
        conv.messages = updatedMessages
        conv.updated_at = new Date().toISOString()
        _inMemoryConversations.set(String(conv.id), conv)
      }
    } catch {
      conv.messages = updatedMessages
      conv.updated_at = new Date().toISOString()
      _inMemoryConversations.set(String(conv.id), conv)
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

async function buildUserContext(userId) {
  const admin = getAdminClient()
  const { data: user } = await admin.from('users').select('*').eq('id', userId).maybeSingle()
  const { data: routines } = await admin.from('routines').select('name, day_of_week').eq('user_id', userId)

  const lines = []
  if (user) {
    lines.push(`PERFIL: ${user.full_name || 'Usuario'} | ${user.age || '?'} años | ${user.height_cm || '?'} cm`)
  }
  if (routines && routines.length > 0) {
    lines.push('RUTINAS PLANIFICADAS: ' + routines.map(r => `${r.day_of_week}: ${r.name}`).join(' | '))
  }

  return lines.join('\n')
}

async function parseAndExecuteActions(text, userId, availableExercises, userMessage = '') {
  if (!text.includes('---ACTIONS---')) {
    return { cleanText: text.trim(), actions: [] }
  }

  const parts = text.split('---ACTIONS---')
  let cleanText = parts[0].trim()
  const rawActions = parts[1].trim()

  const msgLower = (userMessage || '').toLowerCase().trim()
  const confirmTriggers = [
    'guard', 'sí', 'si', 'dale', 'ok', 'listo', 'perfecto', 'adelante',
    'confir', 'registr', 'agreg', 'salv', 'ponla', 'ponlo', 'métela', 'mételo'
  ]
  const isSaveCommand = confirmTriggers.some(trig => msgLower.includes(trig))
  const initialTriggers = ['hazme', 'crea', 'diseña', 'dame', 'recomienda', 'propón', 'quiero', 'necesito', 'planifica']
  const isInitialProposal = initialTriggers.some(trig => msgLower.includes(trig)) &&
    !msgLower.includes('y guarda') && !msgLower.includes('y regístr') && !msgLower.includes('y agreg') && !msgLower.includes('guárdala') && !msgLower.includes('guárdalo')

  if (isInitialProposal && !isSaveCommand) {
    return { cleanText, actions: [] }
  }

  const actionsResult = []
  try {
    const jsonStr = rawActions.replace(/```json/g, '').replace(/```/g, '').trim()
    const parsed = JSON.parse(jsonStr)
    const actionList = Array.isArray(parsed) ? parsed : [parsed]

    for (const act of actionList) {
      if (act.type === 'create_routine' && act.name) {
        const exerciseIds = []
        if (act.schedule) {
          for (const day in act.schedule) {
            for (const exName of act.schedule[day]) {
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
        }, userId)

        actionsResult.push({
          type: 'routine_created',
          id: newRoutine.id,
          name: newRoutine.name,
        })
      }

      if (act.type === 'create_nutrition_plan' && act.name) {
        const newPlan = await createNutritionPlan(userId, act)
        actionsResult.push({
          type: 'nutrition_plan_created',
          id: newPlan.id,
          name: newPlan.name,
        })
      }
    }
  } catch (err) {
    console.warn('[Coach Actions Parse Error]', err.message)
  }

  if (actionsResult.length > 0 && cleanText.length < 15) {
    cleanText = `✅ ¡Listo! He guardado la rutina en tu plan de entrenamiento.`
  }

  return { cleanText, actions: actionsResult }
}
