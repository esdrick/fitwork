import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getNutritionGoals, updateNutritionGoals } from '@/lib/services/nutritionService'

export async function GET(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const goals = await getNutritionGoals(user.id, client)
    return NextResponse.json(goals)
  } catch (err) {
    console.error('[GET /api/nutrition/goals]', err)
    return NextResponse.json({ detail: err?.message || 'Error al obtener metas' }, { status: 500 })
  }
}

export async function PUT(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const body = await req.json()
    const updated = await updateNutritionGoals(user.id, body, client)
    return NextResponse.json(updated)
  } catch (err) {
    console.error('[PUT /api/nutrition/goals]', err)
    return NextResponse.json({ detail: err?.message || 'Error al actualizar metas' }, { status: 500 })
  }
}
