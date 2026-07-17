import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { ApiError, errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { checkCampaignGuardrails } from "@/lib/guardrails";

const confirmSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
});

type RouteContext = {
  params: Promise<{ draftId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { draftId } = await context.params;
    const parsed = confirmSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_pin", "Enter your four-digit PIN.");
    }

    const business = await requireBusinessContext(request);
    const pinVerified = await compare(parsed.data.pin, business.pinHash);
    const guardrail = checkCampaignGuardrails({
      action: "publish_campaign",
      pinVerified,
      budgetCapRupees: business.dailyBudgetCapRupees,
    });
    if (!guardrail.allowed) {
      throw new ApiError(403, guardrail.code, guardrail.message);
    }

    const { data: draft, error: draftError } = await business.admin
      .from("campaign_drafts")
      .select("id, title, daily_budget_rupees, intent_snapshot")
      .eq("id", draftId)
      .eq("business_id", business.businessId)
      .maybeSingle();
    if (draftError) throw draftError;
    if (!draft) throw new ApiError(404, "draft_not_found", "Ad draft not found.");

    const budgetDecision = checkCampaignGuardrails({
      action: "publish_campaign",
      pinVerified: true,
      dailyBudgetRupees: draft.daily_budget_rupees as number,
      budgetCapRupees: business.dailyBudgetCapRupees,
    });
    if (!budgetDecision.allowed) {
      throw new ApiError(403, budgetDecision.code, budgetDecision.message);
    }

    const { data: existingCampaign, error: existingError } = await business.admin
      .from("campaigns")
      .select("id, title, status, daily_budget_rupees")
      .eq("business_id", business.businessId)
      .eq("draft_id", draft.id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existingCampaign) {
      return NextResponse.json({ campaign: existingCampaign, queued: false });
    }

    const { data: campaign, error: campaignError } = await business.admin
      .from("campaigns")
      .insert({
        business_id: business.businessId,
        draft_id: draft.id,
        name: draft.title,
        title: draft.title,
        status: "queued",
        daily_budget_rupees: draft.daily_budget_rupees,
      })
      .select("id, title, status, daily_budget_rupees")
      .single();
    if (campaignError) throw campaignError;

    const idempotencyKey = `publish_campaign:${draft.id}`;
    const { error: jobError } = await business.admin.from("job_queue").upsert(
      {
        business_id: business.businessId,
        job_type: "publish_campaign",
        payload: {
          campaign_id: campaign.id,
          draft_id: draft.id,
          intent_snapshot: draft.intent_snapshot,
        },
        idempotency_key: idempotencyKey,
      },
      { onConflict: "idempotency_key", ignoreDuplicates: true },
    );
    if (jobError) throw jobError;

    const { error: confirmError } = await business.admin
      .from("campaign_drafts")
      .update({ confirmed_at: new Date().toISOString() })
      .eq("id", draft.id)
      .eq("business_id", business.businessId);
    if (confirmError) throw confirmError;

    return NextResponse.json({ campaign, queued: true });
  } catch (error) {
    return errorResponse(error);
  }
}
