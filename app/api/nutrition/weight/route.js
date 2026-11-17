import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { logWeight, getWeightHistory } from '@/lib/services/nutritionService'

export async function GET(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const { searchParams } = new URL(req.url)
    const daysParam = searchParams.get('days')
    const days = daysParam !== null ? parseInt(daysParam, 10) : 365

    const history = await getWeightHistory(user.id, days, client)
    return NextResponse.json(history)
  } catch (err) {
    console.error('Error GET /api/nutrition/weight:', err)
    return NextResponse.json({ detail: err.message || 'Error al obtener historial de peso' }, { status: 500 })
  }
}

export async function POST(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const body = await req.json()
    if (!body || body.weight_kg === undefined || isNaN(Number(body.weight_kg)) || Number(body.weight_kg) <= 0) {
      return NextResponse.json({ detail: 'El peso es requerido y debe ser un número positivo válido' }, { status: 400 })
    }

    const entry = await logWeight(user.id, body, client)
    return NextResponse.json(entry, { status: 201 })
  } catch (err) {
    console.error('Error POST /api/nutrition/weight:', err)
    return NextResponse.json({ detail: err.message || 'Error al registrar peso' }, { status: 500 })
  }
}
