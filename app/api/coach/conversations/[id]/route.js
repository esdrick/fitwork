import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getConversation, deleteConversation } from '@/lib/services/coachService'

export async function GET(req, { params }) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const { id } = await params
  const conv = await getConversation(user.id, id, client)
  if (!conv) {
    return NextResponse.json({ detail: 'Conversación no encontrada' }, { status: 404 })
  }
  return NextResponse.json(conv)
}

export async function DELETE(req, { params }) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const { id } = await params
  const success = await deleteConversation(user.id, id, client)
  if (!success) {
    return NextResponse.json({ detail: 'Conversación no encontrada' }, { status: 404 })
  }
  return NextResponse.json({ message: 'Conversación eliminada exitosamente' })
}
