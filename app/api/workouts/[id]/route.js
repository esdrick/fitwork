import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getWorkoutById, updateWorkout, deleteWorkout } from '@/lib/services/workoutService'

export async function GET(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const workout = await getWorkoutById(parseInt(id, 10), client)
  if (!workout) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado' }, { status: 404 })
  }
  if (workout.user_id !== user.id) {
    return NextResponse.json({ detail: 'No tienes permiso para ver este entrenamiento' }, { status: 403 })
  }

  return NextResponse.json(workout)
}

export async function PUT(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const updated = await updateWorkout(parseInt(id, 10), body, user.id, client)
  if (updated === 'forbidden') {
    return NextResponse.json({ detail: 'No tienes permiso para editar este entrenamiento' }, { status: 403 })
  }
  if (!updated) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado' }, { status: 404 })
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

  const client = createScopedClient(req.headers.get('authorization'))
  const result = await deleteWorkout(parseInt(id, 10), user.id, client)
  if (result === 'forbidden') {
    return NextResponse.json({ detail: 'No tienes permiso para eliminar este entrenamiento' }, { status: 403 })
  }
  if (!result) {
    return NextResponse.json({ detail: 'Entrenamiento no encontrado' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
