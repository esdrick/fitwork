import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

export const exerciseService = {
  async getAll() {
    const response = await api.get('/exercises/')
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/exercises/${id}`)
    return response.data
  },

  async create(exercise) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('POST', '/exercises/', exercise, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/exercises/', exercise, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async update(id, exercise) {
    if (!navigator.onLine) {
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

// Lista de grupos musculares disponibles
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

export const EXERCISE_TYPES = [
  { id: 'strength', name: 'Fuerza Tradicional' },
  { id: 'functional', name: 'Funcional Dinámico' },
  { id: 'cardio', name: 'Cardio / Resistencia' },
  { id: 'isometric', name: 'Isométrico / Mantenimiento' },
  { id: 'plyometric', name: 'Pliometría / Potencia' },
  { id: 'mobility', name: 'Movilidad / Estiramientos' },
]

export const METRIC_TYPES = [
  { id: 'reps_weight', name: 'Peso y Repeticiones (kg / reps)' },
  { id: 'time', name: 'Por Tiempo / Intervalos (seg)' },
  { id: 'distance_time', name: 'Distancia y Tiempo (m / min)' },
  { id: 'reps_only', name: 'Solo Repeticiones (reps)' },
]

