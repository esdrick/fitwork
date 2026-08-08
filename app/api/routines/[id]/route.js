import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getRoutineById, updateRoutine, deleteRoutine } from '@/lib/services/routineService'

export async function GET(req, { params }) {
  const { id } = await params
  const routine = await getRoutineById(parseInt(id, 10))
  if (!routine) {
    return NextResponse.json({ detail: 'Rutina no encontrada' }, { status: 404 })
  }

  return NextResponse.json(routine)
}

export async function PUT(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const updated = await updateRoutine(parseInt(id, 10), body, user.id)
  if (!updated) {
    return NextResponse.json({ detail: 'Rutina no encontrada o sin permisos' }, { status: 404 })
  }

  return NextResponse.json(updated)
}

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const success = await deleteRoutine(parseInt(id, 10), user.id)
  if (!success) {
    return NextResponse.json({ detail: 'Rutina no encontrada o sin permisos' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
