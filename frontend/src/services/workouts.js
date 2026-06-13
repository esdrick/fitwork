import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

export const workoutService = {
  async getAll() {
    const response = await api.get('/workouts/user/me')
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/workouts/${id}`)
    return response.data
  },

  async getByDateRange(startDate, endDate) {
    const response = await api.get('/workouts/user/me', {
      params: { start_date: startDate, end_date: endDate }
    })
    return response.data
  },

  async create(workout) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('POST', '/workouts/', workout, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/workouts/', workout, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async update(id, workout) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('PUT', `/workouts/${id}`, workout, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.put(`/workouts/${id}`, workout, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async delete(id) {
    await api.delete(`/workouts/${id}`)
  },

  async getStats() {
    const response = await api.get('/workouts/user/me/stats')
    return response.data
  }
}

// Helper para obtener inicio y fin de semana
export const getWeekRange = (date = new Date()) => {
  const start = new Date(date)
  const day = start.getDay()
  const diff = start.getDate() - day + (day === 0 ? -6 : 1) // Lunes como inicio
  start.setDate(diff)
  start.setHours(0, 0, 0, 0)
  
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0],
    startDate: start,
    endDate: end
  }
}

// Formatear fecha para mostrar
export const formatDate = (dateString) => {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('es-ES', { 
    weekday: 'short', 
    day: 'numeric', 
    month: 'short' 
  }).format(date)
}

// Formatear duración
export const formatDuration = (minutes) => {
  if (!minutes) return '--'
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0) {
    return `${hours}h ${mins}m`
  }
  return `${mins}m`
}
