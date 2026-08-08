import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { updateDailyLog } from '@/lib/services/wellnessService'

export async function PATCH(req, { params }) {
  const { date } = await params
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const updated = await updateDailyLog(user.id, date, body)
  if (!updated) {
    return NextResponse.json({ detail: 'Registro no encontrado' }, { status: 404 })
  }

  return NextResponse.json(updated)
}
