import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getExercises, createExercise } from '@/lib/services/exerciseService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  const client = createScopedClient(req.headers.get('authorization'))
  const exercises = await getExercises(user?.id, client)
  return NextResponse.json(exercises)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const exercise = await createExercise(body, user.id, client)
  return NextResponse.json(exercise, { status: 201 })
}
