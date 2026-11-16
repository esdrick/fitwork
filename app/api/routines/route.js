import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getRoutinesByUser, createRoutine } from '@/lib/services/routineService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const routines = await getRoutinesByUser(user.id, client)
  return NextResponse.json(routines)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const routine = await createRoutine(body, user.id, client)
  return NextResponse.json(routine, { status: 201 })
}
