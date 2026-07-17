import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { enqueueInsightSyncJobsForBusiness, processQueuedJobsForBusiness } from "@/lib/jobs";

export async function POST(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const enqueue = await enqueueInsightSyncJobsForBusiness(context.admin, context.businessId);
    const process = await processQueuedJobsForBusiness(context.admin, context.businessId);
    return NextResponse.json({ enqueue, process });
  } catch (error) {
    return errorResponse(error);
  }
}
