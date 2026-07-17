import { NextResponse } from "next/server";

import { buildBackendReadiness } from "@/lib/readiness";

export function GET() {
  return NextResponse.json(buildBackendReadiness());
}
