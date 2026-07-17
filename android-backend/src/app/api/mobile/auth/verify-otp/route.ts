import { NextResponse } from "next/server";
import { z } from "zod";

import { anonClient, ApiError, errorResponse } from "@/lib/backend";
import { createDevAccessToken, ensureDevAuthUser, isValidDevOtp } from "@/lib/dev-auth";

const verifyOtpSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  token: z.string().trim().min(4).max(10),
});

export async function POST(request: Request) {
  try {
    const parsed = verifyOtpSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_otp", "Enter the OTP sent to your phone.");
    }

    if (isValidDevOtp(parsed.data.token)) {
      const user = await ensureDevAuthUser(parsed.data.phone);
      const session = createDevAccessToken(user);
      return NextResponse.json({
        access_token: session.accessToken,
        refresh_token: session.refreshToken,
        expires_at: session.expiresAt,
        user_id: user.id,
        mode: "dev_otp",
      });
    }

    const { data, error } = await anonClient().auth.verifyOtp({
      phone: parsed.data.phone,
      token: parsed.data.token,
      type: "sms",
    });
    if (error || !data.session?.access_token) {
      throw new ApiError(401, "otp_verify_failed", error?.message ?? "OTP verification failed.");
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
