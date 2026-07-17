import { NextResponse } from "next/server";

import { adminClient, ApiError, errorResponse } from "@/lib/backend";
import { exchangeMetaCode, selectMetaConnection, verifyMetaOAuthState } from "@/lib/meta/oauth";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const error = url.searchParams.get("error_description") || url.searchParams.get("error");
    if (error) throw new ApiError(400, "meta_oauth_denied", error);
    if (!code || !state) throw new ApiError(400, "invalid_meta_callback", "Meta callback is missing code.");

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const redirectUri = metaRedirectUri();
    if (!appId || !appSecret) {
      throw new ApiError(500, "meta_oauth_not_configured", "Meta OAuth is not configured.");
    }

    const verified = verifyMetaOAuthState({ state, secret: appSecret });
    const token = await exchangeMetaCode({ appId, appSecret, redirectUri, code });
    const connection = await selectMetaConnection(token.accessToken);

    const admin = adminClient();
    const { error: updateError } = await admin
      .from("businesses")
      .update({
        meta_business_id: connection.businessId,
        meta_ad_account_id: connection.adAccountId,
        meta_page_id: connection.pageId,
        meta_access_token: token.accessToken,
        meta_token_expires_at: token.expiresAt ?? null,
        meta_status: "connected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", verified.businessId);
    if (updateError) throw updateError;

    return new NextResponse(successHtml(), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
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

function successHtml(): string {
  return `<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px;">
    <h1>TING is connected</h1>
    <p>You can return to the TING app now.</p>
  </body>
</html>`;
}

