import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getTodayLog } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const log = await getTodayLog(user.id)
  return NextResponse.json(log)
}
