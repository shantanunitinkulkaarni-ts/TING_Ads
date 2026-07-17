import { NextResponse } from "next/server";
import { z } from "zod";

import { anonClient, ApiError, errorResponse } from "@/lib/backend";
import { isDevOtpEnabled } from "@/lib/dev-auth";

const requestOtpSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
});

export async function POST(request: Request) {
  try {
    const parsed = requestOtpSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(400, "invalid_phone", "Enter phone number with country code.");
    }

    if (isDevOtpEnabled()) {
      return NextResponse.json({ sent: true, mode: "dev_otp" });
    }

    const { error } = await anonClient().auth.signInWithOtp({
      phone: parsed.data.phone,
      options: {
        shouldCreateUser: true,
      },
    });
    if (error) throw new ApiError(400, "otp_request_failed", error.message);

    return NextResponse.json({ sent: true });
  } catch (error) {
    return errorResponse(error);
  }
}
