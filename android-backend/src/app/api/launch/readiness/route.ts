import { NextResponse } from "next/server";

import { buildLaunchReadiness } from "@/lib/readiness";

export function GET() {
  return NextResponse.json(buildLaunchReadiness());
}
