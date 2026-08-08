import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getProactiveInsight } from '@/lib/services/coachService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const response = await getProactiveInsight(user.id)
  return NextResponse.json({ response, actions: [] })
}
