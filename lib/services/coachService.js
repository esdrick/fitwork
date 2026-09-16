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

export async function chatWithCoach(userId, message, history = []) {
  const geminiKey = process.env.GEMINI_API_KEY
  const apiKey = geminiKey || process.env.OPENROUTER_API_KEY || process.env.GROQ_API_KEY
  if (!apiKey) {
    return {
      response: '⚠️ El coach IA no está configurado. Agrega GEMINI_API_KEY, OPENROUTER_API_KEY o GROQ_API_KEY en tu entorno.',
      actions: [],
    }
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
  for (const h of history) {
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
    const { cleanText, actions } = await parseAndExecuteActions(rawText, userId, exercises)

    return {
      response: cleanText,
      actions: actions,
    }
  } catch (err) {
    console.error('[CoachChat Error]', err.message)
    return {
      response: 'Ocurrió un error al procesar tu solicitud. Por favor intenta de nuevo en un momento.',
      actions: [],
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
