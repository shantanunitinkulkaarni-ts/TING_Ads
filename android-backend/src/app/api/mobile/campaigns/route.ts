import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { campaignNextStep } from "@/lib/campaign-status";

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const { data, error } = await context.admin
      .from("campaigns")
      .select("id, title, status, daily_budget_rupees, lead_count, impressions, clicks, spend_rupees, last_synced_at, created_at, updated_at")
      .eq("business_id", context.businessId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;

    const campaignIds = (data ?? []).map((campaign) => campaign.id);
    const { data: failedJobs, error: jobsError } = campaignIds.length === 0
      ? { data: [], error: null }
      : await context.admin
        .from("job_queue")
        .select("payload, last_error")
        .eq("business_id", context.businessId)
        .eq("status", "failed")
        .in("payload->>campaign_id", campaignIds)
        .order("updated_at", { ascending: false });
    if (jobsError) throw jobsError;

    const lastErrorByCampaign = new Map<string, string>();
    for (const job of failedJobs ?? []) {
      const campaignId = (job.payload as { campaign_id?: unknown })?.campaign_id;
      if (typeof campaignId === "string" && !lastErrorByCampaign.has(campaignId)) {
        lastErrorByCampaign.set(campaignId, String(job.last_error ?? ""));
      }
    }

    return NextResponse.json({
      campaigns: (data ?? []).map((campaign) => {
        const lastError = lastErrorByCampaign.get(campaign.id) ?? null;
        return {
          ...campaign,
          last_error: lastError,
          next_step: campaignNextStep({ status: campaign.status, lastError }),
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
