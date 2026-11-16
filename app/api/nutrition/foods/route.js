import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getFoods, createFood } from '@/lib/services/nutritionService'

export async function GET(req) {
  const client = createScopedClient(req.headers.get('authorization'))
  const { searchParams } = new URL(req.url)
  const category = searchParams.get('category')
  const search = searchParams.get('search')

  const foods = await getFoods(category, search, client)
  return NextResponse.json(foods)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const client = createScopedClient(req.headers.get('authorization'))
  const body = await req.json()
  const food = await createFood(body, client)
  return NextResponse.json(food, { status: 201 })
}
