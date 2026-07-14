import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin, type Campaign } from '@/lib/supabase'
import { createHmac } from 'crypto'

const META_APP_SECRET = process.env.META_APP_SECRET!

function verifySignature(payload: string, signature: string): boolean {
  const expectedSignature = 'sha1=' + 
    createHmac('sha1', META_APP_SECRET)
      .update(payload)
      .digest('hex')
  
  return signature === expectedSignature
}

export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get('x-hub-signature') || ''
    const payload = await req.text()
    
    if (!verifySignature(payload, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
    
    const body = JSON.parse(payload)
    
    const entry = body.entry?.[0]
    const changes = entry?.changes?.[0]
    
    if (changes?.field === 'leadgen') {
      await handleLeadgen(changes.value)
    } else if (changes?.field === 'campaign_status') {
      await handleCampaignStatus(changes.value)
    }
    
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Webhook error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('hub.mode')
  const token = req.nextUrl.searchParams.get('hub.verify_token')
  const challenge = req.nextUrl.searchParams.get('hub.challenge')
  
  const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN!
  
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 })
  }
  
  return NextResponse.json({ error: 'Verification failed' }, { status: 403 })
}

async function handleLeadgen(value: any) {
  const supabase = getSupabaseAdmin()
  
  const leadgenData = value
  const campaignId = leadgenData.campaign_id
  
  const { data: campaign } = await supabase
    .from('campaigns')
    .select('id, user_id')
    .eq('meta_campaign_id', campaignId)
    .single()
  
  if (!campaign) {
    console.error('Campaign not found for lead:', campaignId)
    return
  }
  
  const fields = leadgenData.field_data || []
  const nameField = fields.find((f: any) => f.name === 'full_name')
  const phoneField = fields.find((f: any) => f.name === 'phone_number')
  const emailField = fields.find((f: any) => f.name === 'email')
  
  await supabase
    .from('ads_leads')
    .insert({
      campaign_id: campaign.id,
      user_id: campaign.user_id,
      name: nameField?.values?.[0] || 'Unknown',
      phone: phoneField?.values?.[0] || null,
      email: emailField?.values?.[0] || null,
      source: 'lead_form',
      meta_lead_id: leadgenData.leadgen_id
    })
  
  await supabase.rpc('increment_campaign_leads', { campaign_id: campaign.id })
  
  console.log(`New lead for campaign ${campaign.id}:`, nameField?.values?.[0])
}

async function handleCampaignStatus(value: any) {
  const supabase = getSupabaseAdmin()
  
  const campaignId = value.campaign_id
  const status = value.status
  
  if (!campaignId || !status) return
  
  const statusMap: Record<string, Campaign['status']> = {
    'ACTIVE': 'active',
    'PAUSED': 'paused',
    'COMPLETED': 'completed',
    'REJECTED': 'rejected'
  }
  
  const dbStatus = statusMap[status]
  if (!dbStatus) return
  
  await supabase
    .from('campaigns')
    .update({
      status: dbStatus,
      rejected_reason: status === 'REJECTED' ? value.rejection_reason : null
    })
    .eq('meta_campaign_id', campaignId)
  
  console.log(`Campaign ${campaignId} status updated to ${dbStatus}`)
}
