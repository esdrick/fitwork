import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { savePublicRoutine } from '@/lib/services/routineService'

export async function POST(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const newRoutine = await savePublicRoutine(parseInt(id, 10), user.id, client)
  if (!newRoutine) {
    return NextResponse.json({ detail: 'Rutina pública no encontrada' }, { status: 404 })
  }

  return NextResponse.json(newRoutine, { status: 201 })
}
