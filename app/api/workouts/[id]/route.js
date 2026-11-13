import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWorkoutById, updateWorkout, deleteWorkout } from '@/lib/services/workoutService'

export async function GET(req, { params }) {
  const { id } = await params
  const workout = await getWorkoutById(parseInt(id, 10))
  if (!workout) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado' }, { status: 404 })
  }

  return NextResponse.json(workout)
}

export async function PUT(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const updated = await updateWorkout(parseInt(id, 10), body, user.id)
  if (!updated) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado o sin permisos' }, { status: 404 })
  }

  return NextResponse.json(updated)
}

export async function PATCH(req, { params }) {
  return PUT(req, { params })
}

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const success = await deleteWorkout(parseInt(id, 10), user.id)
  if (!success) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado o sin permisos' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
