import api from './api'

export const authService = {
  async register(userData) {
    const response = await api.post('/auth/register', userData, {
      headers: {
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },

  async login(username, password) {
    const response = await api.post('/auth/login', {
      username,
      password,
    }, {
      headers: {
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },

  async getMe() {
    const response = await api.get('/auth/me')
    return response.data
  },

  async updateMe(data) {
    const response = await api.put('/auth/me', data)
    return response.data
  },

  async deleteAccount(password) {
    await api.delete('/auth/me', { data: { password } })
  },
}
