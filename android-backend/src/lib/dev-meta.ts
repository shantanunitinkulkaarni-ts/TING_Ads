import type { SupabaseClient } from "@supabase/supabase-js";

export function isDevMetaEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEV_META_ENABLED === "true";
}

export function buildDevMetaRefs(campaignId: string) {
  const shortId = campaignId.replace(/-/g, "").slice(0, 16);
  return {
    campaignId: `dev_meta_campaign_${shortId}`,
    adSetId: `dev_meta_adset_${shortId}`,
    adId: `dev_meta_ad_${shortId}`,
  };
}

export async function syncDevCampaignStats(
  admin: SupabaseClient,
  input: {
    campaignId: string;
    businessId: string;
  },
): Promise<void> {
  const { data: campaign, error } = await admin
    .from("campaigns")
    .select("lead_count, impressions, clicks, spend_rupees")
    .eq("id", input.campaignId)
    .eq("business_id", input.businessId)
    .single();
  if (error) throw error;

  const impressions = Math.max(Number(campaign.impressions ?? 0), 420);
  const clicks = Math.max(Number(campaign.clicks ?? 0), 18);
  const spendRupees = Math.max(Number(campaign.spend_rupees ?? 0), 87);

  const { error: updateError } = await admin
    .from("campaigns")
    .update({
      status: "live",
      impressions,
      clicks,
      spend_rupees: spendRupees,
      last_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.campaignId)
    .eq("business_id", input.businessId);
  if (updateError) throw updateError;
}
