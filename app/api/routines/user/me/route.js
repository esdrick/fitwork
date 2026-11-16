import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getRoutinesByUser } from '@/lib/services/routineService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const routines = await getRoutinesByUser(user.id, client)
  return NextResponse.json(routines)
}
