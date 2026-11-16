import { NextResponse } from 'next/server'
import { getPublicRoutines } from '@/lib/services/routineService'

export async function GET() {
  try {
    const routines = await getPublicRoutines()
    return NextResponse.json(routines)
  } catch (err) {
    console.error('Error en GET /api/routines/public:', err)
    return NextResponse.json({ detail: err.message || 'Error al cargar rutinas públicas' }, { status: 500 })
  }
}
