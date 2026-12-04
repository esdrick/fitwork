import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { logPlanMealsToDailyLog } from '@/lib/services/nutritionPlanService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  try {
    const client = createScopedClient(req.headers.get('authorization'))
    const body = await req.json()
    const loggedMeals = await logPlanMealsToDailyLog(user.id, body.meals || [], body.date, client)
    return NextResponse.json({ success: true, count: loggedMeals.length, meals: loggedMeals })
  } catch (err) {
    return NextResponse.json(
      { detail: err?.message || 'Error al registrar comidas del plan' },
      { status: 500 }
    )
  }
}
