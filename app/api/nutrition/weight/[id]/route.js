import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { deleteBodyWeight } from '@/lib/services/nutritionService'

export async function DELETE(req, { params }) {
  const { id } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const success = await deleteBodyWeight(parseInt(id, 10), user.id)
  if (!success) {
    return NextResponse.json({ detail: 'Registro no encontrado' }, { status: 404 })
  }

  return new NextResponse(null, { status: 204 })
}
