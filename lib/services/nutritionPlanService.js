import { getAdminClient } from '../supabase/admin'

export async function getPlansByUser(userId) {
  const admin = getAdminClient()
  try {
    const { data, error } = await admin
      .from('nutrition_plans')
      .select('*')
      .eq('user_id', userId)
      .order('id', { ascending: false })

    if (error) {
      console.warn('[NutritionPlanService] getPlansByUser error:', error.message)
      return []
    }
    return data || []
  } catch (err) {
    console.warn('[NutritionPlanService] Exception:', err.message)
    return []
  }
}

export async function createNutritionPlan(userId, planData) {
  const admin = getAdminClient()
  const payload = {
    user_id: userId,
    name: planData.name || 'Plan de Alimentación IA',
    description: planData.description || '',
    plan_type: planData.plan_type || 'days_split',
    target_calories: parseInt(planData.target_calories) || 2000,
    target_protein_g: parseInt(planData.target_protein_g) || 150,
    target_carbs_g: parseInt(planData.target_carbs_g) || 200,
    target_fat_g: parseInt(planData.target_fat_g) || 60,
    meals_by_day: planData.meals_by_day || {},
    is_active: true,
    created_at: new Date().toISOString(),
  }

  // Deactivate existing plans if new plan is active
  try {
    await admin
      .from('nutrition_plans')
      .update({ is_active: false })
      .eq('user_id', userId)
  } catch (e) {}

  const { data, error } = await admin
    .from('nutrition_plans')
    .insert(payload)
    .select('*')
    .single()

  if (error) {
    console.warn('[NutritionPlanService] Fallback database insert error:', error.message)
    return { id: 'plan_' + Date.now(), ...payload }
  }
  return data
}

export async function setActivePlan(userId, planId) {
  const admin = getAdminClient()
  try {
    await admin
      .from('nutrition_plans')
      .update({ is_active: false })
      .eq('user_id', userId)

    const { data, error } = await admin
      .from('nutrition_plans')
      .update({ is_active: true })
      .eq('id', planId)
      .eq('user_id', userId)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data
  } catch (err) {
    console.warn('[NutritionPlanService] setActivePlan error:', err.message)
    return null
  }
}

export async function deletePlan(userId, planId) {
  const admin = getAdminClient()
  try {
    const { error } = await admin
      .from('nutrition_plans')
      .delete()
      .eq('id', planId)
      .eq('user_id', userId)

    if (error) throw new Error(error.message)
    return true
  } catch (err) {
    console.warn('[NutritionPlanService] deletePlan error:', err.message)
    return false
  }
}

export async function logPlanMealsToDailyLog(userId, dayMeals, targetDateStr) {
  const admin = getAdminClient()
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
      const { data, error } = await admin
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
