import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getWeeklyReportsHistory } from '@/lib/services/coachService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const weeks = Math.min(Math.max(Number(searchParams.get('weeks')) || 12, 2), 26)

  const client = createScopedClient(req.headers.get('authorization'))
  const history = await getWeeklyReportsHistory(user.id, weeks, client)

  const weeks_data = history.map((r) => ({
    week_start: r.week_start,
    week_end: r.week_end,
    avg_calories: r.avg_calories,
    avg_protein_g: r.avg_protein_g,
    calories_goal: r.calories_goal,
    protein_goal: r.protein_goal,
    days_logged: r.nutrition_days_logged || 0,
  }))

  return NextResponse.json({ weeks: weeks_data })
}
