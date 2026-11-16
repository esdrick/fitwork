import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { deleteMeal } from '@/lib/services/nutritionService'

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const success = await deleteMeal(parseInt(id, 10), user.id, client)
  if (!success) {
    return NextResponse.json({ detail: 'Comida no encontrada o no pertenece al usuario' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
