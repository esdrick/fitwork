import api from './api'

export const coachService = {
  async chat(message, history = []) {
    const response = await api.post('/coach/chat', { message, history })
    return { response: response.data.response, actions: response.data.actions || [] }
  },

  async getInsight() {
    const response = await api.post('/coach/insight')
    return response.data.response
  },
}
