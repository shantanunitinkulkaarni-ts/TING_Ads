import { NextResponse } from "next/server";

import { adminClient, errorResponse, requireCronSecret } from "@/lib/backend";
import { processQueuedJobs } from "@/lib/jobs";

export async function POST(request: Request) {
  try {
    requireCronSecret(request);
    return NextResponse.json(await processQueuedJobs(adminClient()));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  return POST(request);
}

