import type { SupabaseClient } from "@supabase/supabase-js";

import { ApiError } from "@/lib/backend";
import { buildDevMetaRefs, isDevMetaEnabled, syncDevCampaignStats } from "@/lib/dev-meta";
import { buildDefaultMetaDraft, createMetaCampaign, getMetaCampaignDelivery, getMetaCampaignStats, setMetaCampaignStatus, updateMetaAdSetBudget } from "@/lib/meta/campaigns";

export type JobProcessingResult = {
  processed: number;
  failed: number;
};

export type InsightEnqueueResult = {
  queued: number;
};

const MAX_JOBS_PER_RUN = 5;

export async function processQueuedJobs(admin: SupabaseClient): Promise<JobProcessingResult> {
  return processQueuedJobsForBusiness(admin);
}

export async function processQueuedJobsForBusiness(
  admin: SupabaseClient,
  businessId?: string,
): Promise<JobProcessingResult> {
  let query = admin
    .from("job_queue")
    .select("id, business_id, job_type, payload, retry_count")
    .eq("status", "queued")
    .lte("available_at", new Date().toISOString())
    .order("created_at", { ascending: true });
  if (businessId) {
    query = query.eq("business_id", businessId);
  }
  const { data: jobs, error } = await query.limit(MAX_JOBS_PER_RUN);
  if (error) throw error;

  let processed = 0;
  let failed = 0;
  for (const job of jobs ?? []) {
    try {
      await admin
        .from("job_queue")
        .update({ status: "processing", locked_at: new Date().toISOString() })
        .eq("id", job.id);
      await processOneJob(admin, job as QueuedJob);
      await admin
        .from("job_queue")
        .update({ status: "completed", completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", job.id);
      processed += 1;
    } catch (error) {
      failed += 1;
      const retryCount = Number(job.retry_count ?? 0) + 1;
      const finalFailure = retryCount >= 3;
      await admin
        .from("job_queue")
        .update({
          status: finalFailure ? "failed" : "queued",
          retry_count: retryCount,
          last_error: error instanceof Error ? error.message : "Unknown job error",
          available_at: retryAt(retryCount),
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      if (finalFailure) {
        await markCampaignFailedForJob(admin, job as QueuedJob);
      }
    }
  }

  return { processed, failed };
}

export async function enqueueInsightSyncJobs(admin: SupabaseClient, now = new Date()): Promise<InsightEnqueueResult> {
  return enqueueInsightSyncJobsForBusiness(admin, undefined, now);
}

export async function enqueueInsightSyncJobsForBusiness(
  admin: SupabaseClient,
  businessId?: string,
  now = new Date(),
): Promise<InsightEnqueueResult> {
  let query = admin
    .from("campaigns")
    .select("id, business_id, meta_campaign_id")
    .in("status", ["live", "in_review"])
    .not("meta_campaign_id", "is", null);
  if (businessId) {
    query = query.eq("business_id", businessId);
  }
  const { data: campaigns, error } = await query;
  if (error) throw error;

  const bucket = now.toISOString().slice(0, 13);
  let queued = 0;
  for (const campaign of campaigns ?? []) {
    const idempotencyKey = buildInsightSyncIdempotencyKey(campaign.id as string, bucket);
    const { error: jobError } = await admin.from("job_queue").upsert(
      {
        business_id: campaign.business_id,
        job_type: "sync_insights",
        payload: { campaign_id: campaign.id },
        idempotency_key: idempotencyKey,
      },
      { onConflict: "idempotency_key", ignoreDuplicates: true },
    );
    if (jobError) throw jobError;
    queued += 1;
  }

  return { queued };
}

type QueuedJob = {
  id: string;
  business_id: string;
  job_type: "publish_campaign" | "pause_campaign" | "resume_campaign" | "change_budget" | "sync_insights";
  payload: Record<string, unknown>;
  retry_count: number;
};

async function processOneJob(admin: SupabaseClient, job: QueuedJob): Promise<void> {
  if (job.job_type === "publish_campaign") {
    await publishCampaign(admin, job);
    return;
  }
  if (job.job_type === "pause_campaign" || job.job_type === "resume_campaign") {
    await changeCampaignStatus(admin, job, job.job_type === "resume_campaign" ? "ACTIVE" : "PAUSED");
    return;
  }
  if (job.job_type === "change_budget") {
    await changeCampaignBudget(admin, job);
    return;
  }
  if (job.job_type === "sync_insights") {
    await syncInsights(admin, job);
    return;
  }
  throw new ApiError(400, "unknown_job", `Unknown job type: ${job.job_type}`);
}

async function publishCampaign(admin: SupabaseClient, job: QueuedJob): Promise<void> {
  const campaignId = requirePayloadString(job.payload, "campaign_id");
  if (isDevMetaEnabled()) {
    const refs = buildDevMetaRefs(campaignId);
    const { error: updateError } = await admin
      .from("campaigns")
      .update({
        meta_campaign_id: refs.campaignId,
        meta_ad_set_id: refs.adSetId,
        meta_ad_id: refs.adId,
        status: "in_review",
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignId)
      .eq("business_id", job.business_id);
    if (updateError) throw updateError;
    return;
  }

  const { data: business, error: businessError } = await admin
    .from("businesses")
    .select("name, meta_access_token, meta_ad_account_id, meta_page_id")
    .eq("id", job.business_id)
    .single();
  if (businessError) throw businessError;
  if (!business.meta_access_token || !business.meta_ad_account_id || !business.meta_page_id) {
    throw new ApiError(409, "meta_not_connected", "Connect Meta before publishing ads.");
  }

  const { data: campaign, error: campaignError } = await admin
    .from("campaigns")
    .select("id, title, daily_budget_rupees")
    .eq("id", campaignId)
    .eq("business_id", job.business_id)
    .single();
  if (campaignError) throw campaignError;

  const refs = await createMetaCampaign(
    business.meta_access_token as string,
    {
      metaAdAccountId: business.meta_ad_account_id as string,
      metaPageId: business.meta_page_id as string,
    },
    buildDefaultMetaDraft({
      title: campaign.title as string,
      dailyBudgetRupees: campaign.daily_budget_rupees as number,
      businessName: business.name as string,
    }),
  );

  const { error: updateError } = await admin
    .from("campaigns")
    .update({
      meta_campaign_id: refs.campaignId,
      meta_ad_set_id: refs.adSetId,
      meta_ad_id: refs.adId,
      status: "in_review",
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignId)
    .eq("business_id", job.business_id);
  if (updateError) throw updateError;
}

async function changeCampaignStatus(admin: SupabaseClient, job: QueuedJob, metaStatus: "ACTIVE" | "PAUSED"): Promise<void> {
  const campaignId = requirePayloadString(job.payload, "campaign_id");
  if (isDevMetaEnabled()) {
    const { error: updateError } = await admin
      .from("campaigns")
      .update({ status: metaStatus === "ACTIVE" ? "in_review" : "paused", updated_at: new Date().toISOString() })
      .eq("id", campaignId)
      .eq("business_id", job.business_id);
    if (updateError) throw updateError;
    return;
  }

  const { data, error } = await admin
    .from("campaigns")
    .select("meta_campaign_id, businesses!inner(meta_access_token)")
    .eq("id", campaignId)
    .eq("business_id", job.business_id)
    .single();
  if (error) throw error;

  const business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
  if (!data.meta_campaign_id || !business?.meta_access_token) {
    throw new ApiError(409, "meta_campaign_missing", "Campaign is not connected to Meta yet.");
  }

  await setMetaCampaignStatus(business.meta_access_token as string, data.meta_campaign_id as string, metaStatus);
  const { error: updateError } = await admin
    .from("campaigns")
    .update({ status: metaStatus === "ACTIVE" ? "in_review" : "paused", updated_at: new Date().toISOString() })
    .eq("id", campaignId)
    .eq("business_id", job.business_id);
  if (updateError) throw updateError;
}

async function changeCampaignBudget(admin: SupabaseClient, job: QueuedJob): Promise<void> {
  const campaignId = requirePayloadString(job.payload, "campaign_id");
  const dailyBudgetRupees = requirePayloadInteger(job.payload, "daily_budget_rupees");
  if (isDevMetaEnabled()) {
    return;
  }

  const { data, error } = await admin
    .from("campaigns")
    .select("meta_ad_set_id, businesses!inner(meta_access_token)")
    .eq("id", campaignId)
    .eq("business_id", job.business_id)
    .single();
  if (error) throw error;

  const business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
  if (!data.meta_ad_set_id || !business?.meta_access_token) {
    throw new ApiError(409, "meta_adset_missing", "Campaign budget cannot be changed on Meta yet.");
  }

  await updateMetaAdSetBudget(
    business.meta_access_token as string,
    data.meta_ad_set_id as string,
    dailyBudgetRupees,
  );
}

async function syncInsights(admin: SupabaseClient, job: QueuedJob): Promise<void> {
  const campaignId = requirePayloadString(job.payload, "campaign_id");
  if (isDevMetaEnabled()) {
    await syncDevCampaignStats(admin, { campaignId, businessId: job.business_id });
    return;
  }

  const { data, error } = await admin
    .from("campaigns")
    .select("meta_campaign_id, businesses!inner(meta_access_token)")
    .eq("id", campaignId)
    .eq("business_id", job.business_id)
    .single();
  if (error) throw error;

  const business = Array.isArray(data.businesses) ? data.businesses[0] : data.businesses;
  if (!data.meta_campaign_id || !business?.meta_access_token) return;

  const [stats, delivery] = await Promise.all([
    getMetaCampaignStats(business.meta_access_token as string, data.meta_campaign_id as string),
    getMetaCampaignDelivery(business.meta_access_token as string, data.meta_campaign_id as string),
  ]);
  const { error: updateError } = await admin
    .from("campaigns")
    .update({
      status: delivery.localStatus,
      impressions: stats.impressions,
      clicks: stats.clicks,
      spend_rupees: stats.spendRupees,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", campaignId)
    .eq("business_id", job.business_id);
  if (updateError) throw updateError;
}

export function requirePayloadString(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new ApiError(400, "invalid_job_payload", `Job payload missing ${key}.`);
  }
  return value;
}

export function requirePayloadInteger(payload: Record<string, unknown>, key: string): number {
  const value = payload[key];
  if (!Number.isInteger(value) || Number(value) <= 0) {
    throw new ApiError(400, "invalid_job_payload", `Job payload missing ${key}.`);
  }
  return Number(value);
}

export function buildInsightSyncIdempotencyKey(campaignId: string, bucket: string): string {
  return `sync_insights:${campaignId}:${bucket}`;
}

export function shouldFailCampaignForJob(jobType: QueuedJob["job_type"]): boolean {
  return jobType === "publish_campaign";
}

async function markCampaignFailedForJob(admin: SupabaseClient, job: QueuedJob): Promise<void> {
  if (!shouldFailCampaignForJob(job.job_type)) return;
  const campaignId = optionalPayloadString(job.payload, "campaign_id");
  if (!campaignId) return;

  const { error } = await admin
    .from("campaigns")
    .update({ status: "failed", updated_at: new Date().toISOString() })
    .eq("id", campaignId)
    .eq("business_id", job.business_id);
  if (error) throw error;
}

function optionalPayloadString(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function retryAt(retryCount: number): string {
  const delayMs = Math.min(60_000, 5000 * retryCount);
  return new Date(Date.now() + delayMs).toISOString();
}
