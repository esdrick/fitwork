import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getExerciseById, updateExercise, deleteExercise } from '@/lib/services/exerciseService'

export async function GET(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  const client = createScopedClient(req.headers.get('authorization'))
  const exercise = await getExerciseById(parseInt(id, 10), user?.id, client)

  if (!exercise) {
    return NextResponse.json({ detail: 'Ejercicio no encontrado' }, { status: 404 })
  }

  return NextResponse.json(exercise)
}

export async function PUT(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const result = await updateExercise(parseInt(id, 10), body, user.id, client)

  if (result === null) return NextResponse.json({ detail: 'Ejercicio no encontrado' }, { status: 404 })
  if (result === 'system') return NextResponse.json({ detail: 'No puedes editar ejercicios del sistema' }, { status: 403 })
  if (result === 'forbidden') return NextResponse.json({ detail: 'No puedes editar ejercicios de otro usuario' }, { status: 403 })

  return NextResponse.json(result)
}

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const result = await deleteExercise(parseInt(id, 10), user.id, client)

  if (result === false) return NextResponse.json({ detail: 'Ejercicio no encontrado' }, { status: 404 })
  if (result === 'system') return NextResponse.json({ detail: 'No puedes eliminar ejercicios del sistema' }, { status: 403 })
  if (result === 'forbidden') return NextResponse.json({ detail: 'No puedes eliminar ejercicios de otro usuario' }, { status: 403 })

  return new NextResponse(null, { status: 204 })
}
