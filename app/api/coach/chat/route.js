import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { chatWithCoach } from '@/lib/services/coachService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const result = await chatWithCoach(
    user.id,
    body.message,
    body.history || [],
    body.conversation_id || null
  )
  return NextResponse.json(result)
}
