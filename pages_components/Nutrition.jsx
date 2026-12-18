'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { SPRING_LIQUID } from '@/lib/motion'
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
  Scale, Apple, Search, X, Loader2, ArrowLeft,
  User, Globe, Database, Save, Edit2, Sun, Moon, Calendar,
  Sparkles, CheckCircle2, Check, Copy, Utensils, Zap, RefreshCw, TrendingUp
} from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import PullToRefresh from '@/components/PullToRefresh'
import BottomSheet from '@/components/BottomSheet'
import ScreenSkeleton from '@/components/ScreenSkeleton'
import HeaderSyncIndicator from '@/components/HeaderSyncIndicator'
import HealthCategoryBar from '@/components/HealthCategoryBar'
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

function getWeekDays(date) {
  const day = date.getDay()
  const diffToMon = day === 0 ? -6 : 1 - day
  const monday = new Date(date)
  monday.setDate(date.getDate() + diffToMon)
  monday.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const WEEKDAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

const MEAL_PHOTOS = {
  desayuno: '/meals/breakfast.jpg',
  almuerzo: '/meals/lunch.jpg',
  cena: '/meals/dinner.jpg',
  snack: '/meals/snack.jpg',
}

// Plantillas estáticas de dietas predefinidas (carrusel "Planes rápidos").
// Activar un plan solo ajusta los objetivos diarios del usuario — no crea
// un plan de IA en el backend, es una meta nutricional de referencia.
const PREDEFINED_PLANS = [
  {
    id: 'alta-proteina',
    name: 'Definición Alta Proteína',
    cover: '/plans/plan-protein.jpg',
    calories: 1900, protein: 180, carbs: 140, fat: 55,
    week: {
      Lunes: { desayuno: 'Claras revueltas con espinaca y avena', almuerzo: 'Pechuga a la plancha con brócoli y arroz integral', cena: 'Salmón al horno con espárragos', snack: 'Yogur griego con almendras' },
      Martes: { desayuno: 'Tortilla de claras con champiñones', almuerzo: 'Pavo a la plancha con quinoa y ensalada', cena: 'Merluza al vapor con calabacín', snack: 'Batido de proteína con plátano' },
      Miércoles: { desayuno: 'Skyr con fresas y semillas de chía', almuerzo: 'Atún con garbanzos y pimientos', cena: 'Pechuga de pollo con coliflor asada', snack: 'Claras cocidas y nueces' },
      Jueves: { desayuno: 'Avena proteica con cacao y nueces', almuerzo: 'Ternera magra con arroz y judías verdes', cena: 'Tilapia con ensalada de rúcula', snack: 'Requesón con arándanos' },
      Viernes: { desayuno: 'Tostadas integrales con huevo pochado', almuerzo: 'Pollo al curry con arroz basmati', cena: 'Camarones salteados con calabacín', snack: 'Yogur griego con miel' },
      Sábado: { desayuno: 'Panqueques de claras con frutos rojos', almuerzo: 'Lomo de cerdo magro con batata asada', cena: 'Dorada al horno con espinacas', snack: 'Batido de proteína con avena' },
      Domingo: { desayuno: 'Huevos revueltos con aguacate', almuerzo: 'Pollo a la plancha con ensalada César ligera', cena: 'Salmón con puré de coliflor', snack: 'Frutos secos y queso fresco' },
    }
  },
  {
    id: 'volumen-limpio',
    name: 'Volumen Limpio',
    cover: '/plans/plan-volume.jpg',
    calories: 2800, protein: 170, carbs: 340, fat: 75,
    week: {
      Lunes: { desayuno: 'Avena con plátano, mantequilla de maní y miel', almuerzo: 'Arroz con pollo y aguacate', cena: 'Pasta integral con ternera y salsa de tomate', snack: 'Batido de proteína con avena y leche entera' },
      Martes: { desayuno: 'Tostadas con huevo, queso y aguacate', almuerzo: 'Salmón con arroz y boniato', cena: 'Lomo de res con puré de papa', snack: 'Yogur con granola y frutos secos' },
      Miércoles: { desayuno: 'Panqueques integrales con miel y plátano', almuerzo: 'Pollo con pasta y aceite de oliva', cena: 'Pescado blanco con arroz y verduras salteadas', snack: 'Sándwich de pavo y queso' },
      Jueves: { desayuno: 'Batido de avena, plátano y mantequilla de maní', almuerzo: 'Carne molida con arroz y frijoles', cena: 'Pollo al horno con puré de batata', snack: 'Barrita de proteína con nueces' },
      Viernes: { desayuno: 'Huevos con tostadas y aguacate', almuerzo: 'Ternera con quinoa y vegetales asados', cena: 'Salmón con pasta al pesto', snack: 'Yogur griego con miel y granola' },
      Sábado: { desayuno: 'Waffles integrales con fruta y yogur', almuerzo: 'Pollo a la plancha con arroz y plátano frito', cena: 'Costillas de cerdo con puré de papa', snack: 'Batido de proteína con leche entera' },
      Domingo: { desayuno: 'Tortilla española con pan integral', almuerzo: 'Pasta con atún y aceite de oliva', cena: 'Pavo relleno con arroz', snack: 'Frutos secos y fruta' },
    }
  },
  {
    id: 'mantenimiento-balanceado',
    name: 'Mantenimiento Balanceado',
    cover: '/plans/plan-balance.jpg',
    calories: 2200, protein: 140, carbs: 230, fat: 70,
    week: {
      Lunes: { desayuno: 'Yogur con granola y fruta fresca', almuerzo: 'Pollo a la plancha con ensalada mediterránea', cena: 'Pescado al horno con verduras', snack: 'Fruta y puñado de almendras' },
      Martes: { desayuno: 'Tostada integral con aguacate y huevo', almuerzo: 'Quinoa con garbanzos y verduras', cena: 'Pechuga de pavo con arroz integral', snack: 'Yogur natural con miel' },
      Miércoles: { desayuno: 'Avena con fruta y canela', almuerzo: 'Ensalada de atún con legumbres', cena: 'Salmón con espárragos y arroz', snack: 'Hummus con zanahoria' },
      Jueves: { desayuno: 'Batido verde con espinaca y plátano', almuerzo: 'Pollo al curry con arroz basmati', cena: 'Tortilla de verduras con ensalada', snack: 'Fruta de temporada' },
      Viernes: { desayuno: 'Tostadas con queso fresco y tomate', almuerzo: 'Lentejas con verduras y arroz', cena: 'Merluza con puré de calabaza', snack: 'Yogur griego con nueces' },
      Sábado: { desayuno: 'Pancakes de avena con frutos rojos', almuerzo: 'Pollo a la plancha con couscous', cena: 'Pizza casera integral con vegetales', snack: 'Frutos secos variados' },
      Domingo: { desayuno: 'Huevos revueltos con pan integral', almuerzo: 'Paella de mariscos ligera', cena: 'Ensalada completa con pollo', snack: 'Fruta y yogur' },
    }
  },
]

const PLAN_COVERS = ['/plans/plan-protein.jpg', '/plans/plan-volume.jpg', '/plans/plan-balance.jpg']
const ACTIVE_PLAN_STORAGE_KEY = 'fitwork_active_nutrition_plan'
const MEAL_MACRO_WEIGHTS = { desayuno: 0.25, almuerzo: 0.35, cena: 0.28, snack: 0.12 }

function stripAccents(str = '') {
  return String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}

function normalizeMealSlot(raw = '') {
  const s = stripAccents(raw)
  if (s.includes('desayun') || s.includes('breakfast')) return 'desayuno'
  if (s.includes('almuerz') || s.includes('comida') || s.includes('lunch')) return 'almuerzo'
  if (s.includes('cena') || s.includes('dinner')) return 'cena'
  return 'snack'
}

function extractPlanFoodTitle(m, fallbackLabel = 'Comida') {
  const rawName = typeof m?.name === 'string' ? m.name.trim() : ''
  const isCategory = ['desayuno', 'almuerzo', 'comida', 'cena', 'snack', 'merienda'].includes(rawName.toLowerCase())
  const toText = (v) => {
    if (v == null) return ''
    if (typeof v === 'string' || typeof v === 'number') return String(v)
    if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(', ')
    if (typeof v === 'object') return toText(v.name || v.food || v.description || '')
    return ''
  }
  return (
    toText(m?.food_name) ||
    toText(m?.food) ||
    toText(m?.foods) ||
    toText(m?.description) ||
    toText(m?.title) ||
    toText(m?.menu) ||
    toText(m?.meal_name) ||
    (!isCategory && rawName ? rawName : '') ||
    `Comida de ${fallbackLabel}`
  )
}

function getPlannedMealsForDate(activePlan, date) {
  if (!activePlan) return {}
  const dayIdx = (date.getDay() + 6) % 7 // 0 = Lunes ... 6 = Domingo
  const weekdayName = WEEKDAY_NAMES[dayIdx]

  if (activePlan._source === 'predefined') {
    const dayObj = activePlan.week?.[weekdayName]
    if (!dayObj) return {}
    const out = {}
    for (const type of MEAL_TYPES) {
      const desc = dayObj[type.id]
      if (!desc) continue
      const w = MEAL_MACRO_WEIGHTS[type.id] || 0.25
      out[type.id] = {
        name: type.name,
        meal_type: type.id,
        food_name: desc,
        calories: Math.round((activePlan.calories || 0) * w),
        protein_g: Math.round((activePlan.protein || 0) * w),
        carbs_g: Math.round((activePlan.carbs || 0) * w),
        fat_g: Math.round((activePlan.fat || 0) * w),
      }
    }
    return out
  }

  // FitCoach plan
  const mbd = activePlan.meals_by_day || {}
  const dayKeys = Object.keys(mbd)
  if (dayKeys.length === 0) return {}

  const targetNorm = stripAccents(weekdayName)
  const matchedKey =
    dayKeys.find(k => stripAccents(k) === targetNorm || stripAccents(k).includes(targetNorm)) ||
    dayKeys[dayIdx % dayKeys.length]

  const dayMeals = normalizePlanMeals(mbd[matchedKey])
  const out = {}
  for (const m of dayMeals) {
    const slot = normalizeMealSlot(m.meal_type || m.name || '')
    if (!out[slot]) {
      const label = MEAL_TYPES.find(t => t.id === slot)?.name || m.meal_type || m.name || 'Comida'
      out[slot] = {
        name: label,
        meal_type: slot,
        food_name: extractPlanFoodTitle(m, label),
        calories: Math.round(Number(m.calories ?? m.kcal) || 0),
        protein_g: Math.round((Number(m.protein_g ?? m.protein) || 0) * 10) / 10,
        carbs_g: Math.round((Number(m.carbs_g ?? m.carbs) || 0) * 10) / 10,
        fat_g: Math.round((Number(m.fat_g ?? m.fat) || 0) * 10) / 10,
      }
    }
  }
  return out
}

function readStoredActivePlan() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(ACTIVE_PLAN_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeStoredActivePlan(ref) {
  if (typeof window === 'undefined') return
  try {
    if (ref) localStorage.setItem(ACTIVE_PLAN_STORAGE_KEY, JSON.stringify(ref))
    else localStorage.removeItem(ACTIVE_PLAN_STORAGE_KEY)
  } catch {}
}

function getCoachPlanCover(plan, idx = 0) {
  if (plan?.cover) return plan.cover
  const text = `${plan?.name || ''} ${plan?.description || ''}`.toLowerCase()
  const cals = Number(plan?.target_calories) || 0
  if (/volumen|hipertrof|masa|ganar|bulk|super[aá]vit/.test(text) || cals >= 2500) {
    return '/plans/plan-volume.jpg'
  }
  if (/definici|d[eé]ficit|prote|perder|bajar|grasa|cut/.test(text) || (cals > 0 && cals <= 2000)) {
    return '/plans/plan-protein.jpg'
  }
  if (/mantenimiento|balance|equilib|salud/.test(text)) {
    return '/plans/plan-balance.jpg'
  }
  return PLAN_COVERS[idx % PLAN_COVERS.length]
}

export default function Nutrition({ navigateTo, initialTab }) {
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
  const [mealSheetView, setMealSheetView] = useState('build') // 'build' | 'search'
  const [selectedMealType, setSelectedMealType] = useState('desayuno')
  const [selectedFoods, setSelectedFoods] = useState([])
  const [editingMealId, setEditingMealId] = useState(null)
  const [editingExtraMealIds, setEditingExtraMealIds] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [saving, setSaving] = useState(false)

  const [activeMainTab, setActiveMainTab] = useState(initialTab || 'diary') // 'diary' | 'plans' | 'insights'
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [selectedPlanDayKey, setSelectedPlanDayKey] = useState('')
  const [planActionLoading, setPlanActionLoading] = useState(false)
  const [planSuccessMsg, setPlanSuccessMsg] = useState('')
  const [nutritionTrends, setNutritionTrends] = useState(() => cacheGet('nutrition_weekly_trends') || [])

  const [previewPlanIdx, setPreviewPlanIdx] = useState(null)
  const [previewPlanDay, setPreviewPlanDay] = useState('Lunes')
  const [previewCoachPlanId, setPreviewCoachPlanId] = useState(null)
  const [activatingPlan, setActivatingPlan] = useState(false)
  const [activePlanRef, setActivePlanRef] = useState(() => readStoredActivePlan())
  const [quickLoggingSlot, setQuickLoggingSlot] = useState(null)

  const [weekMealDates, setWeekMealDates] = useState(() => new Set())
  const [titleCollapsed, setTitleCollapsed] = useState(false)

  useEffect(() => {
    document.body.classList.add('nrc-mono-active')
    return () => document.body.classList.remove('nrc-mono-active')
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onScroll = () => setTitleCollapsed(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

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

  useEffect(() => {
    const days = getWeekDays(selectedDate)
    let cancelled = false
    mealService.getByDateRange(formatDate(days[0]), formatDate(days[6])).then(data => {
      if (cancelled) return
      setWeekMealDates(new Set((data || []).map(m => String(m.date || '').slice(0, 10))))
    }).catch(() => {})
    return () => { cancelled = true }
  }, [formatDate(getWeekDays(selectedDate)[0])])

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
      setPreviewCoachPlanId(null)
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
      cacheSet('nutrition_plans', updated)
      if (previewCoachPlanId === planId) setPreviewCoachPlanId(null)
      if (activePlanRef?.source === 'coach' && activePlanRef.id === planId) {
        setActivePlanRef(null)
        writeStoredActivePlan(null)
      }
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

  const activatePlan = async ({ source, id, name, calories, protein, carbs, fat }) => {
    setActivatingPlan(true)
    try {
      const updated = await nutritionGoalsService.updateGoals({
        calories_goal: calories,
        protein_goal: protein,
        carbs_goal: carbs,
        fat_goal: fat,
      })
      setGoals(updated)
      const progress = await nutritionGoalsService.getGoalsProgress(formatDate(selectedDate)).catch(() => null)
      if (progress) setGoalsProgress(progress)

      if (source === 'coach' && id) {
        nutritionPlanService.setActive(id).catch(() => {})
        setPlans(prev => {
          const next = prev.map(p => ({ ...p, is_active: p.id === id }))
          cacheSet('nutrition_plans', next)
          return next
        })
      }

      const ref = { source, id }
      setActivePlanRef(ref)
      writeStoredActivePlan(ref)

      setPreviewPlanIdx(null)
      setPreviewCoachPlanId(null)
      setPlanSuccessMsg(`¡Plan "${name}" activado! Ya lo tienes como guía en tu Diario.`)
      setTimeout(() => setPlanSuccessMsg(''), 3000)
    } catch (err) {
      if (!err?.queued) {
        const detail = err?.response?.data?.detail || err?.message || ''
        alert(detail ? `Error al activar el plan: ${detail}` : 'Error al activar el plan')
      }
    } finally {
      setActivatingPlan(false)
    }
  }

  const activatePredefinedPlan = (plan) => activatePlan({ source: 'predefined', ...plan })

  const deactivateActivePlan = () => {
    setActivePlanRef(null)
    writeStoredActivePlan(null)
  }

  const handleQuickLogPlannedMeal = async (slotId, plannedMeal) => {
    if (!plannedMeal || quickLoggingSlot) return
    setQuickLoggingSlot(slotId)
    try {
      const planId = activeNutritionPlan?._source === 'coach' ? activeNutritionPlan.id : 'predefined'
      const dayName = WEEKDAY_NAMES[(selectedDate.getDay() + 6) % 7]
      await nutritionPlanService.logMealsToDailyLog(
        planId,
        dayName,
        [plannedMeal],
        formatDate(selectedDate)
      )
      await loadData()
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.message || ''
      alert(detail ? `No se pudo registrar la comida: ${detail}` : 'No se pudo registrar la comida')
    } finally {
      setQuickLoggingSlot(null)
    }
  }

  const addFoodToSelection = (food, quantityGrams) => {
    const macros = calculateMacros(food, quantityGrams)
    setSelectedFoods([...selectedFoods, { food_id: food.id, food, quantity_grams: quantityGrams, ...macros }])
    setMealSheetView('build')
  }

  const openEditMeal = (mealOrMeals) => {
    const slotMeals = Array.isArray(mealOrMeals) ? mealOrMeals.filter(Boolean) : (mealOrMeals ? [mealOrMeals] : [])
    if (slotMeals.length === 0) return
    const primary = slotMeals[0]
    setEditingMealId(primary.id)
    setEditingExtraMealIds(slotMeals.slice(1).map(m => m.id))
    setSelectedMealType(primary.meal_type || 'almuerzo')
    const mergedFoods = slotMeals.flatMap(meal =>
      (meal.foods || []).map(f => ({
        food_id: f.food_id,
        food: f.food,
        quantity_grams: f.quantity_grams,
        calories: Math.round(f.calories),
        protein: Math.round(f.protein * 10) / 10,
        carbs: Math.round(f.carbs * 10) / 10,
        fat: Math.round(f.fat * 10) / 10,
      }))
    )
    setSelectedFoods(mergedFoods)
    setMealSheetView('build')
    setShowAddModal(true)
  }

  const closeMealModal = () => {
    setShowAddModal(false)
    setSelectedFoods([])
    setEditingMealId(null)
    setEditingExtraMealIds([])
    setMealSheetView('build')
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
        for (const extraId of editingExtraMealIds) {
          await mealService.delete(extraId).catch(() => {})
        }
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

  const deleteMeal = async (mealIds, { closeSheet = false } = {}) => {
    const ids = (Array.isArray(mealIds) ? mealIds : [mealIds]).filter(Boolean)
    if (ids.length === 0) return
    if (!confirm('¿Eliminar esta comida del registro?')) return
    if (!navigator.onLine) { alert('Sin conexión — no se puede eliminar ahora'); return }
    setSaving(true)
    try {
      for (const id of ids) {
        await mealService.delete(id)
      }
      if (closeSheet) closeMealModal()
      await loadData()
    } catch (error) {
      console.error('Error deleting meal:', error)
      alert('No se pudo eliminar la comida. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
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

  const activeNutritionPlan = (() => {
    if (activePlanRef?.source === 'predefined') {
      const found = PREDEFINED_PLANS.find(p => p.id === activePlanRef.id)
      if (found) return { ...found, _source: 'predefined' }
    }
    if (activePlanRef?.source === 'coach') {
      const found = plans.find(p => p.id === activePlanRef.id)
      if (found) return { ...found, _source: 'coach' }
    }
    if (!activePlanRef) {
      const dbActive = plans.find(p => p.is_active)
      if (dbActive) return { ...dbActive, _source: 'coach' }
    }
    return null
  })()

  const todayPlannedMeals = getPlannedMealsForDate(activeNutritionPlan, selectedDate)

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

  const calPct = Math.min(100, Math.round((consumedStats.calories / Math.max(1, effectiveGoals.calories)) * 100))
  const macroItems = [
    { key: 'protein', label: 'Proteína', current: consumedStats.protein, goal: effectiveGoals.protein },
    { key: 'carbs', label: 'Carbs', current: consumedStats.carbs, goal: effectiveGoals.carbs },
    { key: 'fat', label: 'Grasas', current: consumedStats.fat, goal: effectiveGoals.fat },
  ]
  const weekDays = getWeekDays(selectedDate)
  const latestWeightDisplay = user?.weight_kg
    ? `${Number(user.weight_kg).toFixed(1)} kg`
    : (weightHistory[0]?.weight_kg ? `${Number(weightHistory[0].weight_kg).toFixed(1)} kg` : '— kg')

  return (
    <div className="app-container nrc-mono" style={{ margin: 0, padding: 0, borderRadius: 0, minHeight: '100vh' }}>
      <div className={`nrc-top-bar${titleCollapsed ? ' is-compact' : ''}`}>
          <button type="button" onClick={() => navigateTo('profile')} className="nrc-avatar" title="Mi perfil">
            {(user?.full_name || user?.username || 'Atleta').split(' ')[0].slice(0, 2).toUpperCase()}
          </button>
          <span className="nrc-sticky-title">Nutrición</span>
          <div className="nrc-top-bar-actions">
            <HeaderSyncIndicator />
            <button onClick={toggleTheme} className="nrc-icon-btn" title="Cambiar tema">
              {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        <HealthCategoryBar
          activeId="nutrition"
          consumedCalories={consumedStats.calories}
          onSelect={(targetPage) => {
            if (targetPage !== 'nutrition') navigateTo(targetPage)
          }}
        />

        <div className="nrc-large-title-block">
          <div className="nrc-large-title-row">
            <div>
              <h1 className="nrc-page-title">Nutrición</h1>
              <p className="nrc-page-subtitle">Control de macros y dieta</p>
            </div>
            <button
              type="button"
              onClick={() => setShowWeightModal(true)}
              className="nrc-pill-btn secondary"
              style={{ padding: '10px 16px' }}
              title="Registrar peso de hoy"
            >
              <Scale size={14} /> {latestWeightDisplay}
            </button>
          </div>
        </div>

        <PullToRefresh onRefresh={loadData}>
          <main className="main-container">

            <div className="pill-segmented">
              <button
                type="button"
                onClick={() => setActiveMainTab('diary')}
                className={`pill-segmented-btn has-liquid-pill ${activeMainTab === 'diary' ? 'active' : ''}`}
              >
                {activeMainTab === 'diary' && (
                  <motion.span
                    layoutId="nutrition-main-tab-pill"
                    className="liquid-active-pill-accent"
                    transition={SPRING_LIQUID}
                    aria-hidden="true"
                  />
                )}
                <Utensils size={15} style={{ flexShrink: 0 }} />
                <span>Diario</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMainTab('plans')}
                className={`pill-segmented-btn has-liquid-pill ${activeMainTab === 'plans' ? 'active' : ''}`}
              >
                {activeMainTab === 'plans' && (
                  <motion.span
                    layoutId="nutrition-main-tab-pill"
                    className="liquid-active-pill-accent"
                    transition={SPRING_LIQUID}
                    aria-hidden="true"
                  />
                )}
                <Sparkles size={15} style={{ flexShrink: 0 }} />
                <span>Planes</span>
                {plans.length > 0 && (
                  <span className="pill-segmented-count">{plans.length}</span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveMainTab('insights')}
                className={`pill-segmented-btn has-liquid-pill ${activeMainTab === 'insights' ? 'active' : ''}`}
              >
                {activeMainTab === 'insights' && (
                  <motion.span
                    layoutId="nutrition-main-tab-pill"
                    className="liquid-active-pill-accent"
                    transition={SPRING_LIQUID}
                    aria-hidden="true"
                  />
                )}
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

                <div>
                  <h2 style={{ marginBottom: 2 }}>Planes rápidos</h2>
                  <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 14, lineHeight: 1.4 }}>
                    Plantillas listas para activar como tu meta diaria
                  </p>
                  <div className="nrc-plan-carousel">
                    {PREDEFINED_PLANS.map((plan, idx) => {
                      const isActive = activeNutritionPlan?._source === 'predefined' && activeNutritionPlan.id === plan.id
                      return (
                        <div
                          key={plan.id}
                          className={`nrc-plan-card${isActive ? ' is-active' : ''}`}
                          onClick={() => { setPreviewPlanIdx(idx); setPreviewPlanDay('Lunes') }}
                        >
                          <div className="nrc-plan-card-photo" style={{ backgroundImage: `url(${plan.cover})` }} />
                          <div className="nrc-plan-card-scrim" />
                          {isActive && <span className="nrc-plan-active-badge">Activo</span>}
                          <div className="nrc-plan-card-body">
                            <span className="nrc-plan-card-eyebrow">Plan guía</span>
                            <span className="nrc-plan-card-title">{plan.name}</span>
                            <div className="nrc-plan-card-macros">
                              <span>{plan.calories} kcal</span>
                              <span>{plan.protein}g P</span>
                              <span>{plan.carbs}g C</span>
                              <span>{plan.fat}g G</span>
                            </div>
                            <button
                              type="button"
                              className="nrc-plan-card-cta"
                              onClick={(e) => { e.stopPropagation(); setPreviewPlanIdx(idx); setPreviewPlanDay('Lunes') }}
                            >
                              {isActive ? 'Ver / quitar' : 'Activar plan'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <h2 style={{ margin: 0 }}>Tus planes con FitCoach</h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {plans.length > 0 && (
                        <button
                          type="button"
                          onClick={refreshPlans}
                          disabled={plansLoading}
                          title="Actualizar planes"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--gray-400)',
                            cursor: 'pointer',
                            padding: 4,
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          <RefreshCw size={14} className={plansLoading ? 'animate-spin' : ''} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigateTo('coach')}
                        className="link"
                        style={{ fontSize: 13 }}
                      >
                        <Sparkles size={13} /> Pedir plan IA
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 14, lineHeight: 1.4 }}>
                    Dietas personalizadas generadas para ti en el chat
                  </p>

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
                    <div className="nrc-plan-carousel">
                      {plans.map((plan, idx) => {
                        const isActive = activeNutritionPlan?._source === 'coach' && activeNutritionPlan.id === plan.id
                        const openCoachPlan = () => {
                          setSelectedPlanId(plan.id)
                          const days = Object.keys(plan.meals_by_day || {})
                          setSelectedPlanDayKey(days[0] || '')
                          setPreviewCoachPlanId(plan.id)
                        }
                        return (
                          <div
                            key={plan.id}
                            className={`nrc-plan-card${isActive ? ' is-active' : ''}`}
                            onClick={openCoachPlan}
                          >
                            <div
                              className="nrc-plan-card-photo"
                              style={{ backgroundImage: `url(${getCoachPlanCover(plan, idx)})` }}
                            />
                            <div className="nrc-plan-card-scrim" />
                            {isActive && <span className="nrc-plan-active-badge">Activo</span>}
                            <div className="nrc-plan-card-body">
                              <span className="nrc-plan-card-eyebrow">FitCoach IA</span>
                              <span className="nrc-plan-card-title">{plan.name}</span>
                              <div className="nrc-plan-card-macros">
                                {plan.target_calories != null && <span>{plan.target_calories} kcal</span>}
                                {plan.target_protein_g != null && <span>{plan.target_protein_g}g P</span>}
                                {plan.target_carbs_g != null && <span>{plan.target_carbs_g}g C</span>}
                                {plan.target_fat_g != null && <span>{plan.target_fat_g}g G</span>}
                              </div>
                              <button
                                type="button"
                                className="nrc-plan-card-cta"
                                onClick={(e) => { e.stopPropagation(); openCoachPlan() }}
                              >
                                {isActive ? 'Ver / quitar' : 'Ver plan'}
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                {loading ? (
                  <ScreenSkeleton variant="nutrition" />
                ) : (
                  <div className="bento-stack">
                    {/* HERO: Calorías y macros */}
                    <div className="nrc-cal-hero">
                      <div className="nrc-cal-hero-top">
                        <div className="nrc-cal-hero-value-row">
                          <span className="nrc-cal-hero-value">{consumedStats.calories}</span>
                          <span className="nrc-cal-hero-goal">
                            / {effectiveGoals.calories} kcal {applyBonus ? `(+${workoutSyncData.extraCalories} entreno)` : ''}
                          </span>
                        </div>
                        <button
                          onClick={() => setEditingGoals(v => !v)}
                          className="nrc-icon-btn"
                          style={{ width: 32, height: 32 }}
                          title={editingGoals ? 'Cancelar' : 'Editar objetivos base'}
                        >
                          {editingGoals ? <X size={16} /> : <Edit2 size={16} />}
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
                            {goalsLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" strokeWidth={2.4} />}
                            Guardar objetivos base
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="nrc-cal-hero-bar">
                            <div className="nrc-cal-hero-bar-fill" style={{ width: `${calPct}%` }} />
                          </div>
                          <div className="nrc-metric-strip" style={{ border: 'none', paddingBottom: 0 }}>
                            {macroItems.map(m => {
                              const pct = Math.min(100, Math.round((m.current / Math.max(1, m.goal)) * 100))
                              return (
                                <div key={m.key} className="nrc-metric-strip-item" style={{ borderRight: 'none' }}>
                                  <span className="nrc-metric-strip-label">{m.label}</span>
                                  <span className="nrc-metric-strip-value">
                                    {m.current}<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--gray-500)' }}>g</span>
                                  </span>
                                  <div className="nrc-cal-hero-macro-bar">
                                    <div className="nrc-cal-hero-macro-bar-fill" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </>
                      )}
                    </div>

                    {/* Sincronización entreno-nutrición + selector semanal */}
                    <div className="nutrition-glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{
                      padding: '4px 0 4px 10px',
                      borderLeft: workoutSyncData.trained ? '2px solid var(--green)' : '2px solid var(--gold)',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap',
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

                    <div className="nrc-week-strip" style={{ margin: 0, padding: 0, border: 'none' }}>
                      {weekDays.map((d, i) => {
                        const dStr = formatDate(d)
                        const isActive = dStr === formatDate(selectedDate)
                        const isToday = dStr === formatDate(new Date())
                        const hasMeals = weekMealDates.has(dStr)
                        return (
                          <button
                            key={dStr}
                            type="button"
                            onClick={() => setSelectedDate(d)}
                            className={`nrc-week-day${isActive ? ' is-active' : ''}${isToday ? ' is-today' : ''}${hasMeals ? ' has-meals' : ''}`}
                          >
                            <span className="nrc-week-day-letter">{DAY_LETTERS[i]}</span>
                            <span className="nrc-week-day-num">{d.getDate()}</span>
                            <span className="nrc-week-day-dot" />
                          </button>
                        )
                      })}
                    </div>
                    </div>

                    {/* Comidas del día — unified Liquid Glass card */}
                    <div className="nutrition-glass-card">
                    <div className="nrc-section-head" style={{ marginTop: 0 }}>
                      <h2 className="nrc-section-title">Comidas de hoy</h2>
                      {activeNutritionPlan && (
                        <button
                          type="button"
                          onClick={() => setActiveMainTab('plans')}
                          style={{
                            background: 'none', border: 'none', color: 'var(--gray-400)',
                            fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0
                          }}
                        >
                          Cambiar plan
                        </button>
                      )}
                    </div>

                    {activeNutritionPlan && (
                      <p style={{
                        fontSize: '12px',
                        color: 'var(--gray-500)',
                        margin: '-6px 0 12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}>
                        <span className="nrc-history-dot" />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          Plan activo: <strong style={{ color: 'var(--gray-300)', fontWeight: 600 }}>{activeNutritionPlan.name}</strong>
                        </span>
                      </p>
                    )}

                    <div className="nrc-meal-list">
                      {mealsByType.map((type) => {
                        const totalCals = type.meals.reduce((s, m) => s + (m.total_calories || 0), 0)
                        const foodNames = type.meals.flatMap(m => (m.foods || []).map(f => f.food?.name)).filter(Boolean)
                        const plannedMeal = todayPlannedMeals[type.id] || null
                        const isLogged = type.meals.length > 0
                        const isQuickLogging = quickLoggingSlot === type.id
                        const summary = isLogged
                          ? (foodNames.join(', ') || 'Comida registrada')
                          : (plannedMeal ? plannedMeal.food_name : 'Sin registrar')
                        const openCard = () => {
                          if (type.meals.length > 0) {
                            openEditMeal(type.meals)
                          } else {
                            setEditingMealId(null)
                            setEditingExtraMealIds([])
                            setSelectedFoods([])
                            setSelectedMealType(type.id)
                            setMealSheetView('build')
                            setShowAddModal(true)
                          }
                        }
                        return (
                          <div key={type.id} className={`nrc-meal-card${!isLogged ? ' is-empty' : ''}`} onClick={openCard}>
                            <div className="nrc-meal-card-photo" style={{ backgroundImage: `url(${MEAL_PHOTOS[type.id]})` }} />
                            <div className="nrc-meal-card-body">
                              <div className="nrc-meal-card-top">
                                <span className="nrc-meal-card-title">{type.name}</span>
                                {totalCals > 0 ? (
                                  <span className="nrc-meal-card-cals">{Math.round(totalCals)}<span>kcal</span></span>
                                ) : plannedMeal?.calories > 0 ? (
                                  <span className="nrc-meal-card-cals is-planned">~{plannedMeal.calories}<span>kcal</span></span>
                                ) : null}
                              </div>
                              <p className="nrc-meal-card-summary">
                                {!isLogged && plannedMeal && (
                                  <span style={{ color: 'var(--gray-300)', fontWeight: 600, marginRight: 4 }}>Plan ·</span>
                                )}
                                {summary}
                              </p>
                            </div>
                            {!isLogged && plannedMeal && (
                              <button
                                type="button"
                                className="nrc-meal-card-plan-btn"
                                title="Registrar comida del plan"
                                disabled={Boolean(quickLoggingSlot)}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleQuickLogPlannedMeal(type.id, plannedMeal)
                                }}
                              >
                                {isQuickLogging ? <Loader2 size={14} className="animate-spin" /> : <Check size={15} />}
                              </button>
                            )}
                            {isLogged && (
                              <button
                                type="button"
                                className="nrc-meal-card-add"
                                title="Eliminar comida registrada"
                                aria-label={`Eliminar ${type.name}`}
                                style={{ color: 'var(--red)', background: 'rgba(255, 59, 48, 0.12)' }}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  deleteMeal(type.meals.map(m => m.id))
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="nrc-meal-card-add"
                              title="Registrar alimento manualmente"
                              onClick={(e) => {
                                e.stopPropagation()
                                if (type.meals.length > 0) {
                                  openEditMeal(type.meals)
                                } else {
                                  setEditingMealId(null)
                                  setEditingExtraMealIds([])
                                  setSelectedFoods([])
                                  setSelectedMealType(type.id)
                                  setMealSheetView('build')
                                  setShowAddModal(true)
                                }
                              }}
                            >
                              <Plus size={15} />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                    </div>

                    {/* Historial semanal — unified Liquid Glass card */}
                    <div className="nutrition-glass-card">
                      <div className="nrc-section-head" style={{ marginTop: 0 }}>
                        <h2 className="nrc-section-title">Historial semanal</h2>
                        <div className="nrc-week-nav">
                          <button type="button" onClick={() => setHistoryWeekOffset(p => p - 1)} className="nrc-week-nav-btn" aria-label="Semana anterior">
                            <ChevronLeft size={14} />
                          </button>
                          <span className="nrc-week-nav-label">
                            {historyWeekOffset === 0 ? 'Esta semana' : `${Math.abs(historyWeekOffset)}s ${historyWeekOffset < 0 ? 'atrás' : 'adelante'}`}
                          </span>
                          <button type="button" onClick={() => setHistoryWeekOffset(p => p + 1)} className="nrc-week-nav-btn" aria-label="Semana siguiente">
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      </div>

                      {historyLoading ? (
                        <div style={{ textAlign: 'center', padding: '24px 0' }}>
                          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gray-400)', margin: '0 auto' }} />
                        </div>
                      ) : !historyStats || !Array.isArray(historyStats.daily_stats) || historyStats.daily_stats.every(d => !(d.meals_count ?? d.meal_count)) ? (
                        <p style={{ color: 'var(--gray-500)', fontSize: '13px', padding: '14px 2px', borderTop: '1px solid var(--card-border)' }}>
                          Sin comidas registradas esta semana
                        </p>
                      ) : (
                        <>
                          <div className="nrc-history-list">
                            {historyStats.daily_stats.filter(d => (d.meals_count ?? d.meal_count) > 0).map((day) => {
                              day = { ...day, meals_count: day.meals_count ?? day.meal_count ?? 0 }
                              const dayDate = new Date(day.date + 'T12:00:00')
                              const dayLabel = dayDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
                              const isToday = new Date().toDateString() === dayDate.toDateString()
                              const isSelected = formatDate(selectedDate) === day.date
                              const goalTarget = Math.max(1, Number(goals.calories_goal) || 2000)
                              const dayPct = Math.min(100, Math.round((day.total_calories / goalTarget) * 100))
                              const goalMet = goals.calories_goal > 0 && day.total_calories >= goals.calories_goal * 0.9
                              return (
                                <div
                                  key={day.date}
                                  onClick={() => setSelectedDate(dayDate)}
                                  className="nrc-history-row"
                                  style={isSelected ? { opacity: 1 } : undefined}
                                >
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div className="nrc-history-day">
                                      <span>{dayLabel}</span>
                                      {isToday && <span className="nrc-history-dot" title="Hoy" />}
                                    </div>
                                    <div className="nrc-history-meta">
                                      {day.meals_count} {day.meals_count === 1 ? 'comida' : 'comidas'} · {Math.round(day.total_protein)}P · {Math.round(day.total_carbs)}C · {Math.round(day.total_fat)}G
                                    </div>
                                    <div className="nrc-history-bar">
                                      <div className={`nrc-history-bar-fill${goalMet ? ' goal-met' : ''}`} style={{ width: `${dayPct}%` }} />
                                    </div>
                                  </div>
                                  <div className="nrc-history-kcal">
                                    <div className="nrc-history-kcal-val">
                                      {Math.round(day.total_calories).toLocaleString()}
                                    </div>
                                    <div className="nrc-history-kcal-unit">kcal</div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>

                          <div className="nrc-history-avg">
                            <span className="nrc-history-avg-label">Promedio semanal</span>
                            <span className="nrc-history-avg-val">
                              {Math.round(historyStats.average_calories || 0).toLocaleString()}<span>kcal/día</span>
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Peso corporal — unified Liquid Glass card */}
                    <div className="nutrition-glass-card">
                      <div className="nrc-section-head" style={{ marginTop: 0 }}>
                        <h2 className="nrc-section-title">Peso corporal</h2>
                      </div>

                      {weightHistoryLoading ? (
                        <div style={{ textAlign: 'center', padding: '16px 0' }}>
                          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--gray-400)', margin: '0 auto' }} />
                        </div>
                      ) : weightHistory.length === 0 ? (
                        <p style={{ color: 'var(--gray-500)', fontSize: '13px', padding: '14px 2px', borderTop: '1px solid var(--card-border)' }}>
                          Sin registros — usa el botón de peso arriba para añadir tu peso
                        </p>
                      ) : (
                        <div className="nrc-history-list">
                          {[...weightHistory].sort((a, b) => new Date(b.date + 'T12:00:00') - new Date(a.date + 'T12:00:00') || (b.id - a.id)).map((w, i, arr) => {
                            const prev = arr[i + 1]
                            const diff = prev ? +(w.weight_kg - prev.weight_kg).toFixed(1) : null
                            const wDate = new Date(w.date + 'T12:00:00')
                            return (
                              <div key={w.id} className="nrc-history-row" style={{ cursor: 'default', padding: '11px 2px' }}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div className="nrc-history-day" style={{ fontSize: '13.5px', fontWeight: i === 0 ? 600 : 500, color: i === 0 ? 'var(--white)' : 'var(--gray-400)' }}>
                                    <span>{wDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                    {i === 0 && <span className="nrc-history-dot" title="Actual" />}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                                  {diff !== null && (
                                    <span style={{ fontSize: '12px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: diff === 0 ? 'var(--gray-600)' : diff > 0 ? 'var(--red)' : 'var(--green)' }}>
                                      {diff > 0 ? '+' : ''}{diff}
                                    </span>
                                  )}
                                  <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--white)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', minWidth: '58px', textAlign: 'right' }}>
                                    {w.weight_kg} <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--gray-500)' }}>kg</span>
                                  </span>
                                  <button type="button" onClick={() => deleteWeight(w.id)} className="action-icon delete" style={{ opacity: 0.65 }}>
                                    <Trash2 className="w-3.5 h-3.5" />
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

      {/* BottomSheet: Agregar / editar comida (+ selector de alimentos en la misma hoja) */}
      <BottomSheet
        isOpen={showAddModal}
        onClose={closeMealModal}
        title={mealSheetView === 'search' ? 'Seleccionar alimento' : (editingMealId ? 'Editar comida' : 'Agregar comida')}
      >
        {mealSheetView === 'search' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button type="button" onClick={() => setMealSheetView('build')} className="back-btn" style={{ marginBottom: 0, alignSelf: 'flex-start' }}>
              <ArrowLeft size={16} /> Volver
            </button>

            <div style={{ position: 'relative' }}>
              <Search style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-500)', width: '16px', height: '16px', pointerEvents: 'none' }} />
              <input
                type="text"
                placeholder="Buscar alimento (local + USDA)..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); searchFoods(e.target.value) }}
                className="input"
                style={{ paddingLeft: '40px', paddingRight: '40px', borderRadius: '999px' }}
                autoFocus
              />
              {searchingUSDA && (
                <Loader2 style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gold)', width: '16px', height: '16px' }} className="animate-spin" />
              )}
            </div>

            <p style={{ fontSize: '12px', color: 'var(--gray-500)', margin: '-4px 0 0 4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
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

            {/* Single-row horizontal scrollable category strip (matches Sustituir ejercicio & RoutineDetailSheet) */}
            <div className="sheet-pill-strip">
              <button type="button" onClick={() => setSelectedCategory(null)} className={`sheet-filter-pill${selectedCategory === null ? ' active' : ''}`}>
                Todos
              </button>
              {FOOD_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`sheet-filter-pill${selectedCategory === cat.id ? ' active' : ''}`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div style={{ maxHeight: '48vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '8px' }}>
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
                    <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <p style={{ fontSize: '12.5px', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: '6px', margin: '4px 0 0 4px', fontWeight: 600 }}>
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
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <p className="sheet-section-label">Tipo de comida</p>
              <div className="sheet-meal-type-grid">
                {MEAL_TYPES.map((type) => (
                  <button
                    type="button"
                    key={type.id}
                    onClick={() => setSelectedMealType(type.id)}
                    className={`sheet-meal-type-btn${selectedMealType === type.id ? ' active' : ''}`}
                  >
                    <span>{type.icon}</span>
                    <span>{type.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {selectedFoods.length > 0 && (
              <div className="sheet-inner-card">
                <p style={{ fontSize: '12.5px', color: 'var(--gray-400)', fontWeight: 600, marginBottom: '10px' }}>
                  Alimentos seleccionados
                </p>
                {selectedFoods.map((food, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: idx === selectedFoods.length - 1 ? 'none' : '1px solid var(--separator)' }}>
                    <div>
                      <p style={{ fontSize: '14.5px', fontWeight: 500, color: 'var(--white)' }}>{food.food.name}</p>
                      <p style={{ fontSize: '12.5px', color: 'var(--gray-400)' }}>{food.quantity_grams}g · {food.calories} kcal</p>
                    </div>
                    <button type="button" onClick={() => removeFoodFromSelection(idx)} className="action-icon delete">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid var(--separator)' }}>
                  <span style={{ fontSize: '13px', color: 'var(--gray-400)', fontWeight: 500 }}>Total</span>
                  <span style={{ fontSize: '15px', color: 'var(--gold)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {Math.round(selectedFoods.reduce((s, f) => s + f.calories, 0))} kcal
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMealSheetView('search')}
              className="sheet-inner-card sheet-action-row"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', fontSize: '14.5px', fontWeight: 600, color: 'var(--white)' }}>
                <span className="sheet-action-icon">
                  <Plus size={16} />
                </span>
                Seleccionar alimento
              </span>
              <ChevronRight size={16} style={{ color: 'var(--gray-400)' }} />
            </button>

            <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={closeMealModal}
                className="btn btn-secondary"
                style={{ flex: 1, borderRadius: '999px' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveMeal}
                disabled={selectedFoods.length === 0 || saving}
                className="btn"
                style={{ flex: 1.3, borderRadius: '999px' }}
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-4 h-4" strokeWidth={2.5} />}
                Guardar comida
              </button>
            </div>
            {editingMealId && (
              <button
                type="button"
                onClick={() => deleteMeal([editingMealId, ...editingExtraMealIds], { closeSheet: true })}
                disabled={saving}
                style={{
                  width: '100%',
                  height: '44px',
                  marginTop: '4px',
                  borderRadius: '999px',
                  border: 'none',
                  background: 'rgba(255, 59, 48, 0.12)',
                  color: 'var(--red)',
                  fontSize: '14.5px',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={15} />
                <span>Eliminar comida</span>
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* BottomSheet: Registrar peso */}
      <BottomSheet isOpen={showWeightModal} onClose={() => setShowWeightModal(false)} title="Registrar peso">
        <div style={{ marginBottom: '20px' }}>
          <label className="label">Peso (kg)</label>
          <input
            type="number"
            step="0.1"
            value={newWeight}
            onChange={(e) => setNewWeight(e.target.value)}
            className="input"
            placeholder="Ej: 75.5"
            autoFocus
          />
        </div>
        <button onClick={saveWeight} disabled={!newWeight} className="btn btn-full">
          <Scale className="w-5 h-5" />
          Guardar
        </button>
      </BottomSheet>

      {/* BottomSheet: Detalle de plan predefinido */}
      {previewPlanIdx !== null && (() => {
        const plan = PREDEFINED_PLANS[previewPlanIdx]
        const dayMeals = plan.week[previewPlanDay]
        return (
          <BottomSheet isOpen={true} onClose={() => setPreviewPlanIdx(null)} title={plan.name}>
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--card-border)' }}>
              {[['kcal', plan.calories], ['Proteína', `${plan.protein}g`], ['Carbs', `${plan.carbs}g`], ['Grasas', `${plan.fat}g`]].map(([label, val]) => (
                <div key={label} style={{ flex: 1 }}>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>{val}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', paddingBottom: '14px' }}>
              {WEEKDAY_NAMES.map((d, i) => {
                const isSel = previewPlanDay === d
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewPlanDay(d)}
                    style={{
                      padding: '6px 13px', borderRadius: '999px', fontSize: '12px', fontWeight: isSel ? 700 : 500,
                      border: 'none',
                      background: isSel ? 'var(--white)' : 'var(--surface-subtle)',
                      color: isSel ? 'var(--black)' : 'var(--gray-400)',
                      whiteSpace: 'nowrap', flexShrink: 0, cursor: 'pointer'
                    }}
                  >
                    {DAY_LETTERS[i]}
                  </button>
                )
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '20px' }}>
              {MEAL_TYPES.map(type => (
                <div key={type.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--card-border)' }}>
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                    {type.name}
                  </span>
                  <p style={{ fontSize: '14px', color: 'var(--white)', marginTop: '4px', lineHeight: 1.4 }}>
                    {dayMeals[type.id]}
                  </p>
                </div>
              ))}
            </div>

            {activeNutritionPlan?._source === 'predefined' && activeNutritionPlan.id === plan.id ? (
              <button
                type="button"
                onClick={() => { deactivateActivePlan(); setPreviewPlanIdx(null) }}
                className="btn btn-secondary btn-full"
              >
                <X className="w-4 h-4" />
                Quitar plan activo
              </button>
            ) : (
              <button type="button" onClick={() => activatePredefinedPlan(plan)} disabled={activatingPlan} className="btn btn-full">
                {activatingPlan ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                Activar plan
              </button>
            )}
          </BottomSheet>
        )
      })()}

      {/* BottomSheet: Detalle de plan de FitCoach */}
      {previewCoachPlanId !== null && (() => {
        const plan = plans.find(p => p.id === previewCoachPlanId)
        if (!plan) return null
        const dayKeys = Object.keys(plan.meals_by_day || {})
        const currentDayKey = (selectedPlanDayKey && dayKeys.includes(selectedPlanDayKey)) ? selectedPlanDayKey : (dayKeys[0] || '')
        const currentMeals = normalizePlanMeals(plan.meals_by_day?.[currentDayKey])
        const hasTargets = plan.target_calories || plan.target_protein_g || plan.target_carbs_g || plan.target_fat_g

        return (
          <BottomSheet isOpen={true} onClose={() => setPreviewCoachPlanId(null)} title={plan.name}>
            {plan.description && (
              <p style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '14px', lineHeight: 1.4 }}>
                {plan.description}
              </p>
            )}

            {hasTargets && (
              <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--card-border)' }}>
                {[
                  ['kcal', plan.target_calories ?? 0],
                  ['Proteína', `${plan.target_protein_g ?? 0}g`],
                  ['Carbs', `${plan.target_carbs_g ?? 0}g`],
                  ['Grasas', `${plan.target_fat_g ?? 0}g`],
                ].map(([label, val]) => (
                  <div key={label} style={{ flex: 1 }}>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>{val}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>{label}</div>
                  </div>
                ))}
              </div>
            )}

            {dayKeys.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', paddingBottom: '14px' }}>
                {dayKeys.map(dk => {
                  const isSel = dk === currentDayKey
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => setSelectedPlanDayKey(dk)}
                      style={{
                        padding: '6px 13px', borderRadius: '999px', fontSize: '12px', fontWeight: isSel ? 700 : 500,
                        border: 'none',
                        background: isSel ? 'var(--white)' : 'var(--surface-subtle)',
                        color: isSel ? 'var(--black)' : 'var(--gray-400)',
                        whiteSpace: 'nowrap', flexShrink: 0, cursor: 'pointer'
                      }}
                    >
                      {dk}
                    </button>
                  )
                })}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', marginBottom: '20px' }}>
              {currentMeals.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0' }}>
                  <p style={{ fontSize: '13px', color: 'var(--gray-400)' }}>
                    No hay detalles de comidas para este día.
                  </p>
                </div>
              ) : (
                currentMeals.map((m, idx) => {
                  const rawName = typeof m.name === 'string' ? m.name.trim() : ''
                  const rawType = typeof m.meal_type === 'string' ? m.meal_type.trim() : ''
                  const isCategory = ['desayuno', 'almuerzo', 'comida', 'cena', 'snack', 'merienda'].includes(rawName.toLowerCase())
                  const categoryLabel = isCategory ? rawName : (rawType || `Comida ${idx + 1}`)
                  const toText = (v) => {
                    if (v == null) return ''
                    if (typeof v === 'string' || typeof v === 'number') return String(v)
                    if (Array.isArray(v)) return v.map(toText).filter(Boolean).join(', ')
                    if (typeof v === 'object') return toText(v.name || v.food || v.description || '')
                    return ''
                  }
                  const foodTitle = toText(m.food_name) || toText(m.food) || toText(m.foods) || toText(m.description) || toText(m.title) || toText(m.menu) || toText(m.meal_name) || (!isCategory && rawName ? rawName : '') || `Comida de ${categoryLabel}`

                  return (
                    <div key={idx} style={{ padding: '12px 0', borderBottom: '1px solid var(--card-border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                          {categoryLabel}
                        </span>
                        {m.calories != null && (
                          <span style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--white)', fontVariantNumeric: 'tabular-nums' }}>
                            {m.calories} <span style={{ fontSize: '10.5px', color: 'var(--gray-400)', fontWeight: 500 }}>kcal</span>
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: '14px', color: 'var(--white)', marginTop: '4px', lineHeight: 1.4 }}>
                        {foodTitle}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--gray-400)', marginTop: '5px', fontVariantNumeric: 'tabular-nums' }}>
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

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {currentMeals.length > 0 && (
                <button
                  type="button"
                  onClick={handleLogPlanDayToDaily}
                  disabled={planActionLoading}
                  className="btn btn-full"
                >
                  {planActionLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Copy className="w-5 h-5" />}
                  Copiar comidas de {currentDayKey} a mi diario
                </button>
              )}
              <div style={{ display: 'flex', gap: '8px' }}>
                {activeNutritionPlan?._source === 'coach' && activeNutritionPlan.id === plan.id ? (
                  <button
                    type="button"
                    onClick={() => { deactivateActivePlan(); setPreviewCoachPlanId(null) }}
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                  >
                    <X size={15} />
                    Quitar plan activo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => activatePlan({
                      source: 'coach',
                      id: plan.id,
                      name: plan.name,
                      calories: plan.target_calories ?? goals.calories_goal,
                      protein: plan.target_protein_g ?? goals.protein_goal,
                      carbs: plan.target_carbs_g ?? goals.carbs_goal,
                      fat: plan.target_fat_g ?? goals.fat_goal,
                    })}
                    disabled={activatingPlan}
                    className="btn btn-secondary"
                    style={{ flex: 1 }}
                  >
                    {activatingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Activar plan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeletePlan(plan.id)}
                  className="action-icon danger"
                  title="Eliminar plan"
                  style={{ width: '44px', height: '44px', flexShrink: 0, borderRadius: 'var(--radius-sm)', border: '1px solid var(--card-border)' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </BottomSheet>
        )
      })()}
    </div>
  )
}

function FoodQuantitySelector({ food, onSelect }) {
  const [quantity, setQuantity] = useState(100)

  return (
    <div className="sheet-inner-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '12px' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--white)', lineHeight: 1.25 }}>{food.name}</p>
          <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
            {food.calories_per_100g} kcal/100{food.serving_unit} · P:{food.protein_per_100g}g C:{food.carbs_per_100g}g G:{food.fat_per_100g}g
          </p>
        </div>
        <span className="sheet-meta-tag">
          {food.category}
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div className="sheet-qty-stepper">
          <button type="button" onClick={() => setQuantity(Math.max(10, quantity - 10))} className="sheet-qty-btn">−</button>
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
            className="sheet-qty-input"
          />
          <span className="sheet-qty-unit">g</span>
          <button type="button" onClick={() => setQuantity(quantity + 10)} className="sheet-qty-btn">+</button>
        </div>
        <button
          type="button"
          onClick={() => onSelect(food, quantity)}
          className="sheet-add-pill"
        >
          Agregar · {Math.round(food.calories_per_100g * quantity / 100)} kcal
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
