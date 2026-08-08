import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWeeklyStats } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const weekStart = searchParams.get('week_start')

  const stats = await getWeeklyStats(user.id, weekStart)
  return NextResponse.json(stats)
}
