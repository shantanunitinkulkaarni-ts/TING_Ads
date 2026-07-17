import { NextResponse } from "next/server";

import { adminClient, errorResponse, requireUser } from "@/lib/backend";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const admin = adminClient();

    const { data: membership, error: membershipError } = await admin
      .from("business_users")
      .select("business_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (membershipError) throw membershipError;

    if (!membership) {
      return NextResponse.json({
        user_id: user.id,
        onboarding_complete: false,
        meta_connection_status: "not_connected",
        business: null,
      });
    }

    const { data: business, error: businessError } = await admin
      .from("businesses")
      .select("id, name, category, phone, meta_status")
      .eq("id", membership.business_id)
      .single();
    if (businessError) throw businessError;

    return NextResponse.json({
      user_id: user.id,
      onboarding_complete: true,
      meta_connection_status: business.meta_status,
      business: {
        id: business.id,
        name: business.name,
        category: business.category,
        phone: business.phone,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

