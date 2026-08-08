import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getMuscleMap } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const periodDays = parseInt(searchParams.get('period_days') || '7', 10)

  const map = await getMuscleMap(user.id, periodDays)
  return NextResponse.json(map)
}
