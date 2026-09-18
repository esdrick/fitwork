import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getUserConversations, createConversation } from '@/lib/services/coachService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const convs = await getUserConversations(user.id)
  return NextResponse.json(convs)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json().catch(() => ({}))
  const newConv = await createConversation(user.id, body.title || 'Nueva conversación')
  return NextResponse.json(newConv, { status: 201 })
}
