import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { logWeight, getWeightHistory } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const days = parseInt(searchParams.get('days') || '30', 10)

  const history = await getWeightHistory(user.id, days)
  return NextResponse.json(history)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const entry = await logWeight(user.id, body)
  return NextResponse.json(entry, { status: 201 })
}
