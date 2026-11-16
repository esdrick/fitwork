import { NextResponse } from 'next/server'
import { getCurrentUser, createScopedClient } from '@/lib/supabase/server'
import { getAdminClient } from '@/lib/supabase/admin'

export async function GET(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const client = createScopedClient(req.headers.get('authorization'))
    const { data: dbUser, error } = await client.from('users').select('*').eq('id', user.id).maybeSingle()

    if (error) {
      return NextResponse.json(
        { detail: 'La base de datos de Supabase no está respondiendo o se encuentra pausada.' },
        { status: 503 }
      )
    }

    if (!dbUser) {
      const newUser = {
        id: user.id,
        email: user.email,
        username: user.user_metadata?.username || user.email?.split('@')[0] || 'user',
        full_name: user.user_metadata?.full_name || '',
        onboarding_completed: false,
      }
      await client.from('users').insert([newUser])
      return NextResponse.json(newUser)
    }

    return NextResponse.json(dbUser)
  } catch (err) {
    return NextResponse.json(
      { detail: 'No se pudo conectar con la base de datos. Verifica el estado de Supabase.' },
      { status: 503 }
    )
  }
}

export async function PUT(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const body = await req.json()
    const client = createScopedClient(req.headers.get('authorization'))

    const { data: updated, error } = await client
      .from('users')
      .update({
        full_name: body.full_name,
        username: body.username,
        age: body.age,
        height_cm: body.height_cm,
        weight_kg: body.weight_kg,
        fitness_goal: body.fitness_goal,
        experience_level: body.experience_level,
        onboarding_completed: body.onboarding_completed,
      })
      .eq('id', user.id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ detail: error.message }, { status: 400 })
    }

    return NextResponse.json(updated)
  } catch (err) {
    return NextResponse.json(
      { detail: 'Error de conexión con el servidor' },
      { status: 503 }
    )
  }
}

export async function DELETE(req) {
  try {
    const user = await getCurrentUser(req)
    if (!user) {
      return NextResponse.json({ detail: 'No autenticado' }, { status: 401 })
    }

    const admin = getAdminClient()
    await admin.from('users').delete().eq('id', user.id)
    await admin.auth.admin.deleteUser(user.id)

    return new NextResponse(null, { status: 204 })
  } catch (err) {
    return NextResponse.json(
      { detail: 'Error de conexión con el servidor' },
      { status: 503 }
    )
  }
}
