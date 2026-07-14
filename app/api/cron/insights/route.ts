export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase'

const CRON_SECRET = process.env.CRON_SECRET

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  const secret = authHeader?.replace('Bearer ', '')
  
  if (!CRON_SECRET || secret !== CRON_SECRET) {
    const querySecret = req.nextUrl.searchParams.get('secret')
    if (!CRON_SECRET || querySecret !== CRON_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }
  
  try {
    const supabase = getSupabaseAdmin()
    
    const { data: campaigns } = await supabase
      .from('campaigns')
      .select('id, user_id, meta_campaign_id')
      .eq('status', 'active')
      .not('meta_campaign_id', 'is', null)
    
    if (!campaigns || campaigns.length === 0) {
      return NextResponse.json({ success: true, synced: 0 })
    }
    
    const { data: users } = await supabase
      .from('ads_users')
      .select('id, meta_access_token')
      .in('id', campaigns.map(c => c.user_id))
    
    const userTokens: Record<string, string> = {}
    users?.forEach(u => {
      if (u.meta_access_token) {
        userTokens[u.id] = u.meta_access_token
      }
    })
    
    let synced = 0
    
    for (const campaign of campaigns) {
      if (!campaign.meta_campaign_id) continue
      
      const accessToken = userTokens[campaign.user_id]
      if (!accessToken) continue
      
      try {
        const stats = await fetchCampaignStats(campaign.meta_campaign_id, accessToken)
        
        await supabase
          .from('campaigns')
          .update({
            impressions: stats.impressions,
            clicks: stats.clicks,
            spend: stats.spend
          })
          .eq('id', campaign.id)
        
        synced++
      } catch (err) {
        console.error(`Failed to sync campaign ${campaign.id}:`, err)
      }
    }
    
    return NextResponse.json({
      success: true,
      synced,
      timestamp: new Date().toISOString()
    })
  } catch (error: any) {
    console.error('Insights sync error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

async function fetchCampaignStats(
  campaignId: string,
  accessToken: string
): Promise<{ impressions: number; clicks: number; spend: number }> {
  const response = await fetch(
    `https://graph.facebook.com/v19.0/${campaignId}/insights?fields=impressions,clicks,spend&access_token=${accessToken}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to fetch insights')
  }
  
  const data = await response.json()
  const insights = data.data?.[0] || {}
  
  return {
    impressions: parseInt(insights.impressions || '0'),
    clicks: parseInt(insights.clicks || '0'),
    spend: parseFloat(insights.spend || '0')
  }
}
