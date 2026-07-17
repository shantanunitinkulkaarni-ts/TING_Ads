import { NextResponse } from "next/server";

import { adminClient, errorResponse, requireCronSecret } from "@/lib/backend";
import { processQueuedJobs } from "@/lib/jobs";

export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    const result = await processQueuedJobs(adminClient());
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
