import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { logPlanMealsToDailyLog } from '@/lib/services/nutritionPlanService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const loggedMeals = await logPlanMealsToDailyLog(user.id, body.meals || [], body.date)
  return NextResponse.json({ success: true, count: loggedMeals.length, meals: loggedMeals })
}
