import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getWellnessSummary } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const summary = await getWellnessSummary(user.id)
  return NextResponse.json(summary)
}
