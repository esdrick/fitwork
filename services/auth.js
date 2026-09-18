import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

export const authService = {
  async checkEmail(email) {
    const response = await api.get(`/auth/check-email?email=${encodeURIComponent(email)}`)
    return response.data
  },

  async getMe(config = {}) {
    const response = await api.get('/auth/me', config)
    return response.data
  },

  async updateMe(data) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('PUT', '/auth/me', data, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.put('/auth/me', data)
    return response.data
  },

  async deleteAccount() {
    await api.delete('/auth/me')
  },
}
