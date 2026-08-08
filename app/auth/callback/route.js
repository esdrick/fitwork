import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getSiteUrl } from '@/lib/supabase/siteUrl'

export async function GET(request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = requestUrl.searchParams.get('next') || '/'
  const siteUrl = getSiteUrl()

  if (code) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      if (next === 'reset-password' || next === '/reset-password') {
        return NextResponse.redirect(`${siteUrl}/?recovery=true`)
      }
      return NextResponse.redirect(`${siteUrl}${next.startsWith('/') ? next : `/${next}`}`)
    }
  }

  return NextResponse.redirect(siteUrl)
}
