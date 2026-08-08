import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { reorderRoutineExercises } from '@/lib/services/routineService'

export async function PATCH(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const updated = await reorderRoutineExercises(parseInt(id, 10), body.exercise_ids, user.id)
  return NextResponse.json(updated)
}
