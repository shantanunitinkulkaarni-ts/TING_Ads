import { NextResponse } from "next/server";
import { z } from "zod";

import { anonClient, ApiError, errorResponse } from "@/lib/backend";
import { createDevAccessToken, getDevUserFromToken } from "@/lib/dev-auth";

const refreshSchema = z.object({
  refresh_token: z.string().trim().min(20),
});

export async function POST(request: Request) {
  try {
    const parsed = refreshSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_refresh_token", "Please log in again.");
    }

    const devAccessToken = parsed.data.refresh_token.endsWith(".refresh")
      ? parsed.data.refresh_token.slice(0, -".refresh".length)
      : parsed.data.refresh_token;
    const devUser = await getDevUserFromToken(devAccessToken);
    if (devUser) {
      const session = createDevAccessToken(devUser);
      return NextResponse.json({
        access_token: session.accessToken,
        refresh_token: session.refreshToken,
        expires_at: session.expiresAt,
        user_id: devUser.id,
        mode: "dev_otp",
      });
    }

    const { data, error } = await anonClient().auth.refreshSession({
      refresh_token: parsed.data.refresh_token,
    });
    if (error || !data.session?.access_token) {
      throw new ApiError(401, "refresh_failed", error?.message ?? "Please log in again.");
    }

    return NextResponse.json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
      user_id: data.user?.id,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
