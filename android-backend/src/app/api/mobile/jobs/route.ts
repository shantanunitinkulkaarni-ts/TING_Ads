import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const { data, error } = await context.admin
      .from("job_queue")
      .select("id, job_type, status, retry_count, last_error, created_at, updated_at")
      .eq("business_id", context.businessId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw error;

    return NextResponse.json({ jobs: data ?? [] });
  } catch (error) {
    return errorResponse(error);
  }
}

