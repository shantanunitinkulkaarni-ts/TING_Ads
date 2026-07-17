import { NextResponse } from "next/server";

import { adminClient, ApiError, errorResponse } from "@/lib/backend";
import { getMetaLeadDetails } from "@/lib/meta/leads";
import { parseMetaLeadEvents, verifyMetaSignature } from "@/lib/meta/webhook";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (
    mode === "subscribe" &&
    challenge &&
    token &&
    token === process.env.META_WEBHOOK_VERIFY_TOKEN
  ) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Invalid verification token." }, { status: 403 });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signatureOk = verifyMetaSignature({
      rawBody,
      signatureHeader: request.headers.get("x-hub-signature-256"),
      appSecret: process.env.META_APP_SECRET,
    });
    if (!signatureOk) {
      throw new ApiError(401, "invalid_meta_signature", "Meta webhook signature failed.");
    }

    const events = parseMetaLeadEvents(JSON.parse(rawBody));
    if (events.length === 0) return NextResponse.json({ received: true, leads: 0 });

    const admin = adminClient();
    let saved = 0;
    for (const event of events) {
      const matchFilters = [
        event.metaCampaignId ? `meta_campaign_id.eq.${event.metaCampaignId}` : null,
        event.metaAdId ? `meta_ad_id.eq.${event.metaAdId}` : null,
      ].filter(Boolean);
      if (matchFilters.length === 0) continue;

      const { data: campaign, error: campaignError } = await admin
        .from("campaigns")
        .select("id, business_id, businesses!inner(meta_access_token)")
        .or(matchFilters.join(","))
        .maybeSingle();
      if (campaignError) throw campaignError;
      if (!campaign) continue;

      const business = Array.isArray(campaign.businesses) ? campaign.businesses[0] : campaign.businesses;
      const details = business?.meta_access_token
        ? await getMetaLeadDetails({
            accessToken: business.meta_access_token as string,
            metaLeadId: event.metaLeadId,
          }).catch(() => ({ raw: event.raw }))
        : { raw: event.raw };

      const { error: leadError } = await admin.from("leads").upsert(
        {
          business_id: campaign.business_id,
          campaign_id: campaign.id,
          name: "name" in details ? details.name : undefined,
          phone: "phone" in details ? details.phone : undefined,
          email: "email" in details ? details.email : undefined,
          source: "meta_leadgen",
          meta_lead_id: event.metaLeadId,
          raw_payload: details.raw,
        },
        { onConflict: "meta_lead_id", ignoreDuplicates: true },
      );
      if (leadError) throw leadError;

      const { count, error: countError } = await admin
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", campaign.id);
      if (countError) throw countError;

      const { error: updateError } = await admin
        .from("campaigns")
        .update({ lead_count: count ?? 0, updated_at: new Date().toISOString() })
        .eq("id", campaign.id);
      if (updateError) throw updateError;
      saved += 1;
    }

    return NextResponse.json({ received: true, leads: saved });
  } catch (error) {
    return errorResponse(error);
  }
}
