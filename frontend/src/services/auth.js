import api from './api'

export const authService = {
  async getMe(config = {}) {
    const response = await api.get('/auth/me', config)
    return response.data
  },

  async updateMe(data) {
    const response = await api.put('/auth/me', data)
    return response.data
  },

  async deleteAccount() {
    await api.delete('/auth/me')
  },
}
