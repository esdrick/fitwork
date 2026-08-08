import { NextResponse } from 'next/server'
import { searchUsdaFoods } from '@/lib/services/nutritionService'

export async function GET(req) {
  const { searchParams } = new URL(req.url)
  const query = searchParams.get('query') || ''
  const pageSize = parseInt(searchParams.get('page_size') || '10', 10)

  if (query.length < 2) {
    return NextResponse.json([])
  }

  const results = await searchUsdaFoods(query, pageSize)
  return NextResponse.json(results)
}
