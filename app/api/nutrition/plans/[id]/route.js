import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { setActivePlan, deletePlan } from '@/lib/services/nutritionPlanService'

export async function PUT(req, { params }) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { id } = await params
  const updated = await setActivePlan(user.id, id)
  return NextResponse.json(updated)
}

export async function DELETE(req, { params }) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { id } = await params
  await deletePlan(user.id, id)
  return new NextResponse(null, { status: 204 })
}
