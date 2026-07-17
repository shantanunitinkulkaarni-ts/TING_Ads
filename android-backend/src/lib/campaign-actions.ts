import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { ApiError, errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { checkCampaignGuardrails, type ProtectedCampaignAction } from "@/lib/guardrails";

export const campaignActionSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
});

export async function queueCampaignAction(input: {
  request: Request;
  campaignId: string;
  action: Extract<ProtectedCampaignAction, "pause_campaign" | "resume_campaign">;
}) {
  const parsed = campaignActionSchema.safeParse(await input.request.json());
  if (!parsed.success) {
    throw new ApiError(400, "invalid_pin", "Enter your four-digit PIN.");
  }

  const context = await requireBusinessContext(input.request);
  const pinVerified = await compare(parsed.data.pin, context.pinHash);
  const decision = checkCampaignGuardrails({ action: input.action, pinVerified });
  if (!decision.allowed) {
    throw new ApiError(403, decision.code, decision.message);
  }

  const { data: campaign, error: campaignError } = await context.admin
    .from("campaigns")
    .select("id, status")
    .eq("id", input.campaignId)
    .eq("business_id", context.businessId)
    .maybeSingle();
  if (campaignError) throw campaignError;
  if (!campaign) throw new ApiError(404, "campaign_not_found", "Campaign not found.");

  const nextStatus = input.action === "pause_campaign" ? "paused" : "queued";
  const { error: updateError } = await context.admin
    .from("campaigns")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", input.campaignId)
    .eq("business_id", context.businessId);
  if (updateError) throw updateError;

  const { error: jobError } = await context.admin.from("job_queue").upsert(
    {
      business_id: context.businessId,
      job_type: input.action,
      payload: { campaign_id: input.campaignId },
      idempotency_key: `${input.action}:${input.campaignId}:${Date.now()}`,
    },
    { onConflict: "idempotency_key", ignoreDuplicates: false },
  );
  if (jobError) throw jobError;

  return NextResponse.json({ campaign_id: input.campaignId, status: nextStatus, queued: true });
}
