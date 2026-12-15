import { getAdminClient } from '../supabase/admin'
import axios from 'axios'

const USDA_API_KEY = process.env.USDA_API_KEY || 'DEMO_KEY'

export async function getFoods(category = null, search = null, client = getAdminClient()) {
  let query = client.from('foods').select('*').order('name', { ascending: true })

  if (category) query = query.eq('category', category)
  if (search) query = query.ilike('name', `%${search}%`)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data || []
}

export async function createFood(foodData, client = getAdminClient()) {
  const payload = {
    name: foodData.name,
    calories_per_100g: foodData.calories_per_100g || 0,
    protein_per_100g: foodData.protein_per_100g || 0,
    carbs_per_100g: foodData.carbs_per_100g || 0,
    fat_per_100g: foodData.fat_per_100g || 0,
    serving_unit: foodData.serving_unit || 'g',
    category: foodData.category || 'Otros',
  }

  const { data, error } = await client.from('foods').insert([payload]).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function getMeals(userId, date = null, startDate = null, endDate = null, client = getAdminClient()) {
  let query = client
    .from('meals')
    .select(`
      *,
      meal_foods (
        id,
        food_id,
        quantity_grams,
        foods (*)
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (date) query = query.eq('date', date)
  if (startDate) query = query.gte('date', startDate)
  if (endDate) query = query.lte('date', endDate)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data || []).map(m => formatMeal(m))
}

export async function createMeal(userId, mealData, client = getAdminClient()) {
  const foodsInput = Array.isArray(mealData.foods) ? mealData.foods : []
  const foodIds = [...new Set(foodsInput.map(f => f.food_id).filter(Boolean))]

  const foodMap = new Map()
  if (foodIds.length > 0) {
    const { data: foodRecords } = await client
      .from('foods')
      .select('id, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g')
      .in('id', foodIds)
    for (const rec of foodRecords || []) {
      foodMap.set(rec.id, rec)
    }
  }

  let totalCalories = 0
  let totalProtein = 0
  let totalCarbs = 0
  let totalFat = 0

  const computedFoods = foodsInput.map(f => {
    const qty = Number(f.quantity_grams) || 100
    const ratio = qty / 100
    const rec = foodMap.get(f.food_id) || {}
    const calories = f.calories != null
      ? Number(f.calories) || 0
      : Math.round((Number(rec.calories_per_100g) || 0) * ratio * 10) / 10
    const protein = f.protein != null
      ? Number(f.protein) || 0
      : Math.round((Number(rec.protein_per_100g) || 0) * ratio * 10) / 10
    const carbs = f.carbs != null
      ? Number(f.carbs) || 0
      : Math.round((Number(rec.carbs_per_100g) || 0) * ratio * 10) / 10
    const fat = f.fat != null
      ? Number(f.fat) || 0
      : Math.round((Number(rec.fat_per_100g) || 0) * ratio * 10) / 10

    totalCalories += calories
    totalProtein += protein
    totalCarbs += carbs
    totalFat += fat

    return {
      food_id: f.food_id,
      quantity_grams: qty,
      calories,
      protein,
      carbs,
      fat,
    }
  })

  const payload = {
    user_id: userId,
    date: mealData.date || new Date().toISOString().split('T')[0],
    meal_type: mealData.meal_type || 'almuerzo',
    notes: mealData.notes || '',
    total_calories: Math.round(totalCalories * 10) / 10,
    total_protein: Math.round(totalProtein * 10) / 10,
    total_carbs: Math.round(totalCarbs * 10) / 10,
    total_fat: Math.round(totalFat * 10) / 10,
  }

  const { data: meal, error } = await client.from('meals').insert([payload]).select().single()
  if (error) throw new Error(error.message)

  if (computedFoods.length > 0) {
    const mealFoodRows = computedFoods.map(f => ({
      meal_id: meal.id,
      ...f,
    }))
    const { error: mfError } = await client.from('meal_foods').insert(mealFoodRows)
    if (mfError) {
      await client.from('meals').delete().eq('id', meal.id)
      throw new Error(mfError.message)
    }
  }

  const updatedMeals = await getMeals(userId, meal.date, null, null, client)
  return updatedMeals.find(m => m.id === meal.id) || meal
}

export async function updateMeal(mealId, userId, mealData, client = getAdminClient()) {
  const { data: existingMeal } = await client
    .from('meals')
    .select('id, user_id, date')
    .eq('id', mealId)
    .maybeSingle()
  if (!existingMeal || existingMeal.user_id !== userId) return null

  const foodsInput = Array.isArray(mealData.foods) ? mealData.foods : []
  const foodIds = [...new Set(foodsInput.map(f => f.food_id).filter(Boolean))]

  const foodMap = new Map()
  if (foodIds.length > 0) {
    const { data: foodRecords } = await client
      .from('foods')
      .select('id, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g')
      .in('id', foodIds)
    for (const rec of foodRecords || []) {
      foodMap.set(rec.id, rec)
    }
  }

  let totalCalories = 0
  let totalProtein = 0
  let totalCarbs = 0
  let totalFat = 0

  const computedFoods = foodsInput.map(f => {
    const qty = Number(f.quantity_grams) || 100
    const ratio = qty / 100
    const rec = foodMap.get(f.food_id) || {}
    const calories = f.calories != null
      ? Number(f.calories) || 0
      : Math.round((Number(rec.calories_per_100g) || 0) * ratio * 10) / 10
    const protein = f.protein != null
      ? Number(f.protein) || 0
      : Math.round((Number(rec.protein_per_100g) || 0) * ratio * 10) / 10
    const carbs = f.carbs != null
      ? Number(f.carbs) || 0
      : Math.round((Number(rec.carbs_per_100g) || 0) * ratio * 10) / 10
    const fat = f.fat != null
      ? Number(f.fat) || 0
      : Math.round((Number(rec.fat_per_100g) || 0) * ratio * 10) / 10

    totalCalories += calories
    totalProtein += protein
    totalCarbs += carbs
    totalFat += fat

    return {
      food_id: f.food_id,
      quantity_grams: qty,
      calories,
      protein,
      carbs,
      fat,
    }
  })

  const payload = {
    date: mealData.date || existingMeal.date,
    meal_type: mealData.meal_type || 'almuerzo',
    notes: mealData.notes ?? '',
    total_calories: Math.round(totalCalories * 10) / 10,
    total_protein: Math.round(totalProtein * 10) / 10,
    total_carbs: Math.round(totalCarbs * 10) / 10,
    total_fat: Math.round(totalFat * 10) / 10,
  }

  const { error: updateError } = await client.from('meals').update(payload).eq('id', mealId)
  if (updateError) throw new Error(updateError.message)

  await client.from('meal_foods').delete().eq('meal_id', mealId)
  if (computedFoods.length > 0) {
    const mealFoodRows = computedFoods.map(f => ({ meal_id: mealId, ...f }))
    const { error: mfError } = await client.from('meal_foods').insert(mealFoodRows)
    if (mfError) throw new Error(mfError.message)
  }

  const updatedMeals = await getMeals(userId, payload.date, null, null, client)
  return updatedMeals.find(m => m.id === mealId) || null
}

export async function deleteMeal(mealId, userId, client = getAdminClient()) {
  const { data: meal } = await client.from('meals').select('id, user_id').eq('id', mealId).single()
  if (!meal) return false
  if (meal.user_id !== userId) return false

  await client.from('meal_foods').delete().eq('meal_id', mealId)
  const { error } = await client.from('meals').delete().eq('id', mealId)
  if (error) throw new Error(error.message)
  return true
}

export async function getBodyWeights(userId, startDate, endDate, client = getAdminClient()) {
  let query = client
    .from('body_weights')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (startDate) query = query.gte('date', startDate)
  if (endDate) query = query.lte('date', endDate)

  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data || []
}

export async function registerBodyWeight(userId, weightData, client = getAdminClient()) {
  const dateStr = weightData.date || new Date().toISOString().split('T')[0]
  const weightKg = Number(weightData.weight_kg)
  const notes = weightData.notes || ''

  // Si ya existe un registro para esta fecha, actualizarlo
  const { data: existing } = await client
    .from('body_weights')
    .select('id')
    .eq('user_id', userId)
    .eq('date', dateStr)
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing?.id) {
    const { data, error } = await client
      .from('body_weights')
      .update({
        weight_kg: weightKg,
        notes: notes,
      })
      .eq('id', existing.id)
      .select()
      .single()

    if (error) throw new Error(error.message)
    return data
  }

  const payload = {
    user_id: userId,
    date: dateStr,
    weight_kg: weightKg,
    notes: notes,
  }

  const { data, error } = await client.from('body_weights').insert([payload]).select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteBodyWeight(weightId, userId, client = getAdminClient()) {
  const { data: bw } = await client.from('body_weights').select('id, user_id').eq('id', weightId).single()
  if (!bw || bw.user_id !== userId) return false

  const { error } = await client.from('body_weights').delete().eq('id', weightId)
  if (error) throw new Error(error.message)
  return true
}

export async function getOrCreateGoals(userId, client = getAdminClient()) {
  let { data: rows, error: selectErr } = await client
    .from('nutrition_goals')
    .select('*')
    .eq('user_id', userId)
    .limit(1)

  if (selectErr) {
    const admin = getAdminClient()
    const res = await admin.from('nutrition_goals').select('*').eq('user_id', userId).limit(1)
    rows = res.data
  }

  if (rows && rows.length > 0) return rows[0]

  const defaultGoals = {
    user_id: userId,
    calories_goal: 2000,
    protein_goal: 150,
    carbs_goal: 200,
    fat_goal: 65,
  }

  let { data: created, error } = await client
    .from('nutrition_goals')
    .insert([defaultGoals])
    .select()
    .single()

  if (error) {
    const admin = getAdminClient()
    const res = await admin.from('nutrition_goals').insert([defaultGoals]).select().single()
    created = res.data
    error = res.error
  }

  if (error) throw new Error(error.message)
  return created
}

export async function updateGoals(userId, goalsData, client = getAdminClient()) {
  const current = await getOrCreateGoals(userId, client)

  const updates = {}
  const setNum = (key) => {
    if (goalsData[key] !== undefined && goalsData[key] !== null && goalsData[key] !== '') {
      const n = Math.round(Number(goalsData[key]))
      if (Number.isFinite(n) && n >= 0) updates[key] = n
    }
  }
  setNum('calories_goal')
  setNum('protein_goal')
  setNum('carbs_goal')
  setNum('fat_goal')

  if (Object.keys(updates).length === 0) return current

  let { data, error } = await client
    .from('nutrition_goals')
    .update(updates)
    .eq('id', current.id)
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    const admin = getAdminClient()
    const res = await admin
      .from('nutrition_goals')
      .update(updates)
      .eq('id', current.id)
      .eq('user_id', userId)
      .select()
      .single()
    data = res.data
    error = res.error
  }

  if (error) throw new Error(error.message)
  return data
}

export async function getDailyNutritionStats(userId, targetDate, client = getAdminClient()) {
  const meals = await getMeals(userId, targetDate, null, null, client)
  let calories = 0, protein = 0, carbs = 0, fat = 0

  for (const m of meals) {
    calories += m.total_calories || 0
    protein += m.total_protein || 0
    carbs += m.total_carbs || 0
    fat += m.total_fat || 0
  }

  return {
    date: targetDate,
    total_calories: calories,
    total_protein: protein,
    total_carbs: carbs,
    total_fat: fat,
    meal_count: meals.length,
    meals_count: meals.length,
  }
}

export async function searchUsdaFoods(query, pageSize = 10) {
  try {
    const resp = await axios.get('https://api.nal.usda.gov/fdc/v1/foods/search', {
      params: {
        api_key: USDA_API_KEY,
        query: query,
        pageSize: pageSize,
      },
      timeout: 4000,
    })

    const foods = resp.data?.foods || []
    return foods.map(item => {
      let cals = 0, prot = 0, carbs = 0, fat = 0
      for (const n of (item.foodNutrients || [])) {
        const name = (n.nutrientName || '').toLowerCase()
        if (name.includes('energy')) cals = n.value || 0
        else if (name.includes('protein')) prot = n.value || 0
        else if (name.includes('carbohydrate')) carbs = n.value || 0
        else if (name.includes('total lipid') || name.includes('fat')) fat = n.value || 0
      }
      return {
        fdc_id: item.fdcId,
        name: item.description,
        calories_per_100g: cals,
        protein_per_100g: prot,
        carbs_per_100g: carbs,
        fat_per_100g: fat,
        brand: item.brandOwner || null,
        category: item.foodCategory || null,
        serving_unit: 'g',
        data_type: item.dataType || 'Foundation',
      }
    })
  } catch (err) {
    console.warn('[USDA API] search failed:', err.message)
    return []
  }
}

function formatMeal(m) {
  let totalCals = 0, totalProt = 0, totalCarbs = 0, totalFat = 0
  const foods = (m.meal_foods || []).map(mf => {
    const f = mf.foods || {}
    const ratio = (mf.quantity_grams || 100) / 100
    const cals = (f.calories_per_100g || 0) * ratio
    const prot = (f.protein_per_100g || 0) * ratio
    const carbs = (f.carbs_per_100g || 0) * ratio
    const fat = (f.fat_per_100g || 0) * ratio

    totalCals += cals
    totalProt += prot
    totalCarbs += carbs
    totalFat += fat

    return {
      id: mf.id,
      food_id: mf.food_id,
      quantity_grams: mf.quantity_grams,
      calories: cals,
      protein: prot,
      carbs: carbs,
      fat: fat,
      food: f,
    }
  })

  return {
    id: m.id,
    user_id: m.user_id,
    date: m.date,
    meal_type: m.meal_type,
    notes: m.notes,
    total_calories: totalCals,
    total_protein: totalProt,
    total_carbs: totalCarbs,
    total_fat: totalFat,
    foods: foods,
  }
}

export async function logWeight(userId, body, client = getAdminClient()) {
  return registerBodyWeight(userId, body, client)
}

export async function getWeightHistory(userId, days = 365, client = getAdminClient()) {
  const startDate = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0] : null
  return getBodyWeights(userId, startDate, null, client)
}

export async function getDailyStats(userId, targetDate, client = getAdminClient()) {
  const date = targetDate || new Date().toISOString().split('T')[0]
  return getDailyNutritionStats(userId, date, client)
}

export async function getWeeklyStats(userId, weekStart, client = getAdminClient()) {
  const startStr = weekStart || new Date().toISOString().split('T')[0]
  const startDateObj = new Date(startStr + 'T12:00:00')
  const endDateObj = new Date(startDateObj)
  endDateObj.setDate(startDateObj.getDate() + 6)
  const endStr = endDateObj.toISOString().split('T')[0]

  const meals = await getMeals(userId, null, startStr, endStr, client)
  const daily_stats = []

  for (let i = 0; i < 7; i++) {
    const dayObj = new Date(startDateObj)
    dayObj.setDate(startDateObj.getDate() + i)
    const dayStr = dayObj.toISOString().split('T')[0]
    const dayMeals = meals.filter(m => String(m.date).slice(0, 10) === dayStr)

    daily_stats.push({
      date: dayStr,
      total_calories: dayMeals.reduce((acc, m) => acc + (m.total_calories || 0), 0),
      total_protein: dayMeals.reduce((acc, m) => acc + (m.total_protein || 0), 0),
      total_carbs: dayMeals.reduce((acc, m) => acc + (m.total_carbs || 0), 0),
      total_fat: dayMeals.reduce((acc, m) => acc + (m.total_fat || 0), 0),
      meals_count: dayMeals.length,
      meal_count: dayMeals.length,
    })
  }

  const total_calories = daily_stats.reduce((acc, d) => acc + d.total_calories, 0)
  const average_calories = daily_stats.length > 0 ? total_calories / 7 : 0

  return {
    week_start: startStr,
    week_end: endStr,
    daily_stats,
    average_calories,
    total_calories,
  }
}

export async function getNutritionGoals(userId, client = getAdminClient()) {
  return getOrCreateGoals(userId, client)
}

export async function updateNutritionGoals(userId, goalsData, client = getAdminClient()) {
  return updateGoals(userId, goalsData, client)
}

export async function getGoalsProgress(userId, targetDate, client = getAdminClient()) {
  const goals = await getOrCreateGoals(userId, client)
  const stats = await getDailyStats(userId, targetDate, client)
  return {
    goals,
    stats,
    calories_pct: goals.calories_goal ? Math.round((stats.total_calories / goals.calories_goal) * 100) : 0,
    protein_pct: goals.protein_goal ? Math.round((stats.total_protein / goals.protein_goal) * 100) : 0,
    carbs_pct: goals.carbs_goal ? Math.round((stats.total_carbs / goals.carbs_goal) * 100) : 0,
    fat_pct: goals.fat_goal ? Math.round((stats.total_fat / goals.fat_goal) * 100) : 0,
  }
}

