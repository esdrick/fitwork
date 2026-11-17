import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getLogsRange, upsertDailyLog } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const { searchParams } = new URL(req.url)
  const start = searchParams.get('start')
  const end = searchParams.get('end')

  const logs = await getLogsRange(user.id, start, end, client)
  return NextResponse.json(logs)
}

export async function POST(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const body = await req.json()
    const log = await upsertDailyLog(user.id, body, client)
    return NextResponse.json(log, { status: 201 })
  } catch (err) {
    console.error('Error en POST /api/wellness/logs:', err)
    return NextResponse.json({ detail: err.message || 'Error al guardar el check-in' }, { status: 500 })
  }
}
