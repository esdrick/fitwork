import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { chatWithCoach } from '@/lib/services/coachService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const message = typeof body?.message === 'string' ? body.message.trim() : ''
  if (!message) {
    return NextResponse.json({ detail: 'El mensaje es obligatorio' }, { status: 400 })
  }
  if (message.length > 4000) {
    return NextResponse.json({ detail: 'El mensaje es demasiado largo (máximo 4000 caracteres)' }, { status: 400 })
  }

  const rawHistory = Array.isArray(body?.history) ? body.history : []
  const sanitizedHistory = rawHistory
    .filter(h => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
    .slice(-20)
    .map(h => ({ role: h.role, content: h.content.slice(0, 4000) }))

  const result = await chatWithCoach(
    user.id,
    message,
    sanitizedHistory,
    body?.conversation_id || null,
    client
  )
  return NextResponse.json(result)
}
