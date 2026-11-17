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

    // Obtener el peso corporal más reciente de body_weights para mantener sincronizado el perfil
    const { data: latestBw } = await client
      .from('body_weights')
      .select('weight_kg')
      .eq('user_id', user.id)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (latestBw?.weight_kg) {
      dbUser.weight_kg = latestBw.weight_kg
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

    const userUpdates = {}
    if (body.full_name !== undefined) userUpdates.full_name = body.full_name
    if (body.username !== undefined) userUpdates.username = body.username
    if (body.age !== undefined) userUpdates.age = body.age
    if (body.height_cm !== undefined) userUpdates.height_cm = body.height_cm
    if (body.fitness_goal !== undefined) userUpdates.fitness_goal = body.fitness_goal
    if (body.experience_level !== undefined) userUpdates.experience_level = body.experience_level
    if (body.onboarding_completed !== undefined) userUpdates.onboarding_completed = body.onboarding_completed

    let updated = {}
    if (Object.keys(userUpdates).length > 0) {
      const { data, error } = await client
        .from('users')
        .update(userUpdates)
        .eq('id', user.id)
        .select()
        .single()

      if (error) {
        return NextResponse.json({ detail: error.message }, { status: 400 })
      }
      updated = data || {}
    } else {
      const { data } = await client.from('users').select('*').eq('id', user.id).single()
      updated = data || {}
    }

    // Si viene weight_kg, registrar o actualizar en body_weights
    if (body.weight_kg !== undefined && body.weight_kg !== null && !isNaN(Number(body.weight_kg)) && Number(body.weight_kg) > 0) {
      const weightVal = Number(body.weight_kg)
      const todayStr = new Date().toISOString().split('T')[0]

      const { data: existingBw } = await client
        .from('body_weights')
        .select('id')
        .eq('user_id', user.id)
        .eq('date', todayStr)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (existingBw?.id) {
        await client
          .from('body_weights')
          .update({ weight_kg: weightVal, notes: 'Actualizado desde el perfil' })
          .eq('id', existingBw.id)
      } else {
        await client
          .from('body_weights')
          .insert([{
            user_id: user.id,
            date: todayStr,
            weight_kg: weightVal,
            notes: 'Actualizado desde el perfil',
          }])
      }

      updated.weight_kg = weightVal
    } else {
      const { data: latestBw } = await client
        .from('body_weights')
        .select('weight_kg')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (latestBw?.weight_kg) {
        updated.weight_kg = latestBw.weight_kg
      }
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
