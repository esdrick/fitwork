import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
  },
  global: {
    fetch: async (url, options) => {
      try {
        return await fetch(url, options)
      } catch (err) {
        if (typeof window !== 'undefined' && String(url).includes('grant_type=refresh_token')) {
          try {
            Object.keys(localStorage).forEach((k) => {
              if (k.startsWith('sb-') && k.endsWith('-auth-token')) {
                localStorage.removeItem(k)
              }
            })
          } catch {}
        }
        throw err
      }
    },
  },
})
