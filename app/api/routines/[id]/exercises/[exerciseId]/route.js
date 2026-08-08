import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { addExerciseToRoutine, removeExerciseFromRoutine } from '@/lib/services/routineService'

export async function POST(req, { params }) {
  const { id, exerciseId } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const updated = await addExerciseToRoutine(parseInt(id, 10), parseInt(exerciseId, 10), user.id)
  return NextResponse.json(updated)
}

export async function DELETE(req, { params }) {
  const { id, exerciseId } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  await removeExerciseFromRoutine(parseInt(id, 10), parseInt(exerciseId, 10), user.id)
  return new NextResponse(null, { status: 204 })
}
