import { NextResponse } from "next/server";

import { errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { getAiChatConfig } from "@/lib/ai-chat";

export async function GET(request: Request) {
  try {
    await requireBusinessContext(request);
    const config = getAiChatConfig();
    return NextResponse.json({
      configured: config.configured,
      provider: config.provider,
      model: config.model,
      mode: config.configured ? "ai" : "fallback",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
