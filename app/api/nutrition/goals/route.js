import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getNutritionGoals, updateNutritionGoals } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const goals = await getNutritionGoals(user.id)
  return NextResponse.json(goals)
}

export async function PUT(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const updated = await updateNutritionGoals(user.id, body)
  return NextResponse.json(updated)
}
