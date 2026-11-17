import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { deleteBodyWeight } from '@/lib/services/nutritionService'

export async function DELETE(req, { params }) {
  try {
    const { id } = await params
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const success = await deleteBodyWeight(parseInt(id, 10), user.id, client)
    if (!success) {
      return NextResponse.json({ detail: 'Registro no encontrado' }, { status: 404 })
    }

    return new NextResponse(null, { status: 204 })
  } catch (err) {
    console.error('Error DELETE /api/nutrition/weight/[id]:', err)
    return NextResponse.json({ detail: err.message || 'Error al eliminar el registro de peso' }, { status: 500 })
  }
}
