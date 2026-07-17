import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { ApiError, errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { checkCampaignGuardrails } from "@/lib/guardrails";

const budgetSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
  daily_budget_rupees: z.number().int().positive(),
});

type RouteContext = {
  params: Promise<{ campaignId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { campaignId } = await context.params;
    const parsed = budgetSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_budget_change", "Enter PIN and a valid daily budget.");
    }

    const business = await requireBusinessContext(request);
    const pinVerified = await compare(parsed.data.pin, business.pinHash);
    const decision = checkCampaignGuardrails({
      action: "change_budget",
      pinVerified,
      dailyBudgetRupees: parsed.data.daily_budget_rupees,
      budgetCapRupees: business.dailyBudgetCapRupees,
    });
    if (!decision.allowed) throw new ApiError(403, decision.code, decision.message);

    const { data: campaign, error: campaignError } = await business.admin
      .from("campaigns")
      .select("id")
      .eq("id", campaignId)
      .eq("business_id", business.businessId)
      .maybeSingle();
    if (campaignError) throw campaignError;
    if (!campaign) throw new ApiError(404, "campaign_not_found", "Campaign not found.");

    const { error: updateError } = await business.admin
      .from("campaigns")
      .update({
        daily_budget_rupees: parsed.data.daily_budget_rupees,
        updated_at: new Date().toISOString(),
      })
      .eq("id", campaignId)
      .eq("business_id", business.businessId);
    if (updateError) throw updateError;

    const { error: jobError } = await business.admin.from("job_queue").upsert(
      {
        business_id: business.businessId,
        job_type: "change_budget",
        payload: {
          campaign_id: campaignId,
          daily_budget_rupees: parsed.data.daily_budget_rupees,
        },
        idempotency_key: `change_budget:${campaignId}:${Date.now()}`,
      },
      { onConflict: "idempotency_key", ignoreDuplicates: false },
    );
    if (jobError) throw jobError;

    return NextResponse.json({
      campaign_id: campaignId,
      daily_budget_rupees: parsed.data.daily_budget_rupees,
      queued: true,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

