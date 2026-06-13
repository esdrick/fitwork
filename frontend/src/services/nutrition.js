import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

// ============ FOOD SERVICES ============
export const foodService = {
  async getAll(category = null, search = null) {
    const params = {}
    if (category) params.category = category
    if (search) params.search = search
    
    const response = await api.get('/nutrition/foods', { params })
    return response.data
  },

  async create(food) {
    const response = await api.post('/nutrition/foods', food)
    return response.data
  },

  async searchHybrid(query, includeUsda = true) {
    // Búsqueda híbrida: local + USDA
    const response = await api.get('/nutrition/foods/search', {
      params: { query, include_usda: includeUsda, page_size: 10 }
    })
    return response.data
  },

  async searchUSDA(query) {
    // Búsqueda exclusiva en USDA
    const response = await api.get('/nutrition/foods/usda/search', {
      params: { query, page_size: 10 }
    })
    return response.data
  },

  async importFromUSDA(usdaFood) {
    // Importa un alimento de USDA a nuestra base local
    const response = await api.post('/nutrition/foods/usda/import', usdaFood)
    return response.data
  }
}

// ============ MEAL SERVICES ============
export const mealService = {
  async create(meal) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('POST', '/nutrition/meals', meal, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/nutrition/meals', meal, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async getByDate(date) {
    const response = await api.get('/nutrition/meals', {
      params: { date }
    })
    return response.data
  },

  async getByDateRange(startDate, endDate) {
    const response = await api.get('/nutrition/meals', {
      params: { start_date: startDate, end_date: endDate }
    })
    return response.data
  },

  async getRecent(days = 7) {
    const end = new Date()
    const start = new Date()
    start.setDate(end.getDate() - days)
    
    return await this.getByDateRange(start.toISOString().split('T')[0], end.toISOString().split('T')[0])
  },

  async delete(id) {
    await api.delete(`/nutrition/meals/${id}`)
  }
}

// ============ BODY WEIGHT SERVICES ============
export const bodyWeightService = {
  async create(weightData) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('POST', '/nutrition/weight', weightData, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/nutrition/weight', weightData, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async getAll(days = 30) {
    const response = await api.get('/nutrition/weight', {
      params: { days }
    })
    return response.data
  },

  async delete(id) {
    await api.delete(`/nutrition/weight/${id}`)
  }
}

// ============ STATS SERVICES ============
export const nutritionStatsService = {
  async getDailyStats(date = null) {
    const params = {}
    if (date) params.target_date = date
    
    const response = await api.get('/nutrition/stats/daily', { params })
    return response.data
  },

  async getWeeklyStats(weekStart = null) {
    const params = {}
    if (weekStart) params.week_start = weekStart
    
    const response = await api.get('/nutrition/stats/weekly', { params })
    return response.data
  }
}

// ============ GOALS SERVICES ============
export const nutritionGoalsService = {
  async getGoals() {
    const response = await api.get('/nutrition/goals')
    return response.data
  },

  async updateGoals(goals) {
    if (!navigator.onLine) {
      await syncQueue.enqueue('PUT', '/nutrition/goals', goals, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.put('/nutrition/goals', goals)
    return response.data
  },

  async getGoalsProgress(date = null) {
    const params = {}
    if (date) params.target_date = date
    
    const response = await api.get('/nutrition/goals/progress', { params })
    return response.data
  }
}

// ============ UTILS ============
export function formatDate(date) {
  return date.toISOString().split('T')[0]
}

export function calculateMacros(food, quantityGrams) {
  const ratio = quantityGrams / 100
  return {
    calories: Math.round(food.calories_per_100g * ratio),
    protein: Math.round(food.protein_per_100g * ratio * 10) / 10,
    carbs: Math.round(food.carbs_per_100g * ratio * 10) / 10,
    fat: Math.round(food.fat_per_100g * ratio * 10) / 10
  }
}

// Categorías de alimentos predefinidas
export const FOOD_CATEGORIES = [
  { id: 'carnes', name: 'Carnes y proteínas', color: 'bg-red-100 text-red-700' },
  { id: 'lacteos', name: 'Lácteos', color: 'bg-blue-100 text-blue-700' },
  { id: 'cereales', name: 'Cereales y carbs', color: 'bg-yellow-100 text-yellow-700' },
  { id: 'frutas', name: 'Frutas', color: 'bg-orange-100 text-orange-700' },
  { id: 'verduras', name: 'Verduras', color: 'bg-green-100 text-green-700' },
  { id: 'legumbres', name: 'Legumbres', color: 'bg-amber-100 text-amber-700' },
  { id: 'frutos_secos', name: 'Frutos secos', color: 'bg-stone-100 text-stone-700' },
  { id: 'grasas', name: 'Grasas', color: 'bg-gray-100 text-gray-700' },
  { id: 'otros', name: 'Otros', color: 'bg-purple-100 text-purple-700' },
]

// Tipos de comida
export const MEAL_TYPES = [
  { id: 'desayuno', name: 'Desayuno', icon: '☕' },
  { id: 'almuerzo', name: 'Almuerzo', icon: '🍽️' },
  { id: 'cena', name: 'Cena', icon: '🌙' },
  { id: 'snack', name: 'Snack/Merienda', icon: '🥨' },
]
