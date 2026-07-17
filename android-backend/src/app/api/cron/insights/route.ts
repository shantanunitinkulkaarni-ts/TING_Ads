import { NextResponse } from "next/server";

import { adminClient, errorResponse, requireCronSecret } from "@/lib/backend";
import { enqueueInsightSyncJobs, processQueuedJobs } from "@/lib/jobs";

export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const admin = adminClient();
    const enqueue = await enqueueInsightSyncJobs(admin);
    const process = await processQueuedJobs(admin);
    return NextResponse.json({ enqueue, process });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  return POST(request);
}

