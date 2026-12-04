import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { generateWeeklyAnalysis } from '@/lib/services/coachService'

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  let body
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ detail: 'Body JSON inválido' }, { status: 400 })
  }

  const weekData = body?.weekData
  if (!weekData || typeof weekData !== 'object') {
    return NextResponse.json({ detail: 'Faltan datos de la semana' }, { status: 400 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const analysis = await generateWeeklyAnalysis(user.id, weekData, client)
  if (!analysis) {
    return NextResponse.json({ analysis: null, fallback: true })
  }

  return NextResponse.json({ analysis })
}
