import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

export const exerciseService = {
  async getAll() {
    const response = await api.get('/exercises')
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/exercises/${id}`)
    return response.data
  },

  async create(exercise) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('POST', '/exercises', exercise, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/exercises', exercise, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async update(id, exercise) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('PUT', `/exercises/${id}`, exercise, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.put(`/exercises/${id}`, exercise, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async delete(id) {
    await api.delete(`/exercises/${id}`)
  },
}

export const MUSCLE_GROUPS = [
  'Pecho',
  'Espalda',
  'Hombros',
  'Trapecio',
  'Bíceps',
  'Tríceps',
  'Antebrazos',
  'Abdominales',
  'Piernas',
  'Glúteos',
  'Gemelos',
  'Cardio',
  'Funcional',
  'Otro',
]
