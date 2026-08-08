import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWorkoutStats } from '@/lib/services/workoutService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const stats = await getWorkoutStats(user.id)
  return NextResponse.json(stats)
}
