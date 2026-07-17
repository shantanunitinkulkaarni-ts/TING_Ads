import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

import { adminClient, ApiError, errorResponse, requireUser } from "@/lib/backend";

const onboardingSchema = z.object({
  business_name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  phone: z.string().trim().regex(/^\+[1-9]\d{7,14}$/),
  pin: z.string().regex(/^\d{4}$/),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const parsed = onboardingSchema.safeParse(await request.json());
    if (!parsed.success) {
      throw new ApiError(
        400,
        "invalid_onboarding",
        "Check the business details and four-digit PIN.",
      );
    }

    const admin = adminClient();
    const { data: membership, error: membershipError } = await admin
      .from("business_users")
      .select("business_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (membershipError) throw membershipError;

    const businessValues = {
      name: parsed.data.business_name,
      category: parsed.data.category,
      phone: parsed.data.phone,
    };

    let businessId = membership?.business_id as string | undefined;
    if (businessId) {
      const { error } = await admin
        .from("businesses")
        .update(businessValues)
        .eq("id", businessId);
      if (error) throw error;
    } else {
      const { data: business, error } = await admin
        .from("businesses")
        .insert(businessValues)
        .select("id")
        .single();
      if (error) throw error;
      businessId = business.id;
    }

    const { error: userError } = await admin.from("business_users").upsert({
      user_id: user.id,
      business_id: businessId,
      pin_hash: await hash(parsed.data.pin, 12),
    });
    if (userError) throw userError;

    return NextResponse.json({
      business_id: businessId,
      meta_connection_status: "not_connected",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
