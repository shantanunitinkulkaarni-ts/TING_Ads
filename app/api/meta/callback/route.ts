import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { exchangeMetaCode, getLongLivedToken, getMetaUserPages, getMetaBusinessAccounts, verifyMetaOAuthState } from '@/lib/meta/oauth'
import { getAuthContext } from '@/lib/apiAuth'

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')
  
  if (error) {
    return NextResponse.redirect(new URL('/dashboard?error=meta_auth_failed', req.url))
  }
  
  if (!code || !state) {
    return NextResponse.redirect(new URL('/dashboard?error=invalid_callback', req.url))
  }
  
  try {
    const supabase = getSupabaseAdmin()
    
    let userId: string
    try {
      userId = verifyMetaOAuthState(state)
    } catch {
      return NextResponse.redirect(new URL('/dashboard?error=invalid_meta_state', req.url))
    }

    const auth = await getAuthContext()
    if ('error' in auth) {
      return NextResponse.redirect(new URL('/login?error=auth_required', req.url))
    }
    if (!auth.isSuperadmin && auth.user.id !== userId) {
      return NextResponse.redirect(new URL('/dashboard?error=meta_state_mismatch', req.url))
    }
    
    const { data: user } = await supabase
      .from('ads_users')
      .select('id')
      .eq('id', userId)
      .single()
    
    if (!user) {
      return NextResponse.redirect(new URL('/login?error=user_not_found', req.url))
    }
    
    const tokenData = await exchangeMetaCode(code)
    
    const longLivedToken = await getLongLivedToken(tokenData.access_token)
    
    const pages = await getMetaUserPages(longLivedToken.access_token)
    const businesses = await getMetaBusinessAccounts(longLivedToken.access_token)
    
    const primaryPage = pages.data?.[0]
    const primaryBusiness = businesses.data?.[0]
    
    const expiresAt = new Date(Date.now() + longLivedToken.expires_in * 1000)
    
    await supabase
      .from('ads_users')
      .update({
        meta_business_id: primaryBusiness?.id || null,
        meta_access_token: longLivedToken.access_token,
        meta_token_expires_at: expiresAt.toISOString(),
        meta_page_id: primaryPage?.id || null
      })
      .eq('id', userId)
    
    return NextResponse.redirect(new URL('/dashboard?meta=connected', req.url))
  } catch (err: any) {
    console.error('Meta OAuth callback error:', err)
    return NextResponse.redirect(new URL(`/dashboard?error=${encodeURIComponent(err.message)}`, req.url))
  }
}
