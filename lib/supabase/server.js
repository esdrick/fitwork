import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

/**
 * Crea un cliente Supabase configurado con el Bearer token del usuario
 * para respetar las políticas de seguridad y auth en API Routes.
 */
export function createScopedClient(authHeader) {
  const token = authHeader?.replace('Bearer ', '').trim()
  
  return createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
    auth: {
      persistSession: false,
    },
  })
}

/**
 * Extrae y valida el usuario actual desde el header Authorization
 */
export async function getCurrentUser(req) {
  const authHeader = req.headers.get('authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null
  }
  
  const token = authHeader.replace('Bearer ', '').trim()
  const client = createClient(supabaseUrl, supabaseAnonKey)
  
  const { data: { user }, error } = await client.auth.getUser(token)
  if (error || !user) {
    return null
  }
  
  return user
}
