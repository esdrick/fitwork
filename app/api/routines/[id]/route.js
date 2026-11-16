import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getRoutineById, updateRoutine, deleteRoutine } from '@/lib/services/routineService'

export async function GET(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  const client = createScopedClient(req.headers.get('authorization'))
  const routine = await getRoutineById(parseInt(id, 10), client)
  if (!routine) {
    return NextResponse.json({ detail: 'Rutina no encontrada' }, { status: 404 })
  }

  if (!routine.is_public && !routine.is_system) {
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }
    if (routine.user_id !== user.id) {
      return NextResponse.json({ detail: 'No tienes permiso para ver esta rutina' }, { status: 403 })
    }
  }

  return NextResponse.json(routine)
}

export async function PUT(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const updated = await updateRoutine(parseInt(id, 10), body, user.id, client)
  if (updated === 'system') {
    return NextResponse.json({ detail: 'No puedes editar rutinas del sistema' }, { status: 403 })
  }
  if (updated === 'forbidden') {
    return NextResponse.json({ detail: 'No puedes editar rutinas de otro usuario' }, { status: 403 })
  }
  if (!updated) {
    return NextResponse.json({ detail: 'Rutina no encontrada' }, { status: 404 })
  }

  return NextResponse.json(updated)
}

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const result = await deleteRoutine(parseInt(id, 10), user.id, client)
  if (result === 'system') {
    return NextResponse.json({ detail: 'No puedes eliminar rutinas del sistema' }, { status: 403 })
  }
  if (result === 'forbidden') {
    return NextResponse.json({ detail: 'No puedes eliminar rutinas de otro usuario' }, { status: 403 })
  }
  if (!result) {
    return NextResponse.json({ detail: 'Rutina no encontrada' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
