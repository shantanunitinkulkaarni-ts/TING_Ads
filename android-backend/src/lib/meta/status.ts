export type StoredMetaConnection = {
  meta_status?: string | null;
  meta_business_id?: string | null;
  meta_ad_account_id?: string | null;
  meta_page_id?: string | null;
  meta_access_token?: string | null;
  meta_token_expires_at?: string | null;
};

export type MetaConnectionHealth = {
  ready: boolean;
  status: "connected" | "not_connected" | "needs_attention";
  missing: string[];
  tokenExpired: boolean;
  tokenExpiresSoon: boolean;
  nextStep: string;
};

const EXPIRY_WARNING_DAYS = 7;

export function buildMetaConnectionHealth(
  connection: StoredMetaConnection,
  now = new Date(),
): MetaConnectionHealth {
  const missing = [
    fieldMissing(connection.meta_business_id, "business_id"),
    fieldMissing(connection.meta_ad_account_id, "ad_account_id"),
    fieldMissing(connection.meta_page_id, "page_id"),
    fieldMissing(connection.meta_access_token, "access_token"),
  ].filter(Boolean) as string[];

  const expiry = parseExpiry(connection.meta_token_expires_at);
  const tokenExpired = expiry ? expiry.getTime() <= now.getTime() : false;
  const tokenExpiresSoon = expiry
    ? expiry.getTime() > now.getTime() && expiry.getTime() <= now.getTime() + EXPIRY_WARNING_DAYS * 24 * 60 * 60 * 1000
    : false;
  const ready = missing.length === 0 && !tokenExpired;

  return {
    ready,
    status: ready && connection.meta_status === "connected" ? "connected" : missing.length === 4 ? "not_connected" : "needs_attention",
    missing,
    tokenExpired,
    tokenExpiresSoon,
    nextStep: metaNextStep({ ready, missing, tokenExpired, tokenExpiresSoon }),
  };
}

function metaNextStep(input: {
  ready: boolean;
  missing: string[];
  tokenExpired: boolean;
  tokenExpiresSoon: boolean;
}): string {
  if (input.ready && input.tokenExpiresSoon) {
    return "Meta is connected. Token expires soon, reconnect when convenient.";
  }
  if (input.ready) {
    return "Meta is connected and ready for ads.";
  }
  if (input.tokenExpired) {
    return "Meta token expired. Connect Meta again.";
  }
  if (input.missing.length > 0) {
    return "Meta connection is incomplete. Connect Meta again.";
  }
  return "Connect Meta before running ads.";
}

function fieldMissing(value: string | null | undefined, field: string): string | null {
  return value?.trim() ? null : field;
}

function parseExpiry(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
