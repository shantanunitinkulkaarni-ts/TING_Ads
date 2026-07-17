export type MetaConnectionInput = {
  metaBusinessId: string;
  metaAdAccountId: string;
  metaPageId: string;
  metaAccessToken: string;
  tokenExpiresAt?: string;
};

export type MetaCampaignDraft = {
  title: string;
  dailyBudgetRupees: number;
  primaryText: string;
  headline: string;
  linkUrl: string;
};

export type MetaCampaignRefs = {
  campaignId: string;
  adSetId: string;
  creativeId: string;
  adId: string;
};

export type MetaCampaignStats = {
  impressions: number;
  clicks: number;
  spendRupees: number;
};

export type LocalCampaignStatus = "live" | "paused" | "failed" | "in_review";

export type MetaCampaignDelivery = {
  configuredStatus: string;
  effectiveStatus: string;
  localStatus: LocalCampaignStatus;
};

const META_API_VERSION = "v19.0";
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

export function normalizeAdAccountId(adAccountId: string): string {
  return adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
}

export function buildDefaultMetaDraft(input: {
  title: string;
  dailyBudgetRupees: number;
  businessName?: string;
  siteUrl?: string;
}): MetaCampaignDraft {
  const businessName = input.businessName?.trim() || "TING business";
  return {
    title: input.title,
    dailyBudgetRupees: input.dailyBudgetRupees,
    primaryText: `${businessName} has a new offer. Share your details and we will contact you soon.`,
    headline: input.title.slice(0, 40),
    linkUrl: input.siteUrl || process.env.NEXT_PUBLIC_APP_URL || "https://ting.local",
  };
}

export async function createMetaCampaign(
  accessToken: string,
  connection: { metaAdAccountId: string; metaPageId: string },
  draft: MetaCampaignDraft,
): Promise<MetaCampaignRefs> {
  const accountId = normalizeAdAccountId(connection.metaAdAccountId);
  const publishStatus = "ACTIVE";
  const campaign = await postMeta<{ id: string }>(`${META_API_BASE}/${accountId}/campaigns`, accessToken, {
    name: draft.title,
    objective: "OUTCOME_LEADS",
    status: publishStatus,
    special_ad_categories: [],
  });

  const adSet = await postMeta<{ id: string }>(`${META_API_BASE}/${accountId}/adsets`, accessToken, {
    name: `${draft.title} - Ad Set`,
    campaign_id: campaign.id,
    daily_budget: draft.dailyBudgetRupees * 100,
    billing_event: "IMPRESSIONS",
    optimization_goal: "LEAD_GENERATION",
    targeting: {
      geo_locations: { countries: ["IN"] },
      age_min: 18,
      age_max: 55,
    },
    status: publishStatus,
  });

  const creative = await postMeta<{ id: string }>(`${META_API_BASE}/${accountId}/adcreatives`, accessToken, {
    name: `${draft.title} - Creative`,
    object_story_spec: {
      page_id: connection.metaPageId,
      link_data: {
        link: draft.linkUrl,
        message: draft.primaryText,
        name: draft.headline,
        call_to_action: { type: "LEARN_MORE" },
      },
    },
  });

  const ad = await postMeta<{ id: string }>(`${META_API_BASE}/${accountId}/ads`, accessToken, {
    name: `${draft.title} - Ad`,
    adset_id: adSet.id,
    creative: { creative_id: creative.id },
    status: publishStatus,
  });

  return {
    campaignId: campaign.id,
    adSetId: adSet.id,
    creativeId: creative.id,
    adId: ad.id,
  };
}

export async function setMetaCampaignStatus(
  accessToken: string,
  metaCampaignId: string,
  status: "PAUSED" | "ACTIVE",
): Promise<void> {
  await postMeta(`${META_API_BASE}/${metaCampaignId}`, accessToken, { status });
}

export async function updateMetaAdSetBudget(
  accessToken: string,
  metaAdSetId: string,
  dailyBudgetRupees: number,
): Promise<void> {
  await postMeta(`${META_API_BASE}/${metaAdSetId}`, accessToken, {
    daily_budget: dailyBudgetRupees * 100,
  });
}

export async function getMetaCampaignStats(
  accessToken: string,
  metaCampaignId: string,
): Promise<MetaCampaignStats> {
  const url = `${META_API_BASE}/${metaCampaignId}/insights?fields=impressions,clicks,spend&access_token=${encodeURIComponent(accessToken)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Meta insights failed: ${text}`);
  }
  const body = await response.json();
  const first = body.data?.[0] ?? {};
  return {
    impressions: Number.parseInt(first.impressions ?? "0", 10),
    clicks: Number.parseInt(first.clicks ?? "0", 10),
    spendRupees: Math.round(Number.parseFloat(first.spend ?? "0")),
  };
}

export async function getMetaCampaignDelivery(
  accessToken: string,
  metaCampaignId: string,
): Promise<MetaCampaignDelivery> {
  const url = `${META_API_BASE}/${metaCampaignId}?fields=status,effective_status&access_token=${encodeURIComponent(accessToken)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Meta campaign status failed: ${text}`);
  }
  const body = await response.json();
  const configuredStatus = String(body.status ?? "");
  const effectiveStatus = String(body.effective_status ?? "");
  return {
    configuredStatus,
    effectiveStatus,
    localStatus: mapMetaCampaignStatus(configuredStatus, effectiveStatus),
  };
}

export function mapMetaCampaignStatus(configuredStatus: string, effectiveStatus: string): LocalCampaignStatus {
  const configured = configuredStatus.toUpperCase();
  const effective = effectiveStatus.toUpperCase();
  if (configured === "PAUSED" || effective === "PAUSED") return "paused";
  if (["DISAPPROVED", "WITH_ISSUES", "ARCHIVED", "DELETED"].includes(effective)) return "failed";
  if (["PENDING_REVIEW", "IN_PROCESS", "PENDING_BILLING_INFO", "PREAPPROVED"].includes(effective)) return "in_review";
  if (["ACTIVE", "CAMPAIGN_GROUP_ACTIVE"].includes(effective) || (configured === "ACTIVE" && !effective)) return "live";
  return "in_review";
}

async function postMeta<T = unknown>(url: string, accessToken: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, access_token: accessToken }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Meta API failed: ${text}`);
  }

  return (await response.json()) as T;
}
