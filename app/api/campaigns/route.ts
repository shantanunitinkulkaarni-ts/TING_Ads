export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'
import { getAuthContext, forbidden } from '@/lib/apiAuth'
import crypto from 'crypto'

async function verifyAdsUserPin(userId: string, pin: string): Promise<boolean> {
  const supabase = getSupabaseAdmin()
  const { data } = await supabase
    .from('ads_users')
    .select('pin_hash')
    .eq('id', userId)
    .single()

  if (!data?.pin_hash) {
    // No PIN set — default "1234" for new users
    return pin === '1234'
  }

  const hash = crypto.createHash('sha256').update(pin).digest('hex')
  const stored = data.pin_hash.startsWith('sha256$')
    ? data.pin_hash.slice('sha256$'.length)
    : data.pin_hash

  const a = Buffer.from(hash)
  const b = Buffer.from(stored)
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

function mapObjective(objective?: string): string {
  switch (objective) {
    case 'lead_generation': return 'OUTCOME_LEADS'
    case 'traffic': return 'OUTCOME_TRAFFIC'
    case 'whatsapp': return 'OUTCOME_ENGAGEMENT'
    default: return 'OUTCOME_LEADS'
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const supabase = getSupabaseAdmin()

    const { pin, ...campaignData } = await req.json()

    if (!pin) {
      return NextResponse.json({ error: 'PIN required to publish' }, { status: 400 })
    }

    const valid = await verifyAdsUserPin(auth.user.id, pin)
    if (!valid) {
      return NextResponse.json({ error: 'Invalid PIN' }, { status: 403 })
    }

    const { data: user } = await supabase
      .from('ads_users')
      .select('meta_business_id, meta_access_token, meta_page_id, business_name')
      .eq('id', auth.user.id)
      .single()

    if (!user?.meta_business_id) {
      return NextResponse.json({ error: 'Connect your Meta account first' }, { status: 400 })
    }

    if (!user?.meta_access_token) {
      return NextResponse.json({ error: 'Meta access token missing. Reconnect your account.' }, { status: 400 })
    }

    const campaignRecord: Record<string, any> = {
      user_id: auth.user.id,
      name: campaignData.name || `${user.business_name || 'Business'} Campaign`,
      objective: campaignData.objective || 'lead_generation',
      status: 'pending_review' as const,
      daily_budget: campaignData.budget || 200,
      start_date: new Date().toISOString().split('T')[0],
      end_date: campaignData.duration
        ? new Date(Date.now() + campaignData.duration * 86400000).toISOString().split('T')[0]
        : new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      targeting: {
        geo_locations: campaignData.location
          ? { cities: [{ key: campaignData.location }] }
          : { cities: [] },
        age_min: campaignData.age_min || 18,
        age_max: campaignData.age_max || 65,
        genders: campaignData.gender === 'male' ? [1] : campaignData.gender === 'female' ? [2] : [1, 2],
        interests: campaignData.interests || []
      },
      creative: campaignData.creative ? {
        primary_text: campaignData.creative.primary_text || '',
        headline: campaignData.creative.headline || '',
        call_to_action: campaignData.creative.call_to_action || 'SIGN_UP',
        image_description: campaignData.creative.image_description || '',
        image_url: campaignData.creative.image_url || ''
      } : {},
      leads_count: 0,
      impressions: 0,
      clicks: 0,
      spend: 0
    }

    const { data: campaign, error: campaignError } = await supabase
      .from('campaigns')
      .insert(campaignRecord)
      .select()
      .single()

    if (campaignError) {
      throw new Error(`Failed to create campaign: ${campaignError.message}`)
    }

    const jobPayload = {
      campaignId: campaign.id,
      accessToken: user.meta_access_token,
      businessId: user.meta_business_id,
      pageId: user.meta_page_id,
      campaignData: {
        name: campaign.name,
        objective: mapObjective(campaign.objective),
        daily_budget: campaign.daily_budget,
        start_date: campaign.start_date,
        end_date: campaign.end_date,
        targeting: campaign.targeting,
        creative: {
          ...campaign.creative,
          image_url: campaign.creative?.image_url || '',
          call_to_action: campaign.creative?.call_to_action || 'SIGN_UP'
        }
      }
    }

    const { error: jobError } = await supabase
      .from('jobs')
      .insert({
        user_id: auth.user.id,
        action: 'publish_campaign',
        campaign_id: campaign.id,
        payload: jobPayload,
        status: 'pending',
        idempotency_key: `publish_${campaign.id}_${Date.now()}`,
        max_attempts: 3
      })

    if (jobError) {
      console.error('Failed to create job:', jobError)
    }

    return NextResponse.json({
      success: true,
      campaign: {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        daily_budget: campaign.daily_budget
      }
    })
  } catch (err: any) {
    console.error('Campaign create error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await getAuthContext()
    if ('error' in auth) return auth.error

    const supabase = getSupabaseAdmin()

    const { data: campaigns } = await supabase
      .from('campaigns')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false })

    return NextResponse.json({ campaigns: campaigns || [] })
  } catch (err: any) {
    console.error('Campaigns fetch error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
