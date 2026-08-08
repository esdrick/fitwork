import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { deleteMeal } from '@/lib/services/nutritionService'

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const success = await deleteMeal(user.id, parseInt(id, 10))
  if (!success) {
    return NextResponse.json({ detail: 'Comida no encontrada o no pertenece al usuario' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
