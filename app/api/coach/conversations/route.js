import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getUserConversations, createConversation } from '@/lib/services/coachService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const convs = await getUserConversations(user.id, client)
  return NextResponse.json(convs)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json().catch(() => ({}))
  const newConv = await createConversation(user.id, body.title || 'Nueva conversación', client)
  return NextResponse.json(newConv, { status: 201 })
}
