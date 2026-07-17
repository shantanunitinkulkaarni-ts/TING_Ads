import { createClient, type User } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getDevUserFromToken } from "@/lib/dev-auth";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }

  console.error(error);
  return NextResponse.json(
    { error: { code: "internal_error", message: "Something went wrong." } },
    { status: 500 },
  );
}

const envSchema = z.object({
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

function env() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) throw new Error("Backend environment is not configured.");
  return result.data;
}

export function anonClient() {
  const values = env();
  return createClient(values.SUPABASE_URL, values.SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function adminClient() {
  const values = env();
  return createClient(values.SUPABASE_URL, values.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function requireCronSecret(request: Request): void {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    throw new ApiError(500, "cron_not_configured", "Cron secret is not configured.");
  }

  const authorization = request.headers.get("authorization");
  const headerSecret = request.headers.get("x-cron-secret");
  const bearer = authorization?.startsWith("Bearer ") ? authorization.slice(7).trim() : null;
  if (bearer !== expected && headerSecret !== expected) {
    throw new ApiError(401, "invalid_cron_secret", "Invalid cron secret.");
  }
}

export async function requireUser(request: Request): Promise<User> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new ApiError(401, "missing_session", "Please log in again.");
  }

  const client = anonClient();
  const token = authorization.slice(7).trim();

  const devUser = await getDevUserFromToken(token);
  if (devUser) return devUser;

  const { data, error } = await client.auth.getUser(token);

  if (error || !data.user) {
    throw new ApiError(401, "invalid_session", "Your session has expired.");
  }
  return data.user;
}
