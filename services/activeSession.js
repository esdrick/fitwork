import api from './api'

// Espejo best-effort en Supabase del progreso de la sesión EN VIVO (pausar/reanudar
// entre dispositivos). localStorage sigue siendo la fuente de verdad inmediata/offline:
// estas llamadas nunca deben bloquear ni romper el flujo si fallan (sin conexión, etc.).
export const activeSessionService = {
  async getAll() {
    try {
      const response = await api.get('/workouts/live-session')
      return response.data
    } catch {
      return null
    }
  },

  async save(dateKey, payload) {
    try {
      await api.put('/workouts/live-session', { dateKey, ...payload })
    } catch {}
  },

  async remove(dateKey) {
    try {
      await api.delete('/workouts/live-session', { params: { dateKey } })
    } catch {}
  },
}
