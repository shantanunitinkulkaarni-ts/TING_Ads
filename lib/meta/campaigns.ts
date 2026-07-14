const META_API_VERSION = 'v19.0'
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`
const APP_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://ads.convorian.in'

export interface CampaignDraft {
  name: string
  objective: 'OUTCOME_LEADS' | 'OUTCOME_TRAFFIC' | 'OUTCOME_ENGAGEMENT'
  daily_budget: number
  start_date: string
  end_date: string
  targeting: {
    geo_locations: { cities: Array<{ key: string }> }
    age_min: number
    age_max: number
    genders: number[]
    interests?: Array<{ id: string; name: string }>
  }
  creative: {
    image_url: string
    primary_text: string
    headline: string
    description?: string
    call_to_action: string
  }
  lead_form_id?: string
}

export interface CreatedCampaign {
  campaign_id: string
  ad_set_id: string
  ad_id: string
  status: string
}

export async function createCampaign(
  accessToken: string,
  businessId: string,
  draft: Omit<CampaignDraft, 'objective'> & { objective: string }
): Promise<CreatedCampaign> {
  const headers = { 'Content-Type': 'application/json' }
  
  const campaignRes = await fetch(`${META_API_BASE}/${businessId}/campaigns`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      name: draft.name,
      objective: draft.objective,
      status: 'PAUSED',
      special_ad_categories: [],
      access_token: accessToken
    })
  })
  
  if (!campaignRes.ok) {
    const error = await campaignRes.json()
    throw new Error(`Failed to create campaign: ${JSON.stringify(error)}`)
  }
  
  const campaign = await campaignRes.json()
  
  return {
    campaign_id: campaign.id,
    ad_set_id: '',
    ad_id: '',
    status: 'PAUSED'
  }
}

export async function createAdSet(
  accessToken: string,
  campaignId: string,
  accountId: string,
  draft: CampaignDraft
): Promise<string> {
  const dailyBudgetInCents = Math.round(draft.daily_budget * 100)
  
  const response = await fetch(`${META_API_BASE}/${accountId}/adsets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `${draft.name} - Ad Set`,
      campaign_id: campaignId,
      targeting: draft.targeting,
      daily_budget: dailyBudgetInCents,
      billing_event: 'IMPRESSIONS',
      optimization_goal: 'LEAD_GENERATION',
      start_time: draft.start_date,
      end_time: draft.end_date,
      status: 'PAUSED',
      access_token: accessToken
    })
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(`Failed to create ad set: ${JSON.stringify(error)}`)
  }
  
  const adSet = await response.json()
  return adSet.id
}

export async function createAdCreative(
  accessToken: string,
  accountId: string,
  draft: CampaignDraft
): Promise<string> {
  const response = await fetch(`${META_API_BASE}/${accountId}/adcreatives`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `${draft.name} - Creative`,
      object_story_spec: {
        link_data: {
          image_url: draft.creative.image_url,
          link: APP_URL,
          message: draft.creative.primary_text,
          name: draft.creative.headline,
          description: draft.creative.description || '',
          call_to_action: { type: draft.creative.call_to_action }
        },
        page_id: accountId
      },
      access_token: accessToken
    })
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(`Failed to create creative: ${JSON.stringify(error)}`)
  }
  
  const creative = await response.json()
  return creative.id
}

export async function createAd(
  accessToken: string,
  adSetId: string,
  creativeId: string,
  name: string
): Promise<string> {
  const response = await fetch(`${META_API_BASE}/${adSetId}/ads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: `${name} - Ad`,
      adset_id: adSetId,
      creative: { creative_id: creativeId },
      status: 'PAUSED',
      access_token: accessToken
    })
  })
  
  if (!response.ok) {
    const error = await response.json()
    throw new Error(`Failed to create ad: ${JSON.stringify(error)}`)
  }
  
  const ad = await response.json()
  return ad.id
}

export async function getCampaignStats(
  accessToken: string,
  campaignId: string
): Promise<{ impressions: number; clicks: number; spend: number }> {
  const response = await fetch(
    `${META_API_BASE}/${campaignId}/insights?fields=impressions,clicks,spend&access_token=${accessToken}`
  )
  
  if (!response.ok) {
    throw new Error('Failed to fetch campaign stats')
  }
  
  const data = await response.json()
  const insights = data.data?.[0] || {}
  
  return {
    impressions: parseInt(insights.impressions || '0'),
    clicks: parseInt(insights.clicks || '0'),
    spend: parseFloat(insights.spend || '0')
  }
}

export async function pauseCampaign(accessToken: string, campaignId: string): Promise<void> {
  await fetch(`${META_API_BASE}/${campaignId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: 'PAUSED',
      access_token: accessToken
    })
  })
}

export async function activateCampaign(accessToken: string, campaignId: string): Promise<void> {
  await fetch(`${META_API_BASE}/${campaignId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: 'ACTIVE',
      access_token: accessToken
    })
  })
}
