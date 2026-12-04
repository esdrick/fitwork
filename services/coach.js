import api from './api'

export const coachService = {
  async chat(message, history = [], conversationId = null) {
    const response = await api.post('/coach/chat', {
      message,
      history,
      conversation_id: conversationId,
    })
    return {
      response: response.data.response,
      actions: response.data.actions || [],
      conversation_id: response.data.conversation_id,
      conversation_title: response.data.conversation_title,
    }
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
