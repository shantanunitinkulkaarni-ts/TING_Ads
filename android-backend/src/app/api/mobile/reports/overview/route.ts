import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { buildOverviewReport } from "@/lib/reports";

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const { data, error } = await context.admin
      .from("campaigns")
      .select("status, lead_count, impressions, clicks, spend_rupees")
      .eq("business_id", context.businessId);
    if (error) throw error;

    return NextResponse.json({ report: buildOverviewReport(data ?? []) });
  } catch (error) {
    return errorResponse(error);
  }
}

