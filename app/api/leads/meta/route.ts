export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { sendNewLeadAlert } from '@/lib/email'

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin()
    const body = await req.json()

    const { campaign_id, user_id, name, phone, email, meta_lead_id } = body

    if (!user_id) {
      return NextResponse.json({ error: 'user_id required' }, { status: 400 })
    }

    if (!campaign_id) {
      return NextResponse.json({ error: 'campaign_id required' }, { status: 400 })
    }

    const { data: campaign } = await supabase
      .from('campaigns')
      .select('id, user_id, name')
      .eq('id', campaign_id)
      .eq('user_id', user_id)
      .single()

    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    }

    const { data: lead, error: insertError } = await supabase
      .from('ads_leads')
      .insert({
        campaign_id,
        user_id,
        name: name || null,
        phone: phone || null,
        email: email || null,
        source: meta_lead_id ? 'lead_form' : 'whatsapp_click',
        meta_lead_id: meta_lead_id || null
      })
      .select()
      .single()

    if (insertError) {
      throw new Error(`Failed to save lead: ${insertError.message}`)
    }

    try { await supabase.rpc('increment_campaign_leads', { campaign_id }) } catch {}

    const { data: user } = await supabase
      .from('ads_users')
      .select('email, business_name')
      .eq('id', user_id)
      .single()

    if (user?.email) {
      await sendNewLeadAlert(user.email, name || undefined, user.business_name || 'your business', campaign.name)
    }

    return NextResponse.json({ success: true, lead })
  } catch (err: any) {
    console.error('Meta lead error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const mode = req.nextUrl.searchParams.get('hub.mode')
    const token = req.nextUrl.searchParams.get('hub.verify_token')
    const challenge = req.nextUrl.searchParams.get('hub.challenge')

    const verifyToken = process.env.META_LEADS_VERIFY_TOKEN || 'ting_ads_verify_2026'

    if (mode === 'subscribe' && token === verifyToken) {
      return new NextResponse(challenge, { status: 200 })
    }

    return NextResponse.json({ error: 'Verification failed' }, { status: 403 })
  } catch (err: any) {
    console.error('Meta webhook verify error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
