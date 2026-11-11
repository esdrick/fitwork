import api from './api'

const today = () => new Date().toISOString().split('T')[0]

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
}

export const MOOD_OPTIONS = [
  { value: 1, emoji: '😴', label: 'Agotado' },
  { value: 2, emoji: '😟', label: 'Mal' },
  { value: 3, emoji: '😐', label: 'Regular' },
  { value: 4, emoji: '😊', label: 'Bien' },
  { value: 5, emoji: '💪', label: 'Excelente' },
]

export const INTENSITY_COLORS = {
  alta: 'var(--gold)',
  media: 'rgba(253, 210, 9, 0.55)',
  baja: 'var(--gray-600)',
}
