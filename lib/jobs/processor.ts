import { getSupabaseAdmin } from '@/lib/supabase'
import { createCampaign, createAdSet, createAdCreative, createAd, activateCampaign } from '@/lib/meta/campaigns'

const MAX_ATTEMPTS = 3
const RETRY_DELAY_MS = 5000

export interface JobPayload {
  campaignId: string
  accessToken: string
  businessId: string
  pageId: string
  campaignData: {
    name: string
    objective: string
    daily_budget: number
    start_date: string
    end_date: string
    targeting: Record<string, any>
    creative: Record<string, any>
  }
}

export async function processPendingJobs(): Promise<{ processed: number; failed: number }> {
  const supabase = getSupabaseAdmin()
  
  const { data: pendingJobs } = await supabase
    .from('jobs')
    .update({ status: 'processing' })
    .eq('status', 'pending')
    .lt('attempts', MAX_ATTEMPTS)
    .select('*, ads_users!inner(meta_access_token, meta_business_id, meta_page_id)')
  
  if (!pendingJobs || pendingJobs.length === 0) {
    return { processed: 0, failed: 0 }
  }
  
  const results = await Promise.allSettled(
    pendingJobs.map(job => processJob(job as any))
  )
  
  let processed = 0
  let failed = 0
  
  for (const result of results) {
    if (result.status === 'fulfilled') {
      processed++
    } else {
      failed++
    }
  }
  
  return { processed, failed }
}

async function processJob(job: any): Promise<void> {
  const supabase = getSupabaseAdmin()
  const jobId = job.id
  const action = job.action
  const payload = job.payload as JobPayload
  
  try {
    if (action === 'publish_campaign') {
      await handlePublishCampaign(jobId, payload, job.ads_users)
    } else if (action === 'pause_campaign') {
      await handlePauseCampaign(jobId, payload)
    } else if (action === 'resume_campaign') {
      await handleResumeCampaign(jobId, payload)
    } else if (action === 'sync_insights') {
      await handleSyncInsights(jobId, payload)
    } else {
      throw new Error(`Unknown action: ${action}`)
    }
    
    await supabase
      .from('jobs')
      .update({ status: 'done', updated_at: new Date().toISOString() })
      .eq('id', jobId)
  } catch (error: any) {
    const attempts = job.attempts + 1
    
    await supabase
      .from('jobs')
      .update({
        status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        attempts,
        last_error: error.message,
        updated_at: new Date().toISOString()
      })
      .eq('id', jobId)
    
    await supabase
      .from('error_logs')
      .insert({
        user_id: job.user_id,
        job_id: jobId,
        error_type: 'job_processing',
        error_message: error.message,
        error_details: { action, payload }
      })
    
    if (attempts >= MAX_ATTEMPTS) {
      throw error
    }
  }
}

async function handlePublishCampaign(
  jobId: string,
  payload: JobPayload,
  user: { meta_access_token: string; meta_business_id: string; meta_page_id: string }
): Promise<void> {
  const supabase = getSupabaseAdmin()
  const accessToken = user.meta_access_token
  const businessId = user.meta_business_id
  const pageId = user.meta_page_id
  
  const campaign = await createCampaign(accessToken, businessId, {
    name: payload.campaignData.name,
    objective: payload.campaignData.objective,
    ...payload.campaignData
  } as any)
  
  await supabase
    .from('campaigns')
    .update({ meta_campaign_id: campaign.campaign_id })
    .eq('id', payload.campaignId)
  
  const adSetId = await createAdSet(
    accessToken,
    campaign.campaign_id,
    businessId,
    payload.campaignData as any
  )
  
  await supabase
    .from('campaigns')
    .update({ meta_ad_set_id: adSetId })
    .eq('id', payload.campaignId)
  
  const creativeId = await createAdCreative(
    accessToken,
    pageId,
    payload.campaignData as any
  )
  
  const adId = await createAd(accessToken, adSetId, creativeId, payload.campaignData.name)
  
  await supabase
    .from('campaigns')
    .update({
      meta_ad_id: adId,
      status: 'pending_review'
    })
    .eq('id', payload.campaignId)
}

async function handlePauseCampaign(jobId: string, payload: JobPayload): Promise<void> {
  const supabase = getSupabaseAdmin()
  
  const { data: campaign } = await supabase
    .from('campaigns')
    .select('meta_campaign_id')
    .eq('id', payload.campaignId)
    .single()
  
  if (campaign?.meta_campaign_id) {
    const { pauseCampaign } = await import('@/lib/meta/campaigns')
    await pauseCampaign(payload.accessToken, campaign.meta_campaign_id)
  }
  
  await supabase
    .from('campaigns')
    .update({ status: 'paused' })
    .eq('id', payload.campaignId)
}

async function handleResumeCampaign(jobId: string, payload: JobPayload): Promise<void> {
  const supabase = getSupabaseAdmin()
  
  const { data: campaign } = await supabase
    .from('campaigns')
    .select('meta_campaign_id')
    .eq('id', payload.campaignId)
    .single()
  
  if (campaign?.meta_campaign_id) {
    await activateCampaign(payload.accessToken, campaign.meta_campaign_id)
  }
  
  await supabase
    .from('campaigns')
    .update({ status: 'active' })
    .eq('id', payload.campaignId)
}

async function handleSyncInsights(jobId: string, payload: JobPayload): Promise<void> {
  const supabase = getSupabaseAdmin()
  
  const { data: campaign } = await supabase
    .from('campaigns')
    .select('meta_campaign_id')
    .eq('id', payload.campaignId)
    .single()
  
  if (!campaign?.meta_campaign_id) return
  
  const { getCampaignStats } = await import('@/lib/meta/campaigns')
  const stats = await getCampaignStats(payload.accessToken, campaign.meta_campaign_id)
  
  await supabase
    .from('campaigns')
    .update({
      impressions: stats.impressions,
      clicks: stats.clicks,
      spend: stats.spend
    })
    .eq('id', payload.campaignId)
}
