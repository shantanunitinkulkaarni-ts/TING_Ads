import { NextResponse } from "next/server";

import { ApiError, errorResponse } from "@/lib/backend";
import { requireBusinessContext } from "@/lib/business-context";
import { buildMetaOAuthUrl, createMetaOAuthState } from "@/lib/meta/oauth";

export async function GET(request: Request) {
  try {
    const context = await requireBusinessContext(request);
    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const redirectUri = metaRedirectUri();
    if (!appId || !appSecret) {
      throw new ApiError(500, "meta_oauth_not_configured", "Meta OAuth is not configured.");
    }

    const state = createMetaOAuthState({
      userId: context.user.id,
      businessId: context.businessId,
      secret: appSecret,
    });

    return NextResponse.json({
      auth_url: buildMetaOAuthUrl({ appId, redirectUri, state }),
      redirect_uri: redirectUri,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

function metaRedirectUri(): string {
  return (
    process.env.META_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/meta/callback`
  );
}

