import { NextResponse } from 'next/server'
import { getPublicRoutines } from '@/lib/services/routineService'

export async function GET() {
  const routines = await getPublicRoutines()
  return NextResponse.json(routines)
}
