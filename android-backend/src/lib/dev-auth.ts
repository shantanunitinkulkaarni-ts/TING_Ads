import crypto from "node:crypto";

import type { User } from "@supabase/supabase-js";

import { adminClient, ApiError } from "@/lib/backend";

const DEV_TOKEN_PREFIX = "ting_dev";
const DEFAULT_DEV_OTP = "123456";
const DEV_SESSION_SECONDS = 60 * 60 * 24 * 30;

type DevTokenPayload = {
  sub: string;
  phone: string;
  exp: number;
};

export function isDevOtpEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEV_OTP_ENABLED === "true";
}

export function isValidDevOtp(token: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return isDevOtpEnabled(env) && token === (env.DEV_OTP_CODE || DEFAULT_DEV_OTP);
}

export async function ensureDevAuthUser(phone: string): Promise<User> {
  const admin = adminClient().auth.admin;
  const existing = await findUserByPhone(phone);
  if (existing) return existing;

  const { data, error } = await admin.createUser({
    phone,
    phone_confirm: true,
    user_metadata: { auth_mode: "dev_otp" },
  });

  if (error || !data.user) {
    const createdByParallelRequest = await findUserByPhone(phone);
    if (createdByParallelRequest) return createdByParallelRequest;
    throw new ApiError(500, "dev_user_create_failed", error?.message ?? "Could not create dev user.");
  }

  return data.user;
}

export function createDevAccessToken(user: User): { accessToken: string; refreshToken: string; expiresAt: number } {
  const phone = user.phone;
  if (!phone) throw new ApiError(500, "dev_user_missing_phone", "Dev user is missing phone.");

  const expiresAt = Math.floor(Date.now() / 1000) + DEV_SESSION_SECONDS;
  const payload: DevTokenPayload = {
    sub: user.id,
    phone,
    exp: expiresAt,
  };
  const accessToken = signPayload(payload);
  return {
    accessToken,
    refreshToken: `${accessToken}.refresh`,
    expiresAt,
  };
}

export async function getDevUserFromToken(token: string): Promise<User | null> {
  if (!isDevOtpEnabled() || !token.startsWith(`${DEV_TOKEN_PREFIX}.`)) return null;

  const payload = verifyPayload(token);
  const { data, error } = await adminClient().auth.admin.getUserById(payload.sub);
  if (error || !data.user) throw new ApiError(401, "invalid_session", "Your session has expired.");
  return data.user;
}

async function findUserByPhone(phone: string): Promise<User | null> {
  const admin = adminClient().auth.admin;
  const normalizedPhone = normalizePhone(phone);
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    if (error) throw new ApiError(500, "dev_user_lookup_failed", error.message);

    const user = data.users.find((candidate) => normalizePhone(candidate.phone ?? "") === normalizedPhone);
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
  return null;
}

function normalizePhone(phone: string): string {
  return phone.replace(/^\+/, "");
}

function signPayload(payload: DevTokenPayload): string {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = hmac(encodedPayload);
  return `${DEV_TOKEN_PREFIX}.${encodedPayload}.${signature}`;
}

function verifyPayload(token: string): DevTokenPayload {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== DEV_TOKEN_PREFIX) {
    throw new ApiError(401, "invalid_session", "Your session has expired.");
  }

  const [, encodedPayload, signature] = parts;
  const expected = hmac(encodedPayload);
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new ApiError(401, "invalid_session", "Your session has expired.");
  }

  const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as DevTokenPayload;
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new ApiError(401, "invalid_session", "Your session has expired.");
  }
  return payload;
}

function hmac(value: string): string {
  return crypto.createHmac("sha256", devAuthSecret()).update(value).digest("base64url");
}

function devAuthSecret(): string {
  const secret = process.env.DEV_AUTH_SECRET || process.env.CRON_SECRET;
  if (!secret) throw new ApiError(500, "dev_auth_not_configured", "Dev auth secret is not configured.");
  return secret;
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}
