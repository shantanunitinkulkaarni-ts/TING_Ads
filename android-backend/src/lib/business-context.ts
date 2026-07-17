import type { SupabaseClient, User } from "@supabase/supabase-js";

import { adminClient, ApiError, requireUser } from "@/lib/backend";

export type BusinessContext = {
  admin: SupabaseClient;
  user: User;
  businessId: string;
  pinHash: string;
  dailyBudgetCapRupees: number;
  businessName: string;
  businessCategory: string;
};

export async function requireBusinessContext(request: Request): Promise<BusinessContext> {
  const user = await requireUser(request);
  const admin = adminClient();

  const { data: membership, error: membershipError } = await admin
    .from("business_users")
    .select("business_id, pin_hash")
    .eq("user_id", user.id)
    .maybeSingle();
  if (membershipError) throw membershipError;
  if (!membership) {
    throw new ApiError(409, "onboarding_required", "Finish business setup first.");
  }

  const { data: business, error: businessError } = await admin
    .from("businesses")
    .select("daily_budget_cap_rupees, name, category")
    .eq("id", membership.business_id)
    .single();
  if (businessError) throw businessError;

  return {
    admin,
    user,
    businessId: membership.business_id as string,
    pinHash: membership.pin_hash as string,
    dailyBudgetCapRupees: business.daily_budget_cap_rupees as number,
    businessName: business.name as string,
    businessCategory: business.category as string,
  };
}

