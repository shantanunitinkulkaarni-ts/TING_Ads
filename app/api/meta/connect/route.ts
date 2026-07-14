import { NextRequest, NextResponse } from 'next/server'
import { createMetaOAuthState, getMetaOAuthUrl } from '@/lib/meta/oauth'
import { getAuthContext } from '@/lib/apiAuth'
import { getSupabaseAdmin } from '@/lib/supabase'

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error
    
    const authUrl = getMetaOAuthUrl(createMetaOAuthState(auth.user.id))
    
    return NextResponse.json({ authUrl })
  } catch (err) {
    console.error('Meta connect error:', err)
    return NextResponse.json({ error: 'Failed to generate auth URL' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error
    const supabase = getSupabaseAdmin()
    
    await supabase
      .from('ads_users')
      .update({
        meta_business_id: null,
        meta_access_token: null,
        meta_token_expires_at: null,
        meta_page_id: null,
        meta_waba_id: null
      })
      .eq('id', auth.user.id)
    
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Meta disconnect error:', err)
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
  }
}
