'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/context/AuthContext'
import {
  foodService,
  mealService,
  bodyWeightService,
  nutritionStatsService,
  nutritionGoalsService,
  nutritionPlanService,
  calculateMacros,
  FOOD_CATEGORIES,
  MEAL_TYPES,
  formatDate
} from '@/services/nutrition'
import {
  Plus, Trash2, ChevronLeft, ChevronRight, Target, Flame,
  Scale, Apple, Search, X, Loader2, LogOut, ArrowLeft,
  User, Globe, Database, Save, Edit2, Sun, Moon, Calendar,
  Sparkles, CheckCircle2, Copy, Utensils, Dumbbell, Zap, RefreshCw, TrendingUp
} from 'lucide-react'
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import { cacheSet, cacheGet } from '@/services/dataCache'
import { workoutService } from '@/services/workouts'

// Los planes generados por FitCoach pueden guardar las comidas de un día como
// array, como objeto { desayuno: {...}, cena: {...} } o como { meals: [...] }.
function normalizePlanMeals(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw.filter(Boolean)
  if (typeof raw === 'string') {
    try { return normalizePlanMeals(JSON.parse(raw)) } catch { return [{ name: raw }] }
  }
  if (typeof raw === 'object') {
    if (Array.isArray(raw.meals)) return raw.meals.filter(Boolean)
    return Object.entries(raw).map(([key, val]) => {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return { meal_type: val.meal_type || key, ...val }
      }
      return { meal_type: key, name: String(val ?? '') }
    })
  }
  return []
}

export default function Nutrition({ navigateTo, onLogout, initialTab }) {
  const { user, updateUser } = useAuth()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [meals, setMeals] = useState(() => cacheGet('meals_' + formatDate(new Date())) || [])
  const [dailyStats, setDailyStats] = useState(() => cacheGet('nutrition_stats_' + formatDate(new Date())) || null)
  const [foods, setFoods] = useState(() => cacheGet('foods') || [])
  const [goals, setGoals] = useState(() => cacheGet('nutrition_goals') || { calories_goal: 2000, protein_goal: 150, carbs_goal: 250, fat_goal: 65 })
  const [goalsProgress, setGoalsProgress] = useState(() => cacheGet('nutrition_progress_' + formatDate(new Date())) || null)
  const [plans, setPlans] = useState(() => cacheGet('nutrition_plans') || [])
  const [allWorkouts, setAllWorkouts] = useState(() => cacheGet('workouts') || [])
  const [dynamicSyncEnabled, setDynamicSyncEnabled] = useState(true)
  const [loading, setLoading] = useState(() => {
    const todayStr = formatDate(new Date())
    return !(cacheGet('meals_' + todayStr) || cacheGet('nutrition_stats_' + todayStr))
  })
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedMealType, setSelectedMealType] = useState('desayuno')
  const [selectedFoods, setSelectedFoods] = useState([])
  const [editingMealId, setEditingMealId] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [saving, setSaving] = useState(false)

  const [activeMainTab, setActiveMainTab] = useState(initialTab || 'diary') // 'diary' | 'plans' | 'insights'
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [selectedPlanDayKey, setSelectedPlanDayKey] = useState('')
  const [planActionLoading, setPlanActionLoading] = useState(false)
  const [planSuccessMsg, setPlanSuccessMsg] = useState('')
  const [nutritionTrends, setNutritionTrends] = useState(() => cacheGet('nutrition_weekly_trends') || [])

  useEffect(() => {
    if (initialTab) {
      setActiveMainTab(initialTab)
    }
  }, [initialTab])

  useEffect(() => {
    nutritionStatsService.getTrends(12)
      .then((res) => {
        const weeks = res?.weeks || []
        setNutritionTrends(weeks)
        cacheSet('nutrition_weekly_trends', weeks)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const resetScroll = () => {
      window.scrollTo(0, 0)
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
    resetScroll()
    const raf = requestAnimationFrame(resetScroll)
    return () => cancelAnimationFrame(raf)
  }, [activeMainTab])

  const [editingGoals, setEditingGoals] = useState(false)
  const [goalsLoading, setGoalsLoading] = useState(false)

  const [showWeightModal, setShowWeightModal] = useState(false)
  const [newWeight, setNewWeight] = useState('')
  const [showFoodSelector, setShowFoodSelector] = useState(false)

  const [usdaResults, setUsdaResults] = useState([])
  const [searchingUSDA, setSearchingUSDA] = useState(false)
  const [usdaAvailable, setUsdaAvailable] = useState(true)
  const [historyWeekOffset, setHistoryWeekOffset] = useState(0)
  const [historyStats, setHistoryStats] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [weightHistory, setWeightHistory] = useState([])
  const [weightHistoryLoading, setWeightHistoryLoading] = useState(false)
  const { theme, toggleTheme } = useTheme()

  const getWeekStart = (offset) => {
    const today = new Date()
    const day = today.getDay()
    const daysToMon = day === 0 ? -6 : 1 - day
    const mon = new Date(today)
    mon.setDate(today.getDate() + daysToMon + offset * 7)
    return mon
  }

  useEffect(() => { loadData() }, [selectedDate])
  useEffect(() => { loadHistoryData() }, [historyWeekOffset])
  useEffect(() => { loadWeightHistory() }, [])

  const loadWeightHistory = async () => {
    setWeightHistoryLoading(true)
    try {
      const data = await bodyWeightService.getAll(365)
      setWeightHistory(data)
    } catch (error) {
      console.error('Error loading weight history:', error)
    } finally {
      setWeightHistoryLoading(false)
    }
  }

  const deleteWeight = async (id) => {
    if (!confirm('¿Eliminar este registro de peso?')) return
    if (!navigator.onLine) { alert('Sin conexión — no se puede eliminar ahora'); return }
    try {
      await bodyWeightService.delete(id)
      await loadWeightHistory()
      if (updateUser) {
        const remaining = await bodyWeightService.getAll(365).catch(() => [])
        const latest = remaining[0]?.weight_kg || null
        await updateUser({ weight_kg: latest }).catch(() => {})
      }
    } catch (error) {
      alert(`Error al eliminar: ${error?.response?.data?.detail || error?.message || 'Error desconocido'}`)
    }
  }

  const loadHistoryData = async () => {
    setHistoryLoading(true)
    try {
      const weekStart = getWeekStart(historyWeekOffset)
      const stats = await nutritionStatsService.getWeeklyStats(formatDate(weekStart))
      setHistoryStats(stats)
    } catch (error) {
      console.error('Error loading history:', error)
    } finally {
      setHistoryLoading(false)
    }
  }

  const loadData = async (forceSpinner = false) => {
    const dateStr = formatDate(selectedDate)
    const cm = cacheGet('meals_' + dateStr)
    const cs = cacheGet('nutrition_stats_' + dateStr)
    const cf = cacheGet('foods')
    const cg = cacheGet('nutrition_goals')
    const cp = cacheGet('nutrition_progress_' + dateStr)
    const cplans = cacheGet('nutrition_plans')
    const cw = cacheGet('workouts')

    if (cm) setMeals(cm)
    if (cs) setDailyStats(cs)
    if (cf) setFoods(cf)
    if (cg) setGoals(cg)
    if (cp) setGoalsProgress(cp)
    if (cplans) setPlans(cplans)
    if (cw) setAllWorkouts(cw)

    if (forceSpinner || (!cm && !cs)) {
      setLoading(true)
    }

    try {
      const fetchFoodsPromise = (cf && cf.length > 0 && !forceSpinner)
        ? Promise.resolve(cf)
        : foodService.getAll().catch(() => cf || [])

      const fetchPlansPromise = (cplans && cplans.length > 0 && !forceSpinner)
        ? Promise.resolve(cplans)
        : nutritionPlanService.getAll().catch(() => cplans || [])

      const fetchWorkoutsPromise = (cw && cw.length > 0 && !forceSpinner)
        ? Promise.resolve(cw)
        : workoutService.getAll().catch(() => cw || [])

      const [mealsData, statsData, foodsData, goalsData, progressData, plansData, workoutsData] = await Promise.all([
        mealService.getByDate(dateStr),
        nutritionStatsService.getDailyStats(dateStr),
        fetchFoodsPromise,
        nutritionGoalsService.getGoals().catch(() => cg || { calories_goal: 2000, protein_goal: 150, carbs_goal: 250, fat_goal: 65 }),
        nutritionGoalsService.getGoalsProgress(dateStr).catch(() => cp || null),
        fetchPlansPromise,
        fetchWorkoutsPromise
      ])
      setMeals(mealsData)
      setDailyStats(statsData)
      setFoods(foodsData)
      setGoals(goalsData)
      setGoalsProgress(progressData)
      if (Array.isArray(workoutsData)) {
        setAllWorkouts(workoutsData)
        cacheSet('workouts', workoutsData)
      }
      const validPlans = (Array.isArray(plansData) ? plansData : []).map(p => {
        let mbd = p?.meals_by_day
        if (typeof mbd === 'string') { try { mbd = JSON.parse(mbd) } catch { mbd = {} } }
        if (!mbd || typeof mbd !== 'object' || Array.isArray(mbd)) mbd = Array.isArray(mbd) ? { 'Día 1': mbd } : {}
        return { ...p, meals_by_day: mbd }
      })
      setPlans(validPlans)
      if (validPlans.length > 0 && !selectedPlanId) {
        const active = validPlans.find(p => p.is_active) || validPlans[0]
        setSelectedPlanId(active.id)
        const days = Object.keys(active.meals_by_day || {})
        if (days.length > 0) setSelectedPlanDayKey(days[0])
      }
      cacheSet('meals_' + dateStr, mealsData)
      cacheSet('nutrition_stats_' + dateStr, statsData)
      if (foodsData && foodsData.length > 0) cacheSet('foods', foodsData)
      if (goalsData) cacheSet('nutrition_goals', goalsData)
      if (progressData) cacheSet('nutrition_progress_' + dateStr, progressData)
      if (validPlans.length > 0) cacheSet('nutrition_plans', validPlans)
    } catch (error) {
      if (cm) setMeals(cm)
      if (cs) setDailyStats(cs)
      if (cf) setFoods(cf)
      if (cg) setGoals(cg)
      if (cp) setGoalsProgress(cp)
      if (cplans) setPlans(cplans)
      if (!cm && !cf) console.error('Error loading nutrition data:', error)
    } finally {
      setLoading(false)
    }
  }

  const [plansLoading, setPlansLoading] = useState(false)

  const refreshPlans = async () => {
    setPlansLoading(true)
    try {
      const data = await nutritionPlanService.getAll()
      const validPlans = (Array.isArray(data) ? data : []).map(p => {
        let mbd = p?.meals_by_day
        if (typeof mbd === 'string') { try { mbd = JSON.parse(mbd) } catch { mbd = {} } }
        if (!mbd || typeof mbd !== 'object' || Array.isArray(mbd)) mbd = Array.isArray(mbd) ? { 'Día 1': mbd } : {}
        return { ...p, meals_by_day: mbd }
      })
      setPlans(validPlans)
      if (validPlans.length > 0) {
        cacheSet('nutrition_plans', validPlans)
        setSelectedPlanId(prev => {
          if (prev && validPlans.some(p => p.id === prev)) return prev
          const active = validPlans.find(p => p.is_active) || validPlans[0]
          const days = Object.keys(active.meals_by_day || {})
          if (days.length > 0) setSelectedPlanDayKey(days[0])
          return active.id
        })
      }
    } catch (e) {
      console.warn('Error refreshing plans:', e)
    } finally {
      setPlansLoading(false)
    }
  }

  useEffect(() => {
    if (activeMainTab === 'plans' && plans.length === 0) {
      refreshPlans()
    }
  }, [activeMainTab])

  const changeDate = (days) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + days)
    setSelectedDate(d)
  }

  const handleLogPlanDayToDaily = async () => {
    const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0]
    if (!activePlan || !selectedPlanDayKey) return
    const dayMeals = normalizePlanMeals(activePlan.meals_by_day?.[selectedPlanDayKey])
    if (dayMeals.length === 0) {
      alert('No hay comidas registradas para este día del plan.')
      return
    }

    setPlanActionLoading(true)
    setPlanSuccessMsg('')
    try {
      await nutritionPlanService.logMealsToDailyLog(
        activePlan.id,
        selectedPlanDayKey,
        dayMeals,
        formatDate(selectedDate)
      )
      setPlanSuccessMsg(`¡${dayMeals.length} comidas copiadas exitosamente a tu diario de hoy! 🥗`)
      await loadData()
      setTimeout(() => {
        setPlanSuccessMsg('')
        setActiveMainTab('diary')
      }, 1200)
    } catch (err) {
      console.error('Error al copiar comidas del plan:', err)
      let rawDetail = err?.response?.data?.detail || err?.message || ''
      if (typeof rawDetail === 'object') {
        try { rawDetail = JSON.stringify(rawDetail) } catch (e) { rawDetail = String(rawDetail) }
      }
      alert(`Ocurrió un error al copiar las comidas: ${rawDetail}`.trim())
    } finally {
      setPlanActionLoading(false)
    }
  }

  const handleDeletePlan = async (planId) => {
    if (!confirm('¿Eliminar este plan de alimentación?')) return
    try {
      await nutritionPlanService.delete(planId)
      const updated = plans.filter(p => p.id !== planId)
      setPlans(updated)
      if (selectedPlanId === planId) {
        const next = updated[0] || null
        setSelectedPlanId(next?.id || null)
        const days = Object.keys(next?.meals_by_day || {})
        setSelectedPlanDayKey(days[0] || '')
      }
    } catch (err) {
      alert('Error al eliminar el plan.')
    }
  }

  const addFoodToSelection = (food, quantityGrams) => {
    const macros = calculateMacros(food, quantityGrams)
    setSelectedFoods([...selectedFoods, { food_id: food.id, food, quantity_grams: quantityGrams, ...macros }])
    setShowFoodSelector(false)
  }

  const openEditMeal = (meal) => {
    setEditingMealId(meal.id)
    setSelectedMealType(meal.meal_type || 'almuerzo')
    setSelectedFoods((meal.foods || []).map(f => ({
      food_id: f.food_id,
      food: f.food,
      quantity_grams: f.quantity_grams,
      calories: Math.round(f.calories),
      protein: Math.round(f.protein * 10) / 10,
      carbs: Math.round(f.carbs * 10) / 10,
      fat: Math.round(f.fat * 10) / 10,
    })))
    setShowAddModal(true)
  }

  const closeMealModal = () => {
    setShowAddModal(false)
    setSelectedFoods([])
    setEditingMealId(null)
  }

  const removeFoodFromSelection = (index) => {
    setSelectedFoods(selectedFoods.filter((_, i) => i !== index))
  }

  const saveGoals = async () => {
    setGoalsLoading(true)
    try {
      const updated = await nutritionGoalsService.updateGoals(goals)
      setGoals(updated)
      setEditingGoals(false)
      const progress = await nutritionGoalsService.getGoalsProgress(formatDate(selectedDate))
      setGoalsProgress(progress)
    } catch (error) {
      if (error.queued) { setEditingGoals(false) }
      else { console.error('Error saving goals:', error) }
    } finally {
      setGoalsLoading(false)
    }
  }

  const searchFoods = async (query) => {
    if (!query || query.length < 2) {
      const allFoods = await foodService.getAll()
      setFoods(allFoods)
      setUsdaResults([])
      setUsdaAvailable(true)
      return
    }
    setSearchingUSDA(true)
    try {
      const results = await foodService.searchHybrid(query, true)
      setFoods(results.local || [])
      setUsdaResults(results.usda || [])
      setUsdaAvailable(results.usda_available)
    } catch (error) {
      setFoods(foods.filter(f => f.name.toLowerCase().includes(query.toLowerCase())))
      setUsdaResults([])
    } finally {
      setSearchingUSDA(false)
    }
  }

  const importUSDAFood = async (usdaFood) => {
    try {
      const imported = await foodService.importFromUSDA(usdaFood)
      setFoods(prev => [...prev, imported])
      setUsdaResults(prev => prev.filter(f => f.fdc_id !== usdaFood.fdc_id))
      return imported
    } catch (error) {
      alert('Error al importar el alimento')
      return null
    }
  }

  const saveMeal = async () => {
    if (selectedFoods.length === 0) return
    setSaving(true)
    try {
      const payload = {
        date: formatDate(selectedDate),
        meal_type: selectedMealType,
        notes: '',
        foods: selectedFoods.map(f => ({ food_id: f.food_id, quantity_grams: f.quantity_grams }))
      }
      if (editingMealId) {
        await mealService.update(editingMealId, payload)
      } else {
        await mealService.create(payload)
      }
      await loadData()
      closeMealModal()
      setSearchTerm('')
    } catch (error) {
      if (error.queued) {
        closeMealModal()
        setSearchTerm('')
      } else {
        alert(editingMealId ? 'Error al actualizar la comida' : 'Error al guardar la comida')
      }
    } finally {
      setSaving(false)
    }
  }

  const deleteMeal = async (mealId) => {
    if (!confirm('¿Eliminar esta comida?')) return
    if (!navigator.onLine) { alert('Sin conexión — no se puede eliminar ahora'); return }
    try {
      await mealService.delete(mealId)
      await loadData()
    } catch (error) {
      console.error('Error deleting meal:', error)
    }
  }

  const saveWeight = async () => {
    if (!newWeight || isNaN(newWeight) || parseFloat(newWeight) <= 0) return
    try {
      const parsed = parseFloat(newWeight)
      await bodyWeightService.create({ date: formatDate(new Date()), weight_kg: parsed, notes: '' })
      setShowWeightModal(false)
      setNewWeight('')
      await loadWeightHistory()
      if (updateUser) {
        await updateUser({ weight_kg: parsed }).catch(() => {})
      }
    } catch (error) {
      if (error.queued) {
        setShowWeightModal(false)
        setNewWeight('')
      } else {
        console.error('Error saving weight:', error)
        alert(error?.response?.data?.detail || error?.message || 'Error al guardar el peso')
      }
    }
  }

  const filteredFoods = foods.filter(food => {
    const matchesSearch = food.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesCategory = selectedCategory ? food.category === selectedCategory : true
    return matchesSearch && matchesCategory
  })

  const macroChartData = dailyStats ? [
    { name: 'Proteína', value: dailyStats.total_protein, color: 'var(--gold)' },
    { name: 'Carbs', value: dailyStats.total_carbs, color: '#4a9d5c' },
    { name: 'Grasas', value: dailyStats.total_fat, color: '#a78bfa' },
  ].filter(d => d.value > 0) : []

  const mealsByType = MEAL_TYPES.map(type => ({
    ...type,
    meals: meals.filter(m => {
      const mt = (m.meal_type || '').toLowerCase()
      if (type.id === 'snack') {
        return mt === 'snack' || mt === 'merienda' || mt === 'meriendas' || mt.includes('snack') || mt.includes('merienda')
      }
      return mt === type.id
    })
  }))

  const dateLabel = selectedDate.toLocaleDateString('es-ES', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  })

  // Cálculo de Nutrición Dinámica sincronizada con el entrenamiento del día seleccionado
  const selectedDateStr = formatDate(selectedDate)
  const dayWorkouts = (allWorkouts || []).filter(w => {
    const wDate = String(w.date || '').slice(0, 10)
    return wDate === selectedDateStr
  })

  const workoutSyncData = (() => {
    if (!dayWorkouts.length) {
      return { trained: false, sessions: 0, totalSets: 0, totalVolumeKg: 0, extraCalories: 0, extraProtein: 0, extraCarbs: 0, names: [] }
    }
    let totalSets = 0
    let totalVolumeKg = 0
    let totalDurationMin = 0
    const names = []

    dayWorkouts.forEach(w => {
      if (w.name) names.push(w.name)
      if (w.duration_minutes) totalDurationMin += Number(w.duration_minutes) || 0
      ;(w.exercises || []).forEach(ex => {
        ;(ex.sets || []).forEach(s => {
          totalSets += 1
          const reps = Number(s.reps) || 0
          const weight = Number(s.weight_kg) || 0
          totalVolumeKg += reps * weight
        })
      })
    })

    const estCalories = Math.max(180, Math.min(580, Math.round(totalSets * 16 + (totalDurationMin || totalSets * 3) * 3.5)))
    const estCarbs = Math.round((estCalories * 0.62) / 4)
    const estProtein = Math.max(15, Math.min(35, Math.round(totalSets * 1.4)))

    return {
      trained: true,
      sessions: dayWorkouts.length,
      totalSets,
      totalVolumeKg: Math.round(totalVolumeKg),
      extraCalories: estCalories,
      extraProtein: estProtein,
      extraCarbs: estCarbs,
      names
    }
  })()

  const applyBonus = workoutSyncData.trained && dynamicSyncEnabled
  const effectiveGoals = {
    calories: (Number(goals.calories_goal) || 2000) + (applyBonus ? workoutSyncData.extraCalories : 0),
    protein: (Number(goals.protein_goal) || 150) + (applyBonus ? workoutSyncData.extraProtein : 0),
    carbs: (Number(goals.carbs_goal) || 250) + (applyBonus ? workoutSyncData.extraCarbs : 0),
    fat: Number(goals.fat_goal) || 65
  }

  const consumedStats = {
    calories: Math.round(dailyStats?.total_calories ?? goalsProgress?.current?.total_calories ?? 0),
    protein: Math.round(dailyStats?.total_protein ?? goalsProgress?.current?.total_protein ?? 0),
    carbs: Math.round(dailyStats?.total_carbs ?? goalsProgress?.current?.total_carbs ?? 0),
    fat: Math.round(dailyStats?.total_fat ?? goalsProgress?.current?.total_fat ?? 0),
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button type="button" onClick={() => navigateTo('dashboard')} className="app-logo-btn" title="Ir al inicio">
            <Dumbbell className="w-6 h-6" style={{ color: 'var(--gold)' }} />
            <span className="app-logo-text">FITWORK</span>
          </button>
          <HeaderSyncIndicator />
        </div>
        <div className="app-header-actions">
          <button onClick={() => setShowWeightModal(true)} className="icon-btn" title="Registrar peso">
            <Scale className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer' }} title="Mi perfil">
            <User className="w-3.5 h-3.5" style={{ color: 'var(--gold)' }} />
            <span>{(user?.full_name || user?.username || 'Atleta').split(' ')[0]}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={loadData}>
      <main className="main-container">
        {/* Page header minimalista */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
          <div>
            <h1 className="page-title" style={{ marginBottom: '4px' }}>Nutrición</h1>
            <p className="page-subtitle">Control de macros y dieta</p>
          </div>
          {activeMainTab === 'diary' ? (
            <button
              type="button"
              onClick={() => { setEditingMealId(null); setSelectedFoods([]); setShowAddModal(true) }}
              className="btn btn-sm"
              style={{ borderRadius: '999px' }}
            >
              <Plus className="w-4 h-4" /> Registrar comida
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo('coach')}
              className="btn btn-sm"
              style={{ borderRadius: '999px' }}
            >
              <Sparkles className="w-4 h-4" /> Pedir plan IA
            </button>
          )}
        </div>

        {/* Main Tab Switcher (Pill Segmented Control) */}
        <div className="pill-segmented">
          <button
            type="button"
            onClick={() => setActiveMainTab('diary')}
            className={`pill-segmented-btn ${activeMainTab === 'diary' ? 'active' : ''}`}
          >
            <Utensils size={15} style={{ flexShrink: 0 }} />
            <span>Diario y macros</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('plans')}
            className={`pill-segmented-btn ${activeMainTab === 'plans' ? 'active' : ''}`}
          >
            <Sparkles size={15} style={{ flexShrink: 0 }} />
            <span>Planes IA</span>
            {plans.length > 0 && (
              <span className="pill-segmented-count">{plans.length}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('insights')}
            className={`pill-segmented-btn ${activeMainTab === 'insights' ? 'active' : ''}`}
          >
            <TrendingUp size={15} style={{ flexShrink: 0 }} />
            <span>Tendencia</span>
          </button>
        </div>

        {activeMainTab === 'insights' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="dash-section">
              <div className="card-title" style={{ marginBottom: 16 }}>
                <Flame size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Calorías por semana</span>
              </div>
              {nutritionTrends.length < 2 ? (
                <p style={{ fontSize: 14, color: 'var(--gray-400)', lineHeight: 1.45, margin: 0 }}>
                  Pide un par de "Resúmenes semanales" al coach para empezar a ver aquí tu tendencia de calorías y proteína semana a semana.
                </p>
              ) : (
                <>
                  <div style={{ overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
                    <div style={{ minWidth: nutritionTrends.length > 8 ? `${nutritionTrends.length * 36}px` : '100%' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 104, marginBottom: 10, padding: '0 4px' }}>
                        {(() => {
                          const maxCal = Math.max(...nutritionTrends.map(w => Number(w.avg_calories) || 0), ...nutritionTrends.map(w => Number(w.calories_goal) || 0), 1)
                          return nutritionTrends.map((w, i) => {
                            const isLast = i === nutritionTrends.length - 1
                            const cal = w.avg_calories ? Number(w.avg_calories) : null
                            const goal = w.calories_goal ? Number(w.calories_goal) : null
                            const pct = cal ? (cal / maxCal) * 100 : 0
                            const withinGoal = goal && cal ? Math.abs(cal - goal) / goal <= 0.1 : null
                            const barColor = withinGoal === null ? (cal ? 'var(--gold)' : 'var(--gray-800)') : withinGoal ? 'var(--green)' : 'var(--red)'
                            return (
                              <div key={w.week_start} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', minWidth: 22 }}>
                                <span style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                                  {cal ? Math.round(cal) : ''}
                                </span>
                                <div style={{
                                  width: '100%',
                                  height: `${Math.max(pct, cal ? 8 : 0)}%`,
                                  background: barColor,
                                  borderRadius: '4px 4px 0 0',
                                  opacity: isLast ? 1 : 0.82
                                }} />
                              </div>
                            )
                          })
                        })()}
                      </div>
                      <div style={{ display: 'flex', gap: 8, padding: '0 4px' }}>
                        {nutritionTrends.map((w, i) => {
                          const isLast = i === nutritionTrends.length - 1
                          const weekLabel = new Date(w.week_start + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' })
                          return (
                            <div key={w.week_start} style={{ flex: 1, textAlign: 'center', minWidth: 22 }}>
                              <div style={{ fontSize: 10, color: isLast ? 'var(--gold)' : 'var(--gray-400)', fontWeight: isLast ? 600 : 400 }}>
                                {weekLabel}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--gray-400)', margin: '10px 0 0' }}>
                    <span style={{ color: 'var(--green)' }}>●</span> dentro de ±10% de tu meta &nbsp;
                    <span style={{ color: 'var(--red)' }}>●</span> fuera de meta
                  </p>
                </>
              )}
            </div>

            <div className="dash-section">
              <div className="card-title" style={{ marginBottom: 16 }}>
                <Zap size={18} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>Proteína por semana</span>
              </div>
              {nutritionTrends.length < 2 ? (
                <p style={{ fontSize: 14, color: 'var(--gray-400)', lineHeight: 1.45, margin: 0 }}>
                  Aún no hay suficientes semanas registradas.
                </p>
              ) : (
                <div style={{ overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
                  <div style={{ minWidth: nutritionTrends.length > 8 ? `${nutritionTrends.length * 36}px` : '100%' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 104, marginBottom: 10, padding: '0 4px' }}>
                      {(() => {
                        const maxProt = Math.max(...nutritionTrends.map(w => Number(w.avg_protein_g) || 0), ...nutritionTrends.map(w => Number(w.protein_goal) || 0), 1)
                        return nutritionTrends.map((w, i) => {
                          const isLast = i === nutritionTrends.length - 1
                          const prot = w.avg_protein_g ? Number(w.avg_protein_g) : null
                          const goal = w.protein_goal ? Number(w.protein_goal) : null
                          const pct = prot ? (prot / maxProt) * 100 : 0
                          const withinGoal = goal && prot ? prot >= goal * 0.9 : null
                          const barColor = withinGoal === null ? (prot ? 'var(--gold)' : 'var(--gray-800)') : withinGoal ? 'var(--green)' : 'var(--red)'
                          return (
                            <div key={w.week_start} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end', minWidth: 22 }}>
                              <span style={{ fontSize: 10, color: 'var(--gray-400)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                                {prot ? `${Math.round(prot)}g` : ''}
                              </span>
                              <div style={{
                                width: '100%',
                                height: `${Math.max(pct, prot ? 8 : 0)}%`,
                                background: barColor,
                                borderRadius: '4px 4px 0 0',
                                opacity: isLast ? 1 : 0.82
                              }} />
                            </div>
                          )
                        })
                      })()}
                    </div>
                    <div style={{ display: 'flex', gap: 8, padding: '0 4px' }}>
                      {nutritionTrends.map((w, i) => {
                        const isLast = i === nutritionTrends.length - 1
                        const weekLabel = new Date(w.week_start + 'T12:00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' })
                        return (
                          <div key={w.week_start} style={{ flex: 1, textAlign: 'center', minWidth: 22 }}>
                            <div style={{ fontSize: 10, color: isLast ? 'var(--gold)' : 'var(--gray-400)', fontWeight: isLast ? 600 : 400 }}>
                              {weekLabel}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : activeMainTab === 'plans' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {planSuccessMsg && (
              <div style={{
                padding: '12px 14px',
                background: 'rgba(52, 199, 89, 0.12)',
                border: '1px solid rgba(52, 199, 89, 0.3)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--green)',
                fontSize: '14px',
                fontWeight: 500,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <CheckCircle2 size={16} /> {planSuccessMsg}
              </div>
            )}

            {plans.length === 0 ? (
              <div className="dash-section no-border" style={{ textAlign: 'center', padding: '36px 20px' }}>
                <Utensils size={36} style={{ color: 'var(--gold)', margin: '0 auto 14px', opacity: 0.85 }} />
                <h3 style={{ color: 'var(--white)', marginBottom: '8px' }}>
                  No tienes planes de alimentación guardados
                </h3>
                <p style={{ fontSize: '14px', color: 'var(--gray-400)', maxWidth: '380px', margin: '0 auto 18px', lineHeight: 1.45 }}>
                  Pídele a FitCoach en el chat una dieta personalizada (ej: «Plan de 2200 kcal para hipertrofia») y se guardará automáticamente aquí.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => navigateTo('coach')}
                    className="btn"
                    style={{ borderRadius: '999px', padding: '10px 20px', fontSize: '13px' }}
                  >
                    <Sparkles size={15} /> Hablar con FitCoach
                  </button>
                  <button
                    type="button"
                    onClick={refreshPlans}
                    disabled={plansLoading}
                    className="btn-secondary"
                    style={{
                      borderRadius: '999px',
                      padding: '10px 18px',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--card-border)',
                      color: 'var(--white)',
                      cursor: 'pointer'
                    }}
                  >
                    <RefreshCw size={14} className={plansLoading ? 'animate-spin' : ''} />
                    {plansLoading ? 'Buscando...' : 'Actualizar planes'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                {/* Selector Horizontal de Planes (si hay más de 1) */}
                {plans.length > 1 && (
                  <div style={{
                    display: 'flex',
                    gap: '6px',
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    scrollbarWidth: 'none',
                    paddingBottom: '4px',
                    marginBottom: '8px'
                  }}>
                    {plans.map(p => {
                      const isSel = (p.id === selectedPlanId || (!selectedPlanId && p === plans[0]))
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlanId(p.id)
                            const days = Object.keys(p.meals_by_day || {})
                            if (days.length > 0) setSelectedPlanDayKey(days[0])
                          }}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '999px',
                            fontSize: '12px',
                            fontWeight: isSel ? 700 : 500,
                            border: isSel ? '1px solid var(--gold)' : '1px solid var(--card-border)',
                            background: isSel ? 'rgba(var(--gold-rgb), 0.12)' : 'var(--surface-subtle)',
                            color: isSel ? 'var(--gold)' : 'var(--gray-400)',
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {p.name}
                        </button>
                      )
                    })}
                  </div>
                )}

                {(() => {
                  const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0]
                  if (!activePlan) return null
                  const dayKeys = Object.keys(activePlan.meals_by_day || {})
                  const currentDayKey = selectedPlanDayKey || dayKeys[0] || ''
                  const rawDayMeals = activePlan.meals_by_day?.[currentDayKey]
                  const currentMeals = normalizePlanMeals(rawDayMeals)

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {/* 1. Resumen Plano del Plan */}
                      <div className="dash-section" style={{ paddingTop: '8px' }}>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          marginBottom: '10px'
                        }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--white)', letterSpacing: '-0.2px' }}>
                                {activePlan.name}
                              </span>
                              <span style={{
                                fontSize: '9.5px',
                                fontWeight: 700,
                                color: 'var(--gold)',
                                background: 'var(--gold-tint)',
                                border: '1px solid var(--gold-border)',
                                padding: '1px 7px',
                                borderRadius: '999px',
                                textTransform: 'uppercase',
                                letterSpacing: '0.4px'
                              }}>
                                Plan Guía
                              </span>
                            </div>
                            {activePlan.description && (
                              <p style={{ fontSize: '11.5px', color: 'var(--gray-400)', marginTop: '2px', lineHeight: 1.3 }}>
                                {activePlan.description}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePlan(activePlan.id)}
                            className="action-icon danger"
                            title="Eliminar plan"
                            style={{ width: '30px', height: '30px', flexShrink: 0 }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        {/* Bento Targets Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: '6px',
                          background: 'var(--surface-subtle)',
                          border: '1px solid var(--card-border)',
                          padding: '8px 6px',
                          borderRadius: '12px',
                          textAlign: 'center'
                        }}>
                          <div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--gold)', fontVariantNumeric: 'tabular-nums' }}>
                              {activePlan.target_calories}
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)', fontWeight: 500 }}>kcal</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                              {activePlan.target_protein_g}g
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)', fontWeight: 500 }}>Proteína</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                              {activePlan.target_carbs_g}g
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)', fontWeight: 500 }}>Carbs</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                              {activePlan.target_fat_g}g
                            </div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)', fontWeight: 500 }}>Grasas</div>
                          </div>
                        </div>
                      </div>

                      {/* 2. Selector Compacto de Días del Plan */}
                      {dayKeys.length > 0 && (
                        <div style={{
                          display: 'flex',
                          gap: '6px',
                          overflowX: 'auto',
                          WebkitOverflowScrolling: 'touch',
                          scrollbarWidth: 'none',
                          padding: '2px 0 4px',
                        }}>
                          {dayKeys.map(dk => {
                            const isDayActive = dk === currentDayKey
                            return (
                              <button
                                key={dk}
                                type="button"
                                onClick={() => setSelectedPlanDayKey(dk)}
                                style={{
                                  padding: '6px 14px',
                                  fontSize: '12px',
                                  fontWeight: isDayActive ? 700 : 500,
                                  borderRadius: '999px',
                                  border: isDayActive ? '1px solid var(--gold)' : '1px solid var(--card-border)',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  transition: 'all 0.15s ease',
                                  background: isDayActive ? 'var(--gold)' : 'var(--surface-subtle)',
                                  color: isDayActive ? 'var(--btn-text)' : 'var(--gray-300)',
                                  boxShadow: isDayActive ? '0 2px 8px rgba(var(--gold-rgb), 0.25)' : 'none',
                                }}
                              >
                                {dk}
                              </button>
                            )
                          })}
                        </div>
                      )}

                      {/* 3. Lista Plana de Comidas del Día */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                        {currentMeals.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '24px 0' }}>
                            <p style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                              No hay detalles de comidas para este día.
                            </p>
                          </div>
                        ) : (
                          currentMeals.map((m, idx) => {
                            const rawName = typeof m.name === 'string' ? m.name.trim() : '';
                            const rawType = typeof m.meal_type === 'string' ? m.meal_type.trim() : '';
                            const isCategory = ['desayuno', 'almuerzo', 'comida', 'cena', 'snack', 'merienda'].includes(rawName.toLowerCase());
                            const categoryLabel = isCategory ? rawName : (rawType || `Comida ${idx + 1}`);
                            const toText = (v) => {
                              if (v == null) return ''
                              if (typeof v === 'string' || typeof v === 'number') return String(v)
                              if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(', ')
                              if (typeof v === 'object') return toText(v.name || v.food || v.description || '')
                              return ''
                            };
                            const foodTitle = toText(m.food_name) || toText(m.food) || toText(m.foods) || toText(m.description) || toText(m.title) || toText(m.menu) || toText(m.meal_name) || (!isCategory && rawName ? rawName : '') || `Comida de ${categoryLabel}`;

                            return (
                              <div
                                key={idx}
                                style={{
                                  padding: '14px 0',
                                  borderBottom: '1px solid var(--card-border)',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                  <span style={{
                                    fontSize: '10.5px',
                                    fontWeight: 700,
                                    color: 'var(--gold)',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.6px',
                                    background: 'rgba(var(--gold-rgb), 0.10)',
                                    padding: '2px 7px',
                                    borderRadius: '6px'
                                  }}>
                                    {categoryLabel}
                                  </span>
                                  <span style={{
                                    fontSize: '12.5px',
                                    fontWeight: 700,
                                    color: 'var(--white)',
                                    fontVariantNumeric: 'tabular-nums'
                                  }}>
                                    {m.calories} <span style={{ fontSize: '10.5px', color: 'var(--gray-400)', fontWeight: 500 }}>kcal</span>
                                  </span>
                                </div>
                                <p style={{
                                  fontSize: '13.5px',
                                  fontWeight: 600,
                                  color: 'var(--white)',
                                  margin: '6px 0 7px',
                                  lineHeight: 1.35
                                }}>
                                  {foodTitle}
                                </p>
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '11px',
                                  color: 'var(--gray-400)',
                                  fontVariantNumeric: 'tabular-nums'
                                }}>
                                  <span><strong style={{ color: 'var(--gray-200)' }}>{m.protein_g || m.protein || 0}g</strong> P</span>
                                  <span style={{ color: 'var(--gray-600)' }}>·</span>
                                  <span><strong style={{ color: 'var(--gray-200)' }}>{m.carbs_g || m.carbs || 0}g</strong> C</span>
                                  <span style={{ color: 'var(--gray-600)' }}>·</span>
                                  <span><strong style={{ color: 'var(--gray-200)' }}>{m.fat_g || m.fat || 0}g</strong> G</span>
                                </div>
                              </div>
                            )
                          })
                        )}
                      </div>

                      {/* 4. Botón Compacto para copiar comidas al diario */}
                      {currentMeals.length > 0 && (
                        <button
                          type="button"
                          onClick={handleLogPlanDayToDaily}
                          disabled={planActionLoading}
                          className="btn btn-full"
                          style={{
                            padding: '12px 18px',
                            borderRadius: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '13px',
                            fontWeight: 700,
                            marginTop: '4px'
                          }}
                        >
                          {planActionLoading ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}
                          Copiar comidas de {currentDayKey} a mi diario
                        </button>
                      )}
                    </div>
                  )
                })()}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Date navigation minimalista */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--card-border)' }}>
          <button onClick={() => changeDate(-1)} className="icon-btn" style={{ borderRadius: '999px' }}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--white)', textTransform: 'capitalize', margin: 0 }}>
            {dateLabel}
          </p>
          <button onClick={() => changeDate(1)} className="icon-btn" style={{ borderRadius: '999px' }}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="loading">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : (
          <div>

            {/* SINCRONIZACIÓN ENTRENO-NUTRICIÓN DINÁMICA */}
            <div className="dash-section" style={{ paddingTop: '8px' }}>
              <div style={{
                padding: '4px 0 4px 10px',
                borderLeft: workoutSyncData.trained ? '2px solid var(--green)' : '2px solid var(--gold)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '200px', flexWrap: 'wrap' }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                    fontSize: '10.5px', fontWeight: 800,
                    letterSpacing: '0.5px', textTransform: 'uppercase',
                    color: workoutSyncData.trained ? 'var(--green)' : 'var(--gray-400)',
                  }}>
                    <Zap size={11} />
                    {workoutSyncData.trained ? 'Día de Entreno' : 'Día Basal'}
                  </span>
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--white)' }}>
                    {workoutSyncData.trained
                      ? `+${workoutSyncData.extraCalories} kcal peri-entreno (+${workoutSyncData.extraProtein}g P)`
                      : 'Meta calórica de descanso y recuperación'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {workoutSyncData.trained ? (
                    <button
                      type="button"
                      onClick={() => setDynamicSyncEnabled(prev => !prev)}
                      className="quick-pill"
                      style={{
                        padding: '4px 10px', fontSize: '11px',
                        background: dynamicSyncEnabled ? 'var(--gold)' : 'var(--surface-subtle)',
                        color: dynamicSyncEnabled ? 'var(--btn-text)' : 'var(--gray-300)',
                        fontWeight: 700
                      }}
                    >
                      {dynamicSyncEnabled ? '✓ Dinámica Activa' : 'Activar Dinámica'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigateTo('coach')}
                      style={{
                        background: 'none', border: 'none', color: 'var(--gold)',
                        fontSize: '11.5px', fontWeight: 700, cursor: 'pointer',
                        display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0
                      }}
                    >
                      <Sparkles size={12} /> Sugerencia FitCoach
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* BENTO UNIFICADO: OBJETIVOS & PROGRESO DE MACROS DEL DÍA */}
            <div className="dash-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div className="card-title" style={{ marginBottom: 0 }}>
                  <Target className="w-5 h-5" style={{ color: 'var(--gold)' }} />
                  <span>Balance calórico y macros</span>
                </div>
                <button
                  onClick={() => setEditingGoals(!editingGoals)}
                  className="action-icon"
                  title={editingGoals ? 'Cancelar' : 'Editar objetivos base'}
                >
                  {editingGoals ? <X className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
                </button>
              </div>

              {editingGoals ? (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '16px' }}>
                    {[
                      { key: 'calories_goal', label: 'Calorías Base (kcal)' },
                      { key: 'protein_goal', label: 'Proteínas Base (g)' },
                      { key: 'carbs_goal', label: 'Carbohidratos Base (g)' },
                      { key: 'fat_goal', label: 'Grasas Base (g)' },
                    ].map(({ key, label }) => (
                      <div key={key}>
                        <label className="label">{label}</label>
                        <input
                          type="number"
                          value={goals[key]}
                          onChange={(e) => setGoals({ ...goals, [key]: parseInt(e.target.value) || 0 })}
                          className="input"
                        />
                      </div>
                    ))}
                  </div>
                  <button onClick={saveGoals} disabled={goalsLoading} className="btn btn-full">
                    {goalsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    Guardar Objetivos Base
                  </button>
                </div>
              ) : (
                <div>
                  {/* Resumen Principal de Calorías */}
                  {(() => {
                    const calPct = Math.min(100, Math.round((consumedStats.calories / Math.max(1, effectiveGoals.calories)) * 100))
                    const remainingCal = Math.max(0, effectiveGoals.calories - consumedStats.calories)
                    return (
                      <div style={{
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        padding: '16px',
                        marginBottom: '14px'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                          <div>
                            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                              Energía consumida hoy
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px' }}>
                              <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '32px', color: 'var(--gold)', lineHeight: 1, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.5px' }}>
                                {consumedStats.calories}
                              </span>
                              <span style={{ fontSize: '13px', color: 'var(--gray-400)', fontWeight: 600 }}>
                                / {effectiveGoals.calories} kcal {applyBonus ? `(incluye +${workoutSyncData.extraCalories} entreno)` : ''}
                              </span>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: remainingCal > 0 ? 'var(--white)' : 'var(--green)' }}>
                              {remainingCal > 0 ? `${remainingCal} kcal restantes` : 'Meta alcanzada ✓'}
                            </span>
                            <div style={{ fontSize: '11px', color: 'var(--gray-400)' }}>{calPct}% completado</div>
                          </div>
                        </div>
                        <div style={{ height: '7px', background: 'var(--gray-800)', borderRadius: '999px', overflow: 'hidden' }}>
                          <div style={{ width: `${calPct}%`, height: '100%', background: 'var(--gold)', borderRadius: '999px', transition: 'width 0.3s ease' }} />
                        </div>
                      </div>
                    )
                  })()}

                  {/* 3 Tarjetas de Macronutrientes */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                    {[
                      { key: 'protein', label: 'Proteína', current: consumedStats.protein, goal: effectiveGoals.protein, bonus: applyBonus ? workoutSyncData.extraProtein : 0, color: 'var(--gold)' },
                      { key: 'carbs', label: 'Carbs', current: consumedStats.carbs, goal: effectiveGoals.carbs, bonus: applyBonus ? workoutSyncData.extraCarbs : 0, color: '#4a9d5c' },
                      { key: 'fat', label: 'Grasas', current: consumedStats.fat, goal: effectiveGoals.fat, bonus: 0, color: '#a78bfa' },
                    ].map(m => {
                      const pct = Math.min(100, Math.round((m.current / Math.max(1, m.goal)) * 100))
                      return (
                        <div key={m.key} style={{
                          background: 'var(--surface-subtle)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '12px 10px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-300)', textTransform: 'uppercase' }}>{m.label}</span>
                            <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)' }}>{pct}%</span>
                          </div>
                          <div style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '18px', color: 'var(--white)', lineHeight: 1.1, marginBottom: '6px', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.3px' }}>
                            {m.current}g <span style={{ fontSize: '11px', fontFamily: 'var(--font-body)', color: 'var(--gray-400)', fontWeight: 500 }}>/ {m.goal}g</span>
                          </div>
                          <div style={{ height: '4px', background: 'var(--gray-800)', borderRadius: '999px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: m.color, borderRadius: '999px', transition: 'width 0.3s ease' }} />
                          </div>
                          {m.bonus > 0 && (
                            <div style={{ fontSize: '9px', color: 'var(--gold)', fontWeight: 700, marginTop: '5px' }}>
                              +{m.bonus}g por entreno
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Gráfico de macros */}
            {macroChartData.length > 0 && (
              <div className="dash-section">
                <div className="card-title">
                  <Target className="w-5 h-5" />
                  Distribución de macros
                </div>
                <div style={{ height: '200px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <RePieChart>
                      <Pie
                        data={macroChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {macroChartData.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [`${Math.round(value)}g`]}
                        contentStyle={{ backgroundColor: 'var(--gray-800)', border: '1px solid var(--gray-700)', borderRadius: '8px', color: 'var(--white)' }}
                      />
                    </RePieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '24px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {macroChartData.map((item) => (
                    <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: item.color }} />
                      <span style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                        {item.name}: {Math.round(item.value)}g
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Comidas del día */}
            <div className="dash-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <h2 style={{ color: 'var(--white)', margin: 0 }}>
                  Comidas del día
                </h2>
                <button onClick={() => { setEditingMealId(null); setSelectedFoods([]); setShowAddModal(true) }} className="btn btn-sm" style={{ borderRadius: '999px' }}>
                  <Plus className="w-4 h-4" />
                  Agregar
                </button>
              </div>

              <div className="dash-split-grid">
                {mealsByType.map((type) => (
                  <div key={type.id} style={{ padding: '16px 0', borderBottom: '1px solid var(--card-border)' }}>
                    <div className="card-title" style={{ marginBottom: '10px' }}>
                      <span style={{ fontSize: '18px' }}>{type.icon}</span>
                      {type.name}
                      <span style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--gray-400)', fontFamily: 'var(--font)', letterSpacing: 0, fontWeight: 400 }}>
                        {type.meals.length} {type.meals.length === 1 ? 'comida' : 'comidas'}
                      </span>
                    </div>

                    {type.meals.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)', fontSize: '14px', padding: '4px 0' }}>
                        Sin comidas registradas
                      </p>
                    ) : (
                      <div>
                        {type.meals.map((meal) => (
                          <div key={meal.id} style={{ padding: '10px 0 10px 10px', borderLeft: '2px solid var(--gold)', marginBottom: '10px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                {meal.foods && meal.foods.length > 0 ? (
                                  meal.foods.map((food, idx) => (
                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', paddingBottom: '4px' }}>
                                      <span style={{ fontSize: '13px', color: 'var(--white)', fontWeight: 500 }}>
                                        {food.food?.name || 'Alimento'} <span style={{ color: 'var(--gray-400)' }}>({food.quantity_grams}g)</span>
                                      </span>
                                      <span style={{ fontSize: '13px', color: 'var(--gray-400)', flexShrink: 0 }}>
                                        {Math.round(food.calories)} kcal
                                      </span>
                                    </div>
                                  ))
                                ) : (
                                  <div style={{ fontSize: '13px', color: 'var(--white)', fontWeight: 600, paddingBottom: '4px' }}>
                                    {(() => {
                                      const rawNote = (meal.notes || '').replace(/^Plan:\s*/i, '').trim();
                                      if (rawNote && rawNote !== '()' && rawNote !== '(1 porción)') {
                                        return rawNote;
                                      }
                                      const typeLabel = (meal.meal_type || type.name || 'Comida').toUpperCase();
                                      return `${typeLabel} - Registrado del plan`;
                                    })()}
                                  </div>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: '4px', marginLeft: '8px', flexShrink: 0 }}>
                                {meal.foods && meal.foods.length > 0 && (
                                  <button
                                    onClick={() => openEditMeal(meal)}
                                    className="action-icon"
                                    title="Editar comida"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => deleteMeal(meal.id)}
                                  className="action-icon delete"
                                  title="Eliminar comida"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '6px', fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                              <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{Math.round(meal.total_calories)} kcal</span>
                              <span>P: {Math.round(meal.total_protein)}g</span>
                              <span>C: {Math.round(meal.total_carbs)}g</span>
                              <span>G: {Math.round(meal.total_fat)}g</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

          {/* Historial semanal */}
          <div className="dash-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div className="card-title" style={{ marginBottom: 0 }}>
                <Calendar className="w-5 h-5" />
                Historial semanal
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button onClick={() => setHistoryWeekOffset(p => p - 1)} className="icon-btn">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span style={{ fontSize: '12px', color: 'var(--gray-400)', fontFamily: 'var(--font-body)', fontWeight: 600, letterSpacing: '-0.2px', minWidth: '80px', textAlign: 'center' }}>
                  {historyWeekOffset === 0 ? 'Esta semana' : `${Math.abs(historyWeekOffset)}s ${historyWeekOffset < 0 ? 'atrás' : 'adelante'}`}
                </span>
                <button onClick={() => setHistoryWeekOffset(p => p + 1)} className="icon-btn">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {historyLoading ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gold)', margin: '0 auto' }} />
              </div>
            ) : !historyStats || !Array.isArray(historyStats.daily_stats) || historyStats.daily_stats.every(d => !(d.meals_count ?? d.meal_count)) ? (
              <p style={{ color: 'var(--gray-500)', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>
                Sin comidas registradas esta semana
              </p>
            ) : (
              <div>
                {historyStats.daily_stats.filter(d => (d.meals_count ?? d.meal_count) > 0).map((day) => {
                  day = { ...day, meals_count: day.meals_count ?? day.meal_count ?? 0 }
                  const dayDate = new Date(day.date + 'T12:00:00')
                  const dayLabel = dayDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })
                  const isToday = new Date().toDateString() === dayDate.toDateString()
                  const isSelected = formatDate(selectedDate) === day.date
                  const goalMet = goals.calories_goal > 0 && day.total_calories >= goals.calories_goal * 0.9
                  return (
                    <div
                      key={day.date}
                      onClick={() => setSelectedDate(dayDate)}
                      style={{
                        display: 'flex', alignItems: 'center',
                        padding: '12px 8px', borderBottom: '1px solid var(--gray-800)',
                        cursor: 'pointer', borderRadius: 'var(--radius-sm)',
                        background: isSelected ? 'rgba(var(--gold-rgb), 0.06)' : 'transparent',
                        transition: 'background 150ms'
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '14px', color: 'var(--white)', fontWeight: 500, textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {dayLabel}
                          {isToday && <span style={{ fontSize: '10px', background: 'var(--gold)', color: 'var(--black)', padding: '1px 6px', borderRadius: '8px', fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: '0.2px' }}>HOY</span>}
                        </p>
                        <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '2px' }}>
                          {day.meals_count} {day.meals_count === 1 ? 'comida' : 'comidas'} · P:{Math.round(day.total_protein)}g C:{Math.round(day.total_carbs)}g G:{Math.round(day.total_fat)}g
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '18px', color: goalMet ? 'var(--gold)' : 'var(--white)', letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
                          {Math.round(day.total_calories)}
                        </p>
                        <p style={{ fontSize: '11px', color: 'var(--gray-500)' }}>kcal</p>
                      </div>
                    </div>
                  )
                })}

                <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--gray-700)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>Promedio semanal</span>
                  <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '15px', color: 'var(--gold)', letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums' }}>
                    {Math.round(historyStats.average_calories || 0)} kcal/día
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Peso corporal */}
          <div className="dash-section no-border">
            <div className="card-title" style={{ marginBottom: '16px' }}>
              <Scale className="w-5 h-5" />
              Peso corporal
            </div>

            {weightHistoryLoading ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gold)', margin: '0 auto' }} />
              </div>
            ) : weightHistory.length === 0 ? (
              <p style={{ color: 'var(--gray-500)', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>
                Sin registros — usa el ícono <Scale style={{ display: 'inline', width: '13px', height: '13px' }} /> arriba para registrar tu peso
              </p>
            ) : (
              <div>
                {[...weightHistory].sort((a, b) => new Date(b.date + 'T12:00:00') - new Date(a.date + 'T12:00:00') || (b.id - a.id)).map((w, i, arr) => {
                  const prev = arr[i + 1]
                  const diff = prev ? +(w.weight_kg - prev.weight_kg).toFixed(1) : null
                  const wDate = new Date(w.date + 'T12:00:00')
                  return (
                    <div key={w.id} style={{ display: 'flex', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--gray-800)' }}>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '13px', color: i === 0 ? 'var(--white)' : 'var(--gray-400)', textTransform: 'capitalize' }}>
                          {wDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
                          {i === 0 && <span style={{ marginLeft: '8px', fontSize: '10px', background: 'var(--gold)', color: 'var(--black)', padding: '1px 6px', borderRadius: '8px', fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: '0.2px' }}>ACTUAL</span>}
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {diff !== null && (
                          <span style={{ fontSize: '12px', color: diff === 0 ? 'var(--gray-600)' : diff > 0 ? '#e57373' : '#81c784' }}>
                            {diff > 0 ? '+' : ''}{diff}
                          </span>
                        )}
                        <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '16px', color: i === 0 ? 'var(--gold)' : 'var(--white)', letterSpacing: '-0.3px', fontVariantNumeric: 'tabular-nums', minWidth: '64px', textAlign: 'right' }}>
                          {w.weight_kg} kg
                        </span>
                        <button onClick={() => deleteWeight(w.id)} className="action-icon delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          </div>
        )}
        </>
        )}
      </main>
      </PullToRefresh>

      {/* Modal: Agregar comida */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingMealId ? 'Editar comida' : 'Agregar comida'}</h2>
              <button
                onClick={closeMealModal}
                className="icon-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div style={{ maxHeight: '65vh', overflowY: 'auto' }}>
              {/* Tipo de comida */}
              <div style={{ marginBottom: '20px' }}>
                <label className="label">Tipo de comida</label>
                <div className="tabs" style={{ marginBottom: 0 }}>
                  {MEAL_TYPES.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => setSelectedMealType(type.id)}
                      className={`tab ${selectedMealType === type.id ? 'active' : ''}`}
                    >
                      {type.icon} {type.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Alimentos seleccionados */}
              {selectedFoods.length > 0 && (
                <div style={{ background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)', padding: '16px', marginBottom: '16px' }}>
                  <p style={{ fontSize: '13px', color: 'var(--gray-400)', fontWeight: 500, marginBottom: '12px' }}>
                    Alimentos seleccionados
                  </p>
                  {selectedFoods.map((food, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--gray-700)' }}>
                      <div>
                        <p style={{ fontSize: '15px', color: 'var(--white)' }}>{food.food.name}</p>
                        <p style={{ fontSize: '13px', color: 'var(--gray-400)' }}>{food.quantity_grams}g — {food.calories} kcal</p>
                      </div>
                      <button onClick={() => removeFoodFromSelection(idx)} className="action-icon delete">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <p style={{ fontSize: '14px', color: 'var(--gold)', marginTop: '12px', fontWeight: 500 }}>
                    Total: {Math.round(selectedFoods.reduce((s, f) => s + f.calories, 0))} kcal
                  </p>
                </div>
              )}

              {/* Botón agregar alimento */}
              <button
                onClick={() => setShowFoodSelector(true)}
                style={{ width: '100%', minHeight: '44px', padding: '14px', border: '1px dashed var(--gray-600)', borderRadius: 'var(--radius-sm)', background: 'transparent', color: 'var(--gray-400)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'all 200ms', fontSize: '14px' }}
                onMouseEnter={e => { e.target.style.borderColor = 'var(--gold)'; e.target.style.color = 'var(--gold)' }}
                onMouseLeave={e => { e.target.style.borderColor = 'var(--gray-600)'; e.target.style.color = 'var(--gray-400)' }}
              >
                <Plus className="w-5 h-5" />
                Seleccionar alimento
              </button>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '20px', paddingTop: '20px', borderTop: '1px solid var(--gray-800)' }}>
              <button
                onClick={closeMealModal}
                className="btn btn-secondary"
                style={{ flex: 1 }}
              >
                Cancelar
              </button>
              <button
                onClick={saveMeal}
                disabled={selectedFoods.length === 0 || saving}
                className="btn"
                style={{ flex: 1 }}
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : editingMealId ? <Save className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                Guardar comida
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Selector de alimentos */}
      {showFoodSelector && (
        <div className="modal-overlay" style={{ zIndex: 1300 }}>
          <div className="modal" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Seleccionar alimento</h2>
              <button onClick={() => setShowFoodSelector(false)} className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Buscador */}
            <div style={{ position: 'relative', marginBottom: '8px' }}>
              <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-500)', width: '16px', height: '16px' }} />
              <input
                type="text"
                placeholder="Buscar alimento (local + USDA)..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); searchFoods(e.target.value) }}
                className="input"
                style={{ paddingLeft: '40px', paddingRight: '40px' }}
              />
              {searchingUSDA && (
                <Loader2 style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gold)', width: '16px', height: '16px' }} className="animate-spin" />
              )}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--gray-500)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Database className="w-3 h-3" /> Base local
              {usdaAvailable
                ? <><span style={{ margin: '0 4px' }}>+</span><Globe className="w-3 h-3" /> USDA (600k+ alimentos)</>
                : searchTerm.length >= 2 && (
                  <span style={{ marginLeft: '4px', color: 'var(--gray-600)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    · <Globe className="w-3 h-3" style={{ opacity: 0.4 }} /> USDA no disponible
                  </span>
                )
              }
            </p>

            {/* Filtros de categoría */}
            <div className="tabs" style={{ paddingBottom: '8px', marginBottom: '8px' }}>
              <button onClick={() => setSelectedCategory(null)} className={`tab tab-sm ${selectedCategory === null ? 'active' : ''}`}>
                Todos
              </button>
              {FOOD_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`tab tab-sm ${selectedCategory === cat.id ? 'active' : ''}`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Lista de alimentos */}
            <div style={{ maxHeight: '45vh', overflowY: 'auto' }}>
              {filteredFoods.length === 0 && usdaResults.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--gray-500)', padding: '32px 0' }}>
                  No se encontraron alimentos
                </p>
              ) : (
                <>
                  {filteredFoods.map((food) => (
                    <FoodQuantitySelector key={food.id} food={food} onSelect={addFoodToSelection} />
                  ))}

                  {usdaResults.length > 0 && (
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--gray-700)' }}>
                      <p style={{ fontSize: '13px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', fontWeight: 500 }}>
                        <Globe className="w-3.5 h-3.5" /> Resultados USDA — toca para importar
                      </p>
                      {usdaResults.map((food) => (
                        <USDAFoodItem key={food.fdc_id} food={food} onImport={importUSDAFood} onSelect={addFoodToSelection} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Registrar peso */}
      {showWeightModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: '380px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Registrar peso</h2>
              <button onClick={() => setShowWeightModal(false)} className="icon-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label className="label">Peso (kg)</label>
              <input
                type="number"
                step="0.1"
                value={newWeight}
                onChange={(e) => setNewWeight(e.target.value)}
                className="input"
                placeholder="Ej: 75.5"
              />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => setShowWeightModal(false)} className="btn btn-secondary" style={{ flex: 1 }}>
                Cancelar
              </button>
              <button onClick={saveWeight} disabled={!newWeight} className="btn" style={{ flex: 1 }}>
                <Scale className="w-5 h-5" />
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FoodQuantitySelector({ food, onSelect }) {
  const [quantity, setQuantity] = useState(100)

  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid var(--gray-800)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <div>
          <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--white)' }}>{food.name}</p>
          <p style={{ fontSize: '12px', color: 'var(--gray-400)' }}>
            {food.calories_per_100g} kcal/100{food.serving_unit} · P:{food.protein_per_100g}g C:{food.carbs_per_100g}g G:{food.fat_per_100g}g
          </p>
        </div>
        <span style={{ fontSize: '11px', background: 'var(--gray-800)', color: 'var(--gray-400)', padding: '2px 8px', borderRadius: '10px', alignSelf: 'flex-start' }}>
          {food.category}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={() => setQuantity(Math.max(10, quantity - 10))}
          style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-700)', background: 'var(--gray-800)', color: 'var(--white)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >-</button>
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
          style={{ width: '60px', textAlign: 'center', padding: '4px 8px', border: '1px solid var(--gray-700)', borderRadius: 'var(--radius-sm)', background: 'var(--gray-800)', color: 'var(--white)', fontSize: '14px' }}
        />
        <span style={{ fontSize: '13px', color: 'var(--gray-400)' }}>g</span>
        <button
          onClick={() => setQuantity(quantity + 10)}
          style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-700)', background: 'var(--gray-800)', color: 'var(--white)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >+</button>
        <button
          onClick={() => onSelect(food, quantity)}
          className="btn btn-sm"
          style={{ marginLeft: 'auto' }}
        >
          Agregar ({Math.round(food.calories_per_100g * quantity / 100)} kcal)
        </button>
      </div>
    </div>
  )
}

function USDAFoodItem({ food, onImport, onSelect }) {
  const [importing, setImporting] = useState(false)
  const [quantity, setQuantity] = useState(100)

  const handleImport = async () => {
    setImporting(true)
    const imported = await onImport(food)
    if (imported) onSelect(imported, quantity)
    setImporting(false)
  }

  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid var(--gray-800)', opacity: importing ? 0.6 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <div>
          <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--white)' }}>{food.name}</p>
          {food.brand && <p style={{ fontSize: '11px', color: 'var(--gray-500)' }}>{food.brand}</p>}
          <p style={{ fontSize: '12px', color: 'var(--gray-400)' }}>
            {Math.round(food.calories_per_100g)} kcal/100g · P:{Math.round(food.protein_per_100g)}g C:{Math.round(food.carbs_per_100g)}g G:{Math.round(food.fat_per_100g)}g
          </p>
        </div>
        <span style={{ fontSize: '11px', background: 'rgba(var(--gold-rgb), 0.1)', color: 'var(--gold)', padding: '2px 8px', borderRadius: '10px', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Globe className="w-3 h-3" /> USDA
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={() => setQuantity(Math.max(10, quantity - 10))}
          style={{ width: '28px', height: '28px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-700)', background: 'var(--gray-800)', color: 'var(--white)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >-</button>
        <input
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
          style={{ width: '60px', textAlign: 'center', padding: '4px 8px', border: '1px solid var(--gray-700)', borderRadius: 'var(--radius-sm)', background: 'var(--gray-800)', color: 'var(--white)', fontSize: '14px' }}
        />
        <span style={{ fontSize: '13px', color: 'var(--gray-400)' }}>g</span>
        <button
          onClick={handleImport}
          disabled={importing}
          className="btn btn-sm"
          style={{ marginLeft: 'auto' }}
        >
          {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Importar y usar
        </button>
      </div>
    </div>
  )
}
