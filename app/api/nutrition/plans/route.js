import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getPlansByUser, createNutritionPlan } from '@/lib/services/nutritionPlanService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const plans = await getPlansByUser(user.id, client)
  return NextResponse.json(plans)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const newPlan = await createNutritionPlan(user.id, body, client)
  return NextResponse.json(newPlan, { status: 201 })
}
