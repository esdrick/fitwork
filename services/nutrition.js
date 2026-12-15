import api from './api'
import { syncQueue, OfflineQueuedError } from './syncQueue'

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
    const response = await api.get('/nutrition/foods/search', {
      params: { query, include_usda: includeUsda, page_size: 10 }
    })
    return response.data
  },

  async searchUSDA(query) {
    const response = await api.get('/nutrition/foods/usda/search', {
      params: { query, page_size: 10 }
    })
    return response.data
  },

  async importFromUSDA(usdaFood) {
    const response = await api.post('/nutrition/foods/usda/import', usdaFood)
    return response.data
  }
}

export const mealService = {
  async create(meal) {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('POST', '/nutrition/meals', meal, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/nutrition/meals', meal, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async getMyMeals(date = null, startDate = null, endDate = null) {
    const params = {}
    if (date) params.date = date
    if (startDate) params.start_date = startDate
    if (endDate) params.end_date = endDate

    const response = await api.get('/nutrition/meals', { params })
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

  async update(mealId, meal) {
    const response = await api.put(`/nutrition/meals/${mealId}`, meal, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async delete(mealId) {
    await api.delete(`/nutrition/meals/${mealId}`)
  }
}

export const bodyWeightService = {
  async create(weightData) {
    const payload = typeof weightData === 'number' ? { weight_kg: weightData } : weightData
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await syncQueue.enqueue('POST', '/nutrition/weight', payload, { 'Content-Type': 'application/json' })
      throw new OfflineQueuedError()
    }
    const response = await api.post('/nutrition/weight', payload, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async getAll(days = 365) {
    const response = await api.get('/nutrition/weight', {
      params: { days }
    })
    return response.data
  },

  async delete(id) {
    await api.delete(`/nutrition/weight/${id}`)
  },

  async log(weightKg, date = null, notes = '') {
    return this.create({ weight_kg: weightKg, date, notes })
  },

  async getHistory(days = 365) {
    return this.getAll(days)
  }
}

export const weightService = bodyWeightService

export const nutritionStatsService = {
  async getDailyStats(targetDate = null) {
    const params = {}
    if (targetDate) params.target_date = targetDate

    const response = await api.get('/nutrition/stats/daily', { params })
    return response.data
  },

  async getWeeklyStats(weekStart = null) {
    const params = {}
    if (weekStart) params.week_start = weekStart

    const response = await api.get('/nutrition/stats/weekly', { params })
    return response.data
  },

  async getTrends(weeks = 12) {
    const response = await api.get('/nutrition/trends', { params: { weeks } })
    return response.data
  }
}

export const nutritionGoalsService = {
  async getGoals() {
    const response = await api.get('/nutrition/goals')
    return response.data
  },

  async updateGoals(goals) {
    const response = await api.put('/nutrition/goals', goals, {
      headers: { 'Content-Type': 'application/json' },
    })
    return response.data
  },

  async getGoalsProgress(date = null) {
    const params = {}
    if (date) params.target_date = date
    
    const response = await api.get('/nutrition/goals/progress', { params })
    return response.data
  }
}

export const nutritionPlanService = {
  async getAll() {
    const response = await api.get('/nutrition/plans')
    return response.data
  },

  async create(planData) {
    const response = await api.post('/nutrition/plans', planData)
    return response.data
  },

  async setActive(planId) {
    const response = await api.put(`/nutrition/plans/${planId}`)
    return response.data
  },

  async delete(planId) {
    const response = await api.delete(`/nutrition/plans/${planId}`)
    return response.data
  },

  async logMealsToDailyLog(planId, dayName, meals, date = null) {
    const response = await api.post(`/nutrition/plans/${planId}/log-today`, {
      day_name: dayName,
      meals: meals,
      date: date,
    })
    return response.data
  }
}

export function formatDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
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

export const MEAL_TYPES = [
  { id: 'desayuno', name: 'Desayuno', icon: '☕' },
  { id: 'almuerzo', name: 'Almuerzo', icon: '🍽️' },
  { id: 'cena', name: 'Cena', icon: '🌙' },
  { id: 'snack', name: 'Snack/Merienda', icon: '🥨' },
]
