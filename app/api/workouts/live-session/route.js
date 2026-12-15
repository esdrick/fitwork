import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getLiveSessionsByUser, upsertLiveSession, deleteLiveSession } from '@/lib/services/liveSessionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const sessions = await getLiveSessionsByUser(user.id, client)
  return NextResponse.json(sessions)
}

export async function PUT(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const { dateKey, ...payload } = body
  if (!dateKey) {
    return NextResponse.json({ detail: 'dateKey es requerido' }, { status: 400 })
  }

  await upsertLiveSession(user.id, dateKey, payload, client)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const { searchParams } = new URL(req.url)
  const dateKey = searchParams.get('dateKey')
  if (!dateKey) {
    return NextResponse.json({ detail: 'dateKey es requerido' }, { status: 400 })
  }

  await deleteLiveSession(user.id, dateKey, client)
  return NextResponse.json({ ok: true })
}
