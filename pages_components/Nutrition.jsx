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
  Sparkles, CheckCircle2, Copy, Utensils
} from 'lucide-react'
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import { cacheSet, cacheGet } from '@/services/dataCache'

export default function Nutrition({ navigateTo, onLogout, initialTab }) {
  const { user } = useAuth()
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [meals, setMeals] = useState(() => cacheGet('meals_' + formatDate(new Date())) || [])
  const [dailyStats, setDailyStats] = useState(() => cacheGet('nutrition_stats_' + formatDate(new Date())) || null)
  const [foods, setFoods] = useState(() => cacheGet('foods') || [])
  const [goals, setGoals] = useState(() => cacheGet('nutrition_goals') || { calories_goal: 2000, protein_goal: 150, carbs_goal: 250, fat_goal: 65 })
  const [goalsProgress, setGoalsProgress] = useState(() => cacheGet('nutrition_progress_' + formatDate(new Date())) || null)
  const [plans, setPlans] = useState(() => cacheGet('nutrition_plans') || [])
  const [loading, setLoading] = useState(() => {
    const todayStr = formatDate(new Date())
    return !(cacheGet('meals_' + todayStr) || cacheGet('nutrition_stats_' + todayStr))
  })
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedMealType, setSelectedMealType] = useState('desayuno')
  const [selectedFoods, setSelectedFoods] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [saving, setSaving] = useState(false)

  const [activeMainTab, setActiveMainTab] = useState(initialTab || 'diary') // 'diary' | 'plans'
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [selectedPlanDayKey, setSelectedPlanDayKey] = useState('')
  const [planActionLoading, setPlanActionLoading] = useState(false)
  const [planSuccessMsg, setPlanSuccessMsg] = useState('')

  useEffect(() => {
    if (initialTab) {
      setActiveMainTab(initialTab)
    }
  }, [initialTab])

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

    if (cm) setMeals(cm)
    if (cs) setDailyStats(cs)
    if (cf) setFoods(cf)
    if (cg) setGoals(cg)
    if (cp) setGoalsProgress(cp)
    if (cplans) setPlans(cplans)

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

      const [mealsData, statsData, foodsData, goalsData, progressData, plansData] = await Promise.all([
        mealService.getByDate(dateStr),
        nutritionStatsService.getDailyStats(dateStr),
        fetchFoodsPromise,
        nutritionGoalsService.getGoals().catch(() => cg || { calories_goal: 2000, protein_goal: 150, carbs_goal: 250, fat_goal: 65 }),
        nutritionGoalsService.getGoalsProgress(dateStr).catch(() => cp || null),
        fetchPlansPromise
      ])
      setMeals(mealsData)
      setDailyStats(statsData)
      setFoods(foodsData)
      setGoals(goalsData)
      setGoalsProgress(progressData)
      const validPlans = Array.isArray(plansData) ? plansData : []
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

  const changeDate = (days) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + days)
    setSelectedDate(d)
  }

  const handleLogPlanDayToDaily = async () => {
    const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0]
    if (!activePlan || !selectedPlanDayKey) return
    const dayMeals = activePlan.meals_by_day?.[selectedPlanDayKey] || []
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
      await mealService.create({
        date: formatDate(selectedDate),
        meal_type: selectedMealType,
        notes: '',
        foods: selectedFoods.map(f => ({ food_id: f.food_id, quantity_grams: f.quantity_grams }))
      })
      await loadData()
      setSelectedFoods([])
      setShowAddModal(false)
      setSearchTerm('')
    } catch (error) {
      if (error.queued) {
        setSelectedFoods([])
        setShowAddModal(false)
        setSearchTerm('')
      } else {
        alert('Error al guardar la comida')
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
    if (!newWeight || isNaN(newWeight)) return
    try {
      await bodyWeightService.create({ date: formatDate(new Date()), weight_kg: parseFloat(newWeight), notes: '' })
      setShowWeightModal(false)
      setNewWeight('')
      await loadWeightHistory()
    } catch (error) {
      if (error.queued) {
        setShowWeightModal(false)
        setNewWeight('')
      } else {
        console.error('Error saving weight:', error)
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
    { name: 'Grasas', value: dailyStats.total_fat, color: '#8a7048' },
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

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="app-header-brand">
          <button onClick={() => navigateTo('dashboard')} className="icon-btn">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Apple className="w-8 h-8" style={{ color: 'var(--gold)' }} />
          <span className="app-logo-text">FITWORK</span>
        </div>
        <div className="app-header-actions">
          <button onClick={() => setShowWeightModal(true)} className="icon-btn" title="Registrar peso">
            <Scale className="w-5 h-5" />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title="Cambiar tema">
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button onClick={() => navigateTo('profile')} className="app-user-chip" style={{ cursor: 'pointer', border: 'none' }} title="Mi perfil">
            <User className="w-4 h-4" />
            <span>{user?.username}</span>
          </button>
          <button onClick={onLogout} className="icon-btn danger" title="Cerrar sesión">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <PullToRefresh onRefresh={loadData}>
      <main className="main-container">
        {/* Page header */}
        <div style={{ marginBottom: '20px' }}>
          <h1 className="page-title">NUTRICIÓN</h1>
          <p className="page-subtitle">Seguimiento diario y planes de alimentación IA</p>
        </div>

        {/* Main Tab Switcher */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
          <button
            type="button"
            onClick={() => setActiveMainTab('diary')}
            style={{
              flex: 1, padding: '11px 14px', fontSize: '13px', fontWeight: 600,
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-700)',
              cursor: 'pointer', transition: 'all 0.2s ease',
              background: activeMainTab === 'diary' ? 'var(--gold)' : 'var(--gray-800)',
              color: activeMainTab === 'diary' ? '#000' : 'var(--white)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
            }}
          >
            <Utensils size={15} /> Diario de Comidas
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('plans')}
            style={{
              flex: 1, padding: '11px 14px', fontSize: '13px', fontWeight: 600,
              borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-700)',
              cursor: 'pointer', transition: 'all 0.2s ease',
              background: activeMainTab === 'plans' ? 'var(--gold)' : 'var(--gray-800)',
              color: activeMainTab === 'plans' ? '#000' : 'var(--white)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
            }}
          >
            <Sparkles size={15} /> Planes de Dieta IA ({plans.length})
          </button>
        </div>

        {activeMainTab === 'plans' ? (
          <div className="space-y-6">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', letterSpacing: '1px', color: 'var(--white)' }}>
                  MIS PLANES NUTRICIONALES
                </h2>
                <p style={{ fontSize: '12px', color: 'var(--gray-400)' }}>
                  Guías de alimentación personalizadas por FitCoach
                </p>
              </div>
              <button
                onClick={() => navigateTo('coach')}
                className="btn btn-gold"
                style={{ padding: '8px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <Sparkles size={14} /> Pedir plan a FitCoach
              </button>
            </div>

            {planSuccessMsg && (
              <div style={{ padding: '12px 16px', background: 'rgba(39,174,96,0.15)', border: '1px solid var(--green)', borderRadius: 'var(--radius-sm)', color: 'var(--green)', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} /> {planSuccessMsg}
              </div>
            )}

            {plans.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
                <Utensils size={40} style={{ color: 'var(--gold)', margin: '0 auto 16px', opacity: 0.8 }} />
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--white)', marginBottom: '8px' }}>
                  No tienes ningún plan de alimentación guardado
                </h3>
                <p style={{ fontSize: '13px', color: 'var(--gray-400)', maxWidth: '420px', margin: '0 auto 20px' }}>
                  Pídele a FitCoach en el chat una dieta personalizada (ej: <i>"Genera un plan de 2200 kcal para ganar masa muscular en días A/B"</i>) y se guardará automáticamente aquí.
                </p>
                <button onClick={() => navigateTo('coach')} className="btn btn-gold">
                  <Sparkles size={16} /> Hablar con FitCoach
                </button>
              </div>
            ) : (
              <div>
                {/* Selector de Plan */}
                {plans.length > 1 && (
                  <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '16px', WebkitOverflowScrolling: 'touch' }}>
                    {plans.map(p => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPlanId(p.id)
                          const days = Object.keys(p.meals_by_day || {})
                          if (days.length > 0) setSelectedPlanDayKey(days[0])
                        }}
                        style={{
                          padding: '8px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 600,
                          border: (p.id === selectedPlanId || (!selectedPlanId && p === plans[0])) ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
                          background: (p.id === selectedPlanId || (!selectedPlanId && p === plans[0])) ? 'rgba(200,169,110,0.15)' : 'var(--gray-800)',
                          color: (p.id === selectedPlanId || (!selectedPlanId && p === plans[0])) ? 'var(--gold)' : 'var(--gray-300)',
                          whiteSpace: 'nowrap', flexShrink: 0, cursor: 'pointer'
                        }}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                )}

                {(() => {
                  const activePlan = plans.find(p => p.id === selectedPlanId) || plans[0]
                  if (!activePlan) return null
                  const dayKeys = Object.keys(activePlan.meals_by_day || {})
                  const currentDayKey = selectedPlanDayKey || dayKeys[0] || ''
                  const currentMeals = activePlan.meals_by_day?.[currentDayKey] || []

                  return (
                    <div className="space-y-4">
                      {/* 1. Tarjeta Resumen del Plan */}
                      <div className="card space-y-4">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--gray-800)', paddingBottom: '12px' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--white)' }}>{activePlan.name}</span>
                              <span style={{ fontSize: '10px', fontWeight: 700, color: '#000', background: 'var(--gold)', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>Plan Guía</span>
                            </div>
                            {activePlan.description && (
                              <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '2px' }}>{activePlan.description}</p>
                            )}
                          </div>
                          <button onClick={() => handleDeletePlan(activePlan.id)} className="action-icon danger" title="Eliminar plan">
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Targets del Plan */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', background: 'var(--gray-800)', padding: '12px 10px', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--gold)' }}>{activePlan.target_calories}</div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)' }}>kcal</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--white)' }}>{activePlan.target_protein_g}g</div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)' }}>Proteína</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--white)' }}>{activePlan.target_carbs_g}g</div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)' }}>Carbs</div>
                          </div>
                          <div>
                            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--white)' }}>{activePlan.target_fat_g}g</div>
                            <div style={{ fontSize: '10px', color: 'var(--gray-400)' }}>Grasas</div>
                          </div>
                        </div>
                      </div>

                      {/* 2. Selector Independiente de Días del Plan */}
                      {dayKeys.length > 0 && (
                        <div style={{ margin: '8px 0 4px' }}>
                          <div style={{
                            display: 'flex',
                            gap: '8px',
                            overflowX: 'auto',
                            WebkitOverflowScrolling: 'touch',
                            padding: '4px 2px 8px',
                            scrollbarWidth: 'none',
                          }}>
                            {dayKeys.map(dk => (
                              <button
                                key={dk}
                                onClick={() => setSelectedPlanDayKey(dk)}
                                style={{
                                  padding: '8px 18px', fontSize: '13px', fontWeight: 700, borderRadius: '20px',
                                  border: dk === currentDayKey ? '1px solid var(--gold)' : '1px solid var(--gray-700)',
                                  cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
                                  transition: 'all 0.2s ease',
                                  background: dk === currentDayKey ? 'var(--gold)' : 'var(--gray-800)',
                                  color: dk === currentDayKey ? '#000' : 'var(--gray-300)',
                                  boxShadow: dk === currentDayKey ? '0 2px 10px rgba(200,169,110,0.3)' : 'none'
                                }}
                              >
                                {dk}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 3. Lista de Comidas del Día */}
                      <div className="space-y-3">
                        {currentMeals.length === 0 ? (
                          <div className="card" style={{ textAlign: 'center', padding: '24px' }}>
                            <p style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                              No hay detalles de comidas para este día.
                            </p>
                          </div>
                        ) : (
                          currentMeals.map((m, idx) => {
                            const rawName = String(m.name || '').trim();
                            const rawType = String(m.meal_type || '').trim();
                            const isCategory = ['desayuno', 'almuerzo', 'comida', 'cena', 'snack', 'merienda'].includes(rawName.toLowerCase());
                            const categoryLabel = isCategory ? rawName : (rawType || `Comida ${idx + 1}`);
                            const foodTitle = m.food_name || m.food || m.description || m.title || m.menu || m.meal_name || (!isCategory && rawName ? rawName : '') || `Comida de ${categoryLabel}`;

                            return (
                              <div key={idx} className="card" style={{ padding: '16px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '1px', background: 'rgba(200,169,110,0.12)', padding: '3px 8px', borderRadius: '4px' }}>
                                    {categoryLabel}
                                  </span>
                                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--gold)', background: 'var(--gray-800)', padding: '3px 10px', borderRadius: '12px', border: '1px solid var(--gray-700)' }}>
                                    {m.calories} kcal
                                  </span>
                                </div>
                                <h4 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--white)', margin: '8px 0 10px', lineHeight: 1.4 }}>
                                  {foodTitle}
                                </h4>
                                <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                  <span style={{ background: 'var(--gray-800)', padding: '3px 8px', borderRadius: '4px', border: '1px solid var(--gray-700)' }}>P: {m.protein_g || m.protein || 0}g</span>
                                  <span style={{ background: 'var(--gray-800)', padding: '3px 8px', borderRadius: '4px', border: '1px solid var(--gray-700)' }}>C: {m.carbs_g || m.carbs || 0}g</span>
                                  <span style={{ background: 'var(--gray-800)', padding: '3px 8px', borderRadius: '4px', border: '1px solid var(--gray-700)' }}>G: {m.fat_g || m.fat || 0}g</span>
                                </div>
                              </div>
                            )
                          })
                        )}
                      </div>

                      {/* 4. Botón 1-Clic para copiar comidas al diario */}
                      <button
                        onClick={handleLogPlanDayToDaily}
                        disabled={planActionLoading || currentMeals.length === 0}
                        className="btn btn-gold btn-full"
                        style={{ marginTop: '16px', padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}
                      >
                        {planActionLoading ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}
                        COPIAR COMIDAS DE {currentDayKey.toUpperCase()} A MI DIARIO DE HOY
                      </button>
                    </div>
                  )
                })()}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Date navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <button onClick={() => changeDate(-1)} className="icon-btn">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="card" style={{ flex: 1, padding: '12px 20px', textAlign: 'center', cursor: 'default' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '18px', letterSpacing: '2px', color: 'var(--white)', textTransform: 'capitalize' }}>
              {dateLabel}
            </p>
          </div>
          <button onClick={() => changeDate(1)} className="icon-btn">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="loading">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">

            {/* Objetivos diarios */}
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <div className="card-title" style={{ marginBottom: 0 }}>
                  <Target className="w-5 h-5" />
                  OBJETIVOS DIARIOS
                </div>
                <button
                  onClick={() => setEditingGoals(!editingGoals)}
                  className="action-icon"
                  title={editingGoals ? 'Cancelar' : 'Editar objetivos'}
                >
                  {editingGoals ? <X className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
                </button>
              </div>

              {editingGoals ? (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px', marginBottom: '16px' }}>
                    {[
                      { key: 'calories_goal', label: 'Calorías (kcal)' },
                      { key: 'protein_goal', label: 'Proteínas (g)' },
                      { key: 'carbs_goal', label: 'Carbohidratos (g)' },
                      { key: 'fat_goal', label: 'Grasas (g)' },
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
                    Guardar Objetivos
                  </button>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                    {[
                      { label: 'Calorías', value: goals.calories_goal, unit: 'kcal' },
                      { label: 'Proteína', value: goals.protein_goal, unit: 'g' },
                      { label: 'Carbs', value: goals.carbs_goal, unit: 'g' },
                      { label: 'Grasa', value: goals.fat_goal, unit: 'g' },
                    ].map(({ label, value, unit }) => (
                      <div key={label} style={{ textAlign: 'center', background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
                        <p style={{ fontFamily: 'var(--font-display)', fontSize: '22px', letterSpacing: '1px', color: 'var(--gold)', lineHeight: 1 }}>
                          {value}
                        </p>
                        <p style={{ fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '4px' }}>
                          {unit} {label}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Progreso del día */}
                  {goalsProgress && (
                    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--gray-800)' }}>
                      <p style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>
                        Progreso de hoy
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                        {[
                          { macro: 'calories', label: 'Kcal' },
                          { macro: 'protein', label: 'Proteína' },
                          { macro: 'carbs', label: 'Carbs' },
                          { macro: 'fat', label: 'Grasa' },
                        ].map(({ macro, label }) => {
                          const current = goalsProgress.current?.[`total_${macro}`] || 0
                          const goal = goalsProgress.goals?.[`${macro}_goal`] || 1
                          const percent = Math.min(Math.round((current / goal) * 100), 100)
                          return (
                            <div key={macro}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                <span style={{ fontSize: '12px', color: 'var(--gray-400)' }}>{label}</span>
                                <span style={{ fontSize: '12px', color: 'var(--white)' }}>{percent}%</span>
                              </div>
                              <div style={{ height: '4px', background: 'var(--gray-700)', borderRadius: '2px', overflow: 'hidden' }}>
                                <div style={{ width: `${percent}%`, height: '100%', background: 'var(--gold)', transition: 'width 0.3s ease' }} />
                              </div>
                              <p style={{ fontSize: '11px', color: 'var(--gray-500)', marginTop: '4px' }}>
                                {Math.round(current)} / {goal}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Stats rápidas del día */}
            {dailyStats && (
              <div className="grid-4">
                <div className="stat-card">
                  <div className="stat-icon"><Flame className="w-6 h-6" /></div>
                  <div>
                    <p className="stat-value">{Math.round(dailyStats.total_calories)}</p>
                    <p className="stat-label">kcal</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon" style={{ color: 'var(--gold)' }}>P</div>
                  <div>
                    <p className="stat-value">{Math.round(dailyStats.total_protein)}g</p>
                    <p className="stat-label">Proteína</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon" style={{ color: 'var(--gold)' }}>C</div>
                  <div>
                    <p className="stat-value">{Math.round(dailyStats.total_carbs)}g</p>
                    <p className="stat-label">Carbs</p>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon" style={{ color: 'var(--gold)' }}>G</div>
                  <div>
                    <p className="stat-value">{Math.round(dailyStats.total_fat)}g</p>
                    <p className="stat-label">Grasa</p>
                  </div>
                </div>
              </div>
            )}

            {/* Gráfico de macros */}
            {macroChartData.length > 0 && (
              <div className="card">
                <div className="card-title">
                  <Target className="w-5 h-5" />
                  DISTRIBUCIÓN DE MACROS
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
                <div style={{ display: 'flex', justifyContent: 'center', gap: '24px', marginTop: '8px' }}>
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
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '20px', letterSpacing: '2px', color: 'var(--white)' }}>
                  COMIDAS DEL DÍA
                </h2>
                <button onClick={() => setShowAddModal(true)} className="btn btn-sm">
                  <Plus className="w-4 h-4" />
                  Agregar
                </button>
              </div>

              <div className="grid-1 grid-md-2">
                {mealsByType.map((type) => (
                  <div key={type.id} className="card" style={{ padding: '20px' }}>
                    <div className="card-title" style={{ fontSize: '16px', marginBottom: '12px' }}>
                      <span style={{ fontSize: '20px' }}>{type.icon}</span>
                      {type.name.toUpperCase()}
                      <span style={{ marginLeft: 'auto', fontSize: '12px', color: 'var(--gray-400)', fontFamily: 'var(--font-body)', letterSpacing: 0, fontWeight: 400 }}>
                        {type.meals.length} {type.meals.length === 1 ? 'comida' : 'comidas'}
                      </span>
                    </div>

                    {type.meals.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)', fontSize: '13px', padding: '8px 0' }}>
                        Sin comidas registradas
                      </p>
                    ) : (
                      <div>
                        {type.meals.map((meal) => (
                          <div key={meal.id} style={{ background: 'var(--gray-800)', borderRadius: 'var(--radius-sm)', padding: '12px', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <div style={{ flex: 1 }}>
                                {meal.foods && meal.foods.length > 0 ? (
                                  meal.foods.map((food, idx) => (
                                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                                      <span style={{ fontSize: '13px', color: 'var(--white)', fontWeight: 500 }}>
                                        {food.food?.name || 'Alimento'} <span style={{ color: 'var(--gray-500)' }}>({food.quantity_grams}g)</span>
                                      </span>
                                      <span style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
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
                              <button
                                onClick={() => deleteMeal(meal.id)}
                                className="action-icon delete"
                                style={{ marginLeft: '8px', flexShrink: 0 }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--gray-700)', fontSize: '11px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                              <span style={{ color: 'var(--gold)' }}>{Math.round(meal.total_calories)} kcal</span>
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
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div className="card-title" style={{ marginBottom: 0 }}>
                <Calendar className="w-5 h-5" />
                HISTORIAL SEMANAL
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button onClick={() => setHistoryWeekOffset(p => p - 1)} className="icon-btn">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span style={{ fontSize: '12px', color: 'var(--gray-400)', fontFamily: 'var(--font-display)', letterSpacing: '1px', minWidth: '80px', textAlign: 'center' }}>
                  {historyWeekOffset === 0 ? 'ESTA SEMANA' : `${Math.abs(historyWeekOffset)}s ${historyWeekOffset < 0 ? 'ATRÁS' : 'ADELANTE'}`}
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
            ) : !historyStats || historyStats.daily_stats.every(d => d.meals_count === 0) ? (
              <p style={{ color: 'var(--gray-500)', fontSize: '13px', textAlign: 'center', padding: '16px 0' }}>
                Sin comidas registradas esta semana
              </p>
            ) : (
              <div>
                {historyStats.daily_stats.filter(d => d.meals_count > 0).map((day) => {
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
                        background: isSelected ? 'rgba(200,169,110,0.06)' : 'transparent',
                        transition: 'background 150ms'
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '14px', color: 'var(--white)', fontWeight: 500, textTransform: 'capitalize', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {dayLabel}
                          {isToday && <span style={{ fontSize: '10px', background: 'var(--gold)', color: 'var(--black)', padding: '1px 6px', borderRadius: '8px', fontFamily: 'var(--font-display)', letterSpacing: '0.5px' }}>HOY</span>}
                        </p>
                        <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '2px' }}>
                          {day.meals_count} {day.meals_count === 1 ? 'comida' : 'comidas'} · P:{Math.round(day.total_protein)}g C:{Math.round(day.total_carbs)}g G:{Math.round(day.total_fat)}g
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontFamily: 'var(--font-display)', fontSize: '20px', color: goalMet ? 'var(--gold)' : 'var(--white)', letterSpacing: '1px', lineHeight: 1 }}>
                          {Math.round(day.total_calories)}
                        </p>
                        <p style={{ fontSize: '11px', color: 'var(--gray-500)' }}>kcal</p>
                      </div>
                    </div>
                  )
                })}

                <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--gray-700)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Promedio semanal</span>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: '16px', color: 'var(--gold)', letterSpacing: '1px' }}>
                    {Math.round(historyStats.average_calories)} kcal/día
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Peso corporal */}
          <div className="card">
            <div className="card-title" style={{ marginBottom: '16px' }}>
              <Scale className="w-5 h-5" />
              PESO CORPORAL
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
                {weightHistory.map((w, i) => {
                  const prev = weightHistory[i + 1]
                  const diff = prev ? +(w.weight_kg - prev.weight_kg).toFixed(1) : null
                  const wDate = new Date(w.date + 'T12:00:00')
                  return (
                    <div key={w.id} style={{ display: 'flex', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--gray-800)' }}>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: '13px', color: i === 0 ? 'var(--white)' : 'var(--gray-400)', textTransform: 'capitalize' }}>
                          {wDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
                          {i === 0 && <span style={{ marginLeft: '8px', fontSize: '10px', background: 'var(--gold)', color: 'var(--black)', padding: '1px 6px', borderRadius: '8px', fontFamily: 'var(--font-display)' }}>ACTUAL</span>}
                        </p>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {diff !== null && (
                          <span style={{ fontSize: '12px', color: diff === 0 ? 'var(--gray-600)' : diff > 0 ? '#e57373' : '#81c784' }}>
                            {diff > 0 ? '+' : ''}{diff}
                          </span>
                        )}
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: '18px', color: i === 0 ? 'var(--gold)' : 'var(--white)', letterSpacing: '1px', minWidth: '64px', textAlign: 'right' }}>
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
              <h2 className="modal-title">AGREGAR COMIDA</h2>
              <button
                onClick={() => { setShowAddModal(false); setSelectedFoods([]) }}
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
                  <p style={{ fontSize: '12px', color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>
                    Alimentos seleccionados
                  </p>
                  {selectedFoods.map((food, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--gray-700)' }}>
                      <div>
                        <p style={{ fontSize: '14px', color: 'var(--white)' }}>{food.food.name}</p>
                        <p style={{ fontSize: '12px', color: 'var(--gray-400)' }}>{food.quantity_grams}g — {food.calories} kcal</p>
                      </div>
                      <button onClick={() => removeFoodFromSelection(idx)} className="action-icon delete">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <p style={{ fontSize: '13px', color: 'var(--gold)', marginTop: '12px', fontWeight: 500 }}>
                    Total: {Math.round(selectedFoods.reduce((s, f) => s + f.calories, 0))} kcal
                  </p>
                </div>
              )}

              {/* Botón agregar alimento */}
              <button
                onClick={() => setShowFoodSelector(true)}
                style={{ width: '100%', padding: '14px', border: '1px dashed var(--gray-600)', borderRadius: 'var(--radius-sm)', background: 'transparent', color: 'var(--gray-400)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'all 200ms', fontSize: '14px' }}
                onMouseEnter={e => { e.target.style.borderColor = 'var(--gold)'; e.target.style.color = 'var(--gold)' }}
                onMouseLeave={e => { e.target.style.borderColor = 'var(--gray-600)'; e.target.style.color = 'var(--gray-400)' }}
              >
                <Plus className="w-5 h-5" />
                Seleccionar alimento
              </button>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '20px', paddingTop: '20px', borderTop: '1px solid var(--gray-800)' }}>
              <button
                onClick={() => { setShowAddModal(false); setSelectedFoods([]) }}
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
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                Guardar comida
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Selector de alimentos */}
      {showFoodSelector && (
        <div className="modal-overlay" style={{ zIndex: 300 }}>
          <div className="modal" style={{ maxWidth: '520px' }}>
            <div className="modal-header">
              <h2 className="modal-title">SELECCIONAR ALIMENTO</h2>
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
            <p style={{ fontSize: '11px', color: 'var(--gray-500)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
                      <p style={{ fontSize: '12px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        <Globe className="w-3 h-3" /> Resultados USDA — clic para importar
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
              <h2 className="modal-title">REGISTRAR PESO</h2>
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
        <span style={{ fontSize: '11px', background: 'rgba(200,169,110,0.1)', color: 'var(--gold)', padding: '2px 8px', borderRadius: '10px', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '4px' }}>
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
