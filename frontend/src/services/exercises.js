import api from './api'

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
    const response = await api.post('/exercises/', exercise, {
      headers: {
        'Content-Type': 'application/json',
      },
    })
    return response.data
  },

  async update(id, exercise) {
    const response = await api.put(`/exercises/${id}`, exercise, {
      headers: {
        'Content-Type': 'application/json',
      },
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
  'Bíceps',
  'Tríceps',
  'Piernas',
  'Glúteos',
  'Abdomen',
  'Cardio',
  'Otro',
]
