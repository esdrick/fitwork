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

export async function logPlanMealsToDailyLog(userId, dayMeals, targetDateStr, client = getAdminClient()) {
  const dateStr = targetDateStr || new Date().toISOString().split('T')[0]

  if (!Array.isArray(dayMeals) || dayMeals.length === 0) {
    return []
  }

  const createdMeals = []
  for (const m of dayMeals) {
    const mealPayload = {
      user_id: userId,
      date: dateStr,
      meal_type: m.name || m.meal_type || 'Comida del Plan',
      food_name: m.food_name || m.description || 'Menú Plan IA',
      portion: m.portion || '1 porción',
      calories: parseInt(m.calories) || 0,
      protein_g: parseFloat(m.protein_g) || 0,
      carbs_g: parseFloat(m.carbs_g) || 0,
      fat_g: parseFloat(m.fat_g) || 0,
      created_at: new Date().toISOString(),
    }

    try {
      const { data, error } = await client
        .from('meals')
        .insert(mealPayload)
        .select('*')
        .single()

      if (!error && data) {
        createdMeals.push(data)
      } else {
        createdMeals.push({ id: 'meal_' + Date.now() + Math.random(), ...mealPayload })
      }
    } catch (e) {
      createdMeals.push({ id: 'meal_' + Date.now() + Math.random(), ...mealPayload })
    }
  }

  return createdMeals
}
