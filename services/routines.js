import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

export const DAYS_OF_WEEK = [
  { value: 'monday', label: 'Lunes' },
  { value: 'tuesday', label: 'Martes' },
  { value: 'wednesday', label: 'Miércoles' },
  { value: 'thursday', label: 'Jueves' },
  { value: 'friday', label: 'Viernes' },
  { value: 'saturday', label: 'Sábado' },
  { value: 'sunday', label: 'Domingo' },
]

export const routineService = {
  async getAll() {
    const response = await api.get('/routines/user/me')
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/routines/${id}`)
    return response.data
  },

  async create(routine) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('POST', '/routines', routine, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/routines', routine, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async update(id, routine) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('PUT', `/routines/${id}`, routine, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.put(`/routines/${id}`, routine, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async delete(id) {
    await api.delete(`/routines/${id}`)
  },

  async addExercise(routineId, exerciseId) {
    const response = await api.post(`/routines/${routineId}/exercises/${exerciseId}`)
    return response.data
  },

  async removeExercise(routineId, exerciseId) {
    await api.delete(`/routines/${routineId}/exercises/${exerciseId}`)
  },

  async getPublic() {
    const response = await api.get('/routines/public')
    return response.data
  },

  async save(id) {
    const response = await api.post(`/routines/${id}/save`)
    return response.data
  },

  async reorderExercises(routineId, exerciseIds) {
    const response = await api.patch(`/routines/${routineId}/exercises/reorder`, {
      exercise_ids: exerciseIds,
    }, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },
}
