import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { leadDisplaySource } from "@/lib/leads";

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const { data, error } = await context.admin
      .from("leads")
      .select("id, campaign_id, name, phone, email, source, meta_lead_id, created_at, campaigns(title)")
      .eq("business_id", context.businessId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;

    return NextResponse.json({
      leads: (data ?? []).map((lead) => {
        const campaign = Array.isArray(lead.campaigns) ? lead.campaigns[0] : lead.campaigns;
        return {
          ...lead,
          campaigns: undefined,
          display_source: leadDisplaySource({
            source: lead.source,
            campaignTitle: campaign?.title,
          }),
        };
      }),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
