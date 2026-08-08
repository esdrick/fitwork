import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getLogsRange, upsertDailyLog } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start')
  const end = searchParams.get('end')

  const logs = await getLogsRange(user.id, start, end)
  return NextResponse.json(logs)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const log = await upsertDailyLog(user.id, body)
  return NextResponse.json(log, { status: 201 })
}
