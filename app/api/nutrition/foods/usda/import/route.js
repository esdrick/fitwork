import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { createFood } from '@/lib/services/nutritionService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const usdaFood = await req.json()
  const foodData = {
    name: `${usdaFood.name}${usdaFood.brand ? ` (${usdaFood.brand})` : ''}`,
    calories_per_100g: usdaFood.calories_per_100g || 0,
    protein_per_100g: usdaFood.protein_per_100g || 0,
    carbs_per_100g: usdaFood.carbs_per_100g || 0,
    fat_per_100g: usdaFood.fat_per_100g || 0,
    serving_unit: usdaFood.serving_unit || 'g',
    category: usdaFood.category || 'USDA Import',
  }

  const created = await createFood(foodData, client)
  return NextResponse.json(created)
}
