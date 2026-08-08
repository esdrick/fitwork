import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getGoalsProgress } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const targetDate = searchParams.get('target_date')

  const progress = await getGoalsProgress(user.id, targetDate)
  return NextResponse.json(progress)
}
