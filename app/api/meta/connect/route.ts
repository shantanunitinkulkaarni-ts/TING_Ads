import { NextRequest, NextResponse } from 'next/server'
import { getMetaOAuthUrl } from '@/lib/meta/oauth'

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json()
    
    if (!userId) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 })
    }
    
    const authUrl = getMetaOAuthUrl(userId)
    
    return NextResponse.json({ authUrl })
  } catch (err) {
    console.error('Meta connect error:', err)
    return NextResponse.json({ error: 'Failed to generate auth URL' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await req.json()
    
    const supabase = require('@/lib/supabase').getSupabaseAdmin()
    
    await supabase
      .from('ads_users')
      .update({
        meta_business_id: null,
        meta_access_token: null,
        meta_token_expires_at: null,
        meta_page_id: null,
        meta_waba_id: null
      })
      .eq('id', userId)
    
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Meta disconnect error:', err)
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
  }
}
