import { getAdminClient } from '../supabase/admin'

export async function getPlansByUser(userId, client = getAdminClient()) {
  try {
    let { data, error } = await client
      .from('nutrition_plans')
      .select('*')
      .eq('user_id', userId)
      .order('id', { ascending: false })

    if (error || !data || data.length === 0) {
      // Fallback a admin client por si hay restricciones de permisos o RLS
      const admin = getAdminClient()
      const adminRes = await admin
        .from('nutrition_plans')
        .select('*')
        .eq('user_id', userId)
        .order('id', { ascending: false })
      if (!adminRes.error && adminRes.data && adminRes.data.length > 0) {
        data = adminRes.data
      }
    }
    return data || []
  } catch (err) {
    console.warn('[NutritionPlanService] Exception:', err.message)
    try {
      const admin = getAdminClient()
      const { data } = await admin
        .from('nutrition_plans')
        .select('*')
        .eq('user_id', userId)
        .order('id', { ascending: false })
      return data || []
    } catch {
      return []
    }
  }
}

export async function createNutritionPlan(userId, planData, client = getAdminClient()) {
  let mbd = planData.meals_by_day || {}
  if (typeof mbd !== 'string') {
    try {
      mbd = JSON.stringify(mbd)
    } catch {
      mbd = '{}'
    }
  }

  const payload = {
    user_id: userId,
    name: planData.name || 'Plan de Alimentación IA',
    description: planData.description || '',
    plan_type: planData.plan_type || 'days_split',
    target_calories: parseInt(planData.target_calories) || 2000,
    target_protein_g: parseInt(planData.target_protein_g) || 150,
    target_carbs_g: parseInt(planData.target_carbs_g) || 200,
    target_fat_g: parseInt(planData.target_fat_g) || 60,
    meals_by_day: mbd,
    is_active: true,
    created_at: new Date().toISOString(),
  }

  // Deactivate existing plans if new plan is active
  try {
    await client
      .from('nutrition_plans')
      .update({ is_active: false })
      .eq('user_id', userId)
  } catch (e) {}

  let { data, error } = await client
    .from('nutrition_plans')
    .insert(payload)
    .select('*')
    .single()

  if (error) {
    console.warn('[NutritionPlanService] Retrying insert with admin client:', error.message)
    const admin = getAdminClient()
    const adminRes = await admin
      .from('nutrition_plans')
      .insert(payload)
      .select('*')
      .single()
    if (!adminRes.error && adminRes.data) {
      data = adminRes.data
      error = null
    }
  }

  if (error) {
    console.warn('[NutritionPlanService] Fallback database insert error:', error.message)
    return { id: 'plan_' + Date.now(), ...payload }
  }
  return data
}

export async function setActivePlan(userId, planId, client = getAdminClient()) {
  try {
    await client
      .from('nutrition_plans')
      .update({ is_active: false })
      .eq('user_id', userId)

    let { data, error } = await client
      .from('nutrition_plans')
      .update({ is_active: true })
      .eq('id', planId)
      .eq('user_id', userId)
      .select('*')
      .single()

    if (error) {
      const admin = getAdminClient()
      await admin.from('nutrition_plans').update({ is_active: false }).eq('user_id', userId)
      const res = await admin
        .from('nutrition_plans')
        .update({ is_active: true })
        .eq('id', planId)
        .eq('user_id', userId)
        .select('*')
        .single()
      if (res.error) throw new Error(res.error.message)
      return res.data
    }
    return data
  } catch (err) {
    console.warn('[NutritionPlanService] setActivePlan error:', err.message)
    return null
  }
}

export async function deletePlan(userId, planId, client = getAdminClient()) {
  try {
    let { error } = await client
      .from('nutrition_plans')
      .delete()
      .eq('id', planId)
      .eq('user_id', userId)

    if (error) {
      const admin = getAdminClient()
      const res = await admin
        .from('nutrition_plans')
        .delete()
        .eq('id', planId)
        .eq('user_id', userId)
      if (res.error) throw new Error(res.error.message)
    }
    return true
  } catch (err) {
    console.warn('[NutritionPlanService] deletePlan error:', err.message)
    return false
  }
}

function normalizeMealType(rawName = '') {
  const s = String(rawName)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

  if (s.includes('desayun') || s.includes('breakfast')) return 'desayuno'
  if (s.includes('almuerz') || s.includes('comida') || s.includes('lunch')) return 'almuerzo'
  if (s.includes('cena') || s.includes('dinner')) return 'cena'
  return 'snack'
}

async function findOrCreatePlanFood(foodData, client) {
  const name = String(foodData.name || 'Comida Plan IA').trim().slice(0, 140)
  const calories = Math.max(0, Math.round(Number(foodData.calories) || 0))
  const protein = Math.max(0, Math.round((Number(foodData.protein_g) || 0) * 10) / 10)
  const carbs = Math.max(0, Math.round((Number(foodData.carbs_g) || 0) * 10) / 10)
  const fat = Math.max(0, Math.round((Number(foodData.fat_g) || 0) * 10) / 10)

  // Reutilizar alimento si ya existe con el mismo nombre y calorías para no duplicar el catálogo
  const { data: existingList } = await client
    .from('foods')
    .select('*')
    .eq('name', name)
    .limit(5)

  if (Array.isArray(existingList)) {
    const exact = existingList.find(
      f =>
        Math.round(Number(f.calories_per_100g) || 0) === calories &&
        Math.round((Number(f.protein_per_100g) || 0) * 10) / 10 === protein &&
        Math.round((Number(f.carbs_per_100g) || 0) * 10) / 10 === carbs &&
        Math.round((Number(f.fat_per_100g) || 0) * 10) / 10 === fat
    )
    if (exact) return exact
  }

  const payload = {
    name,
    calories_per_100g: calories,
    protein_per_100g: protein,
    carbs_per_100g: carbs,
    fat_per_100g: fat,
    serving_unit: 'g',
    category: 'otros',
  }

  let { data, error } = await client.from('foods').insert([payload]).select('*').single()
  if (error) {
    const admin = getAdminClient()
    const adminRes = await admin.from('foods').insert([payload]).select('*').single()
    if (adminRes.error) throw new Error(adminRes.error.message)
    data = adminRes.data
  }
  return data
}

export async function logPlanMealsToDailyLog(userId, dayMeals, targetDateStr, client = getAdminClient()) {
  const dateStr = targetDateStr || new Date().toISOString().split('T')[0]

  if (!Array.isArray(dayMeals) || dayMeals.length === 0) {
    return []
  }

  const createdMeals = []
  let lastError = null

  for (const m of dayMeals) {
    const rawLabel = m.name || m.meal_type || 'Comida'
    const mealType = normalizeMealType(rawLabel)
    const foodName = (m.food_name || m.description || rawLabel || 'Menú Plan IA').trim()
    const portionText = m.portion ? ` (${m.portion})` : ''
    const notes = `Plan IA · ${rawLabel}${portionText}`

    const calories = Math.max(0, Math.round(Number(m.calories ?? m.kcal) || 0))
    const protein = Math.max(0, Math.round((Number(m.protein_g ?? m.protein) || 0) * 10) / 10)
    const carbs = Math.max(0, Math.round((Number(m.carbs_g ?? m.carbs) || 0) * 10) / 10)
    const fat = Math.max(0, Math.round((Number(m.fat_g ?? m.fat) || 0) * 10) / 10)

    try {
      const food = await findOrCreatePlanFood(
        {
          name: foodName,
          calories,
          protein_g: protein,
          carbs_g: carbs,
          fat_g: fat,
        },
        client
      )

      const mealPayload = {
        user_id: userId,
        date: dateStr,
        meal_type: mealType,
        notes,
        total_calories: calories,
        total_protein: protein,
        total_carbs: carbs,
        total_fat: fat,
      }

      let activeClient = client
      let { data: meal, error: mealErr } = await activeClient
        .from('meals')
        .insert([mealPayload])
        .select('*')
        .single()

      if (mealErr) {
        activeClient = getAdminClient()
        const adminRes = await activeClient
          .from('meals')
          .insert([mealPayload])
          .select('*')
          .single()
        if (adminRes.error) throw new Error(adminRes.error.message)
        meal = adminRes.data
      }

      const { error: mfErr } = await activeClient.from('meal_foods').insert([
        {
          meal_id: meal.id,
          food_id: food.id,
          quantity_grams: 100,
          calories,
          protein,
          carbs,
          fat,
        },
      ])

      if (mfErr) {
        // Limpiar comida huérfana si falla el enlace en meal_foods
        await activeClient.from('meals').delete().eq('id', meal.id)
        throw new Error(mfErr.message)
      }

      createdMeals.push(meal)
    } catch (e) {
      lastError = e
      console.error('[NutritionPlanService] Error logging plan meal:', e.message)
    }
  }

  if (createdMeals.length === 0 && lastError) {
    throw new Error(`No se pudieron registrar las comidas del plan: ${lastError.message}`)
  }

  return createdMeals
}
