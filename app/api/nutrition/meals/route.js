import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/supabase/server'
import { getMeals, createMeal } from '@/lib/services/nutritionService'

export async function GET(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const date = searchParams.get('date')
  const startDate = searchParams.get('start_date')
  const endDate = searchParams.get('end_date')

  const meals = await getMeals(user.id, date, startDate, endDate)
  return NextResponse.json(meals)
}

export async function POST(req) {
  const user = await getCurrentUser(req)
  if (!user) {
    return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
  }

  const body = await req.json()
  const meal = await createMeal(user.id, body)
  return NextResponse.json(meal, { status: 201 })
}
