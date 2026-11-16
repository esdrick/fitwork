import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getFoods, searchUsdaFoods } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const { searchParams } = new URL(req.url)
  const query = searchParams.get('query') || ''
  const includeUsda = searchParams.get('include_usda') !== 'false'
  const pageSize = parseInt(searchParams.get('page_size') || '10', 10)

  if (query.length < 2) {
    return NextResponse.json({ local: [], usda: [], usda_available: false })
  }

  const localFoods = await getFoods(null, query, client)
  let usdaFoods = []
  let usdaAvailable = false

  if (includeUsda) {
    usdaFoods = await searchUsdaFoods(query, pageSize)
    usdaAvailable = usdaFoods.length > 0
  }

  return NextResponse.json({
    local: localFoods,
    usda: usdaFoods,
    usda_available: usdaAvailable,
  })
}
