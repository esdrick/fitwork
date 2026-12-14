import api from './api'

export const wellnessLogService = {
  async upsert(data) {
    const response = await api.post('/wellness/logs', data)
    return response.data
  },

  async patch(date, data) {
    const response = await api.patch(`/wellness/logs/${date}`, data)
    return response.data
  },

  async getToday() {
    const response = await api.get('/wellness/logs/today')
    return response.data
  },

  async getRange(start, end) {
    const response = await api.get('/wellness/logs', { params: { start, end } })
    return response.data
  },
}

export const wellnessMetricsService = {
  async getSummary() {
    const response = await api.get('/wellness/summary')
    return response.data
  },

  async getConsistency(refDate = null) {
    const params = refDate ? { ref_date: refDate } : {}
    const response = await api.get('/wellness/metrics/consistency', { params })
    return response.data
  },

  async getRecovery(refDate = null) {
    const params = refDate ? { ref_date: refDate } : {}
    const response = await api.get('/wellness/metrics/recovery', { params })
    return response.data
  },

  async getMuscleMap(periodDays = 7) {
    const response = await api.get('/wellness/metrics/muscle-map', { params: { period_days: periodDays } })
    return response.data
  },

  async getTrends(weeks = 12) {
    const response = await api.get('/wellness/trends', { params: { weeks } })
    return response.data
  },
}

export const INTENSITY_COLORS = {
  alta: 'var(--gold)',
  media: 'rgba(253, 210, 9, 0.55)',
  baja: 'var(--gray-600)',
}

// Escala de 4 niveles (se guarda como 1-5 en daily_logs.mood para mantener
// compatible el cálculo de recovery index del backend, que espera ese rango).
export const MOOD_OPTIONS = [
  { value: 2, label: 'Bajo' },
  { value: 3, label: 'Estable' },
  { value: 4, label: 'Bien' },
  { value: 5, label: 'A tope' },
]

export const STRESS_LEVELS = [
  { value: 1, label: 'Muy bajo', description: 'Tranquilo y relajado' },
  { value: 2, label: 'Bajo', description: 'Estrés mínimo' },
  { value: 3, label: 'Moderado', description: 'Estrés manejable' },
  { value: 4, label: 'Alto', description: 'Bastante estresado' },
  { value: 5, label: 'Muy alto', description: 'Estrés extremo' },
]
