import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getConsistencyIndex } from '@/lib/services/wellnessService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const refDate = searchParams.get('ref_date')

  const consistency = await getConsistencyIndex(user.id, refDate)
  return NextResponse.json(consistency)
}
