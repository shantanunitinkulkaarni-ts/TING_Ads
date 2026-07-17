import { NextResponse } from "next/server";
import { z } from "zod";

import { ApiError, errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { isDevMetaEnabled } from "@/lib/dev-meta";
import { buildMetaConnectionHealth } from "@/lib/meta/status";

const connectionSchema = z.object({
  meta_business_id: z.string().trim().min(3).max(80),
  meta_ad_account_id: z.string().trim().min(3).max(80),
  meta_page_id: z.string().trim().min(3).max(80),
  meta_access_token: z.string().trim().min(20),
  meta_token_expires_at: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const parsed = connectionSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_meta_connection", "Check the Meta account details.");
    }

    const { error } = await context.admin
      .from("businesses")
      .update({
        meta_business_id: parsed.data.meta_business_id,
        meta_ad_account_id: parsed.data.meta_ad_account_id,
        meta_page_id: parsed.data.meta_page_id,
        meta_access_token: parsed.data.meta_access_token,
        meta_token_expires_at: parsed.data.meta_token_expires_at ?? null,
        meta_status: "connected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", context.businessId);
    if (error) throw error;

    return NextResponse.json({ meta_connection_status: "connected" });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    if (isDevMetaEnabled()) {
      return NextResponse.json({
        connection: {
          meta_status: "connected",
          meta_business_id: "dev_meta_business",
          meta_ad_account_id: "dev_meta_ad_account",
          meta_page_id: "dev_meta_page",
          meta_token_expires_at: null,
        },
        health: {
          ready: true,
          status: "connected",
          missing: [],
          tokenExpired: false,
          tokenExpiresSoon: false,
          nextStep: "Dev Meta is connected for local testing.",
        },
      });
    }

    const { data, error } = await context.admin
      .from("businesses")
      .select("meta_status, meta_business_id, meta_ad_account_id, meta_page_id, meta_access_token, meta_token_expires_at")
      .eq("id", context.businessId)
      .single();
    if (error) throw error;

    return NextResponse.json({
      connection: {
        meta_status: data.meta_status,
        meta_business_id: data.meta_business_id,
        meta_ad_account_id: data.meta_ad_account_id,
        meta_page_id: data.meta_page_id,
        meta_token_expires_at: data.meta_token_expires_at,
      },
      health: buildMetaConnectionHealth(data),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
