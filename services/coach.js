import api from './api'

export const coachService = {
  async sendMessage(message, history = []) {
    const response = await api.post('/coach/chat', { message, history })
    return response.data
  },

  async getProactiveInsight() {
    const response = await api.post('/coach/insight')
    return response.data
  },
}
