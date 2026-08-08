import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWorkoutsByUser, createWorkout } from '@/lib/services/workoutService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const startDate = searchParams.get('start_date')
  const endDate = searchParams.get('end_date')

  const workouts = await getWorkoutsByUser(user.id, startDate, endDate)
  return NextResponse.json(workouts)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const workout = await createWorkout(body, user.id)
  return NextResponse.json(workout, { status: 201 })
}
