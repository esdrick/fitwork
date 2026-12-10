import api from './api'
import { supabase } from '@/lib/supabase/client'

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api'

async function buildStreamHeaders() {
  const headers = { 'Content-Type': 'application/json' }
  try {
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    if (token) headers.Authorization = `Bearer ${token}`
  } catch {}
  return headers
}

// Procesa una línea NDJSON; llama onDelta para los fragmentos de texto y
// devuelve el evento final ('done' o 'error') cuando llega, si no null.
function handleNdjsonLine(line, onDelta) {
  const trimmed = line.trim()
  if (!trimmed) return null
  let evt
  try {
    evt = JSON.parse(trimmed)
  } catch {
    return null
  }
  if (evt.type === 'delta') {
    if (evt.text) onDelta?.(evt.text)
    return null
  }
  if (evt.type === 'done' || evt.type === 'error') return evt
  return null
}

function finalizeNdjsonEvent(final) {
  if (!final) throw new Error('El coach no devolvió una respuesta.')
  if (final.type === 'error') throw new Error(final.message || 'Error al procesar el mensaje')
  return {
    response: final.response,
    actions: final.actions || [],
    conversation_id: final.conversation_id,
    conversation_title: final.conversation_title,
  }
}

export const coachService = {
  // Envía un mensaje al coach y transmite el texto en vivo mediante onDelta
  // a medida que llega; devuelve el resultado final (texto completo, acciones,
  // id/título de conversación) una vez que el stream termina.
  async chatStream(message, history = [], conversationId = null, { onDelta } = {}) {
    const headers = await buildStreamHeaders()

    let res
    try {
      res = await fetch(`${API_URL}/coach/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ message, history, conversation_id: conversationId }),
      })
    } catch (err) {
      throw new Error(`Error de red: no se pudo conectar (${err.message})`)
    }

    if (!res.ok) {
      let errorData = {}
      try { errorData = await res.json() } catch {}
      throw new Error(errorData.detail || `HTTP Error ${res.status}`)
    }

    if (!res.body || !res.body.getReader) {
      const text = await res.text()
      let final = null
      for (const line of text.split('\n')) {
        final = handleNdjsonLine(line, onDelta) || final
      }
      return finalizeNdjsonEvent(final)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let final = null

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) {
        final = handleNdjsonLine(line, onDelta) || final
      }
    }
    if (buffer.trim()) {
      final = handleNdjsonLine(buffer, onDelta) || final
    }

    return finalizeNdjsonEvent(final)
  },

  async chat(message, history = [], conversationId = null) {
    return this.chatStream(message, history, conversationId, {})
  },

  async sendMessage(message, history = [], conversationId = null) {
    return this.chat(message, history, conversationId)
  },

  async getInsight() {
    const response = await api.post('/coach/insight')
    return response.data.response
  },

  async getProactiveInsight() {
    return this.getInsight()
  },

  async getWeeklyAnalysis(weekData) {
    const response = await api.post('/coach/weekly-analysis', { weekData })
    return response.data?.analysis || null
  },

  async getConversations() {
    const response = await api.get('/coach/conversations')
    return response.data || []
  },

  async getConversation(conversationId) {
    const response = await api.get(`/coach/conversations/${conversationId}`)
    return response.data
  },

  async createConversation(title = 'Nueva conversación') {
    const response = await api.post('/coach/conversations', { title })
    return response.data
  },

  async deleteConversation(conversationId) {
    const response = await api.delete(`/coach/conversations/${conversationId}`)
    return response.data
  },
}
