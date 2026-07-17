import crypto from "node:crypto";

const META_API_VERSION = "v19.0";
const META_BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`;
const META_DIALOG_URL = `https://www.facebook.com/${META_API_VERSION}/dialog/oauth`;
const STATE_TTL_MS = 10 * 60 * 1000;

const META_SCOPES = [
  "ads_management",
  "business_management",
  "pages_read_engagement",
  "pages_manage_metadata",
].join(",");

type MetaOAuthState = {
  userId: string;
  businessId: string;
  exp: number;
  nonce: string;
};

export type MetaConnectionSelection = {
  accessToken: string;
  expiresAt?: string;
  businessId: string;
  adAccountId: string;
  pageId: string;
};

export function createMetaOAuthState(input: {
  userId: string;
  businessId: string;
  secret: string;
  now?: number;
}): string {
  const payload = base64Url(
    JSON.stringify({
      userId: input.userId,
      businessId: input.businessId,
      exp: (input.now ?? Date.now()) + STATE_TTL_MS,
      nonce: crypto.randomBytes(16).toString("hex"),
    } satisfies MetaOAuthState),
  );
  const signature = signStatePayload(payload, input.secret);
  return `${payload}.${signature}`;
}

export function verifyMetaOAuthState(input: {
  state: string;
  secret: string;
  now?: number;
}): { userId: string; businessId: string } {
  const [payload, signature] = input.state.split(".");
  if (!payload || !signature) throw new Error("Invalid Meta OAuth state.");

  const expected = signStatePayload(payload, input.secret);
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(signature);
  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    throw new Error("Invalid Meta OAuth state signature.");
  }

  const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as MetaOAuthState;
  if (!parsed.userId || !parsed.businessId || !parsed.exp || parsed.exp < (input.now ?? Date.now())) {
    throw new Error("Expired Meta OAuth state.");
  }
  return { userId: parsed.userId, businessId: parsed.businessId };
}

export function buildMetaOAuthUrl(input: {
  appId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.appId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: META_SCOPES,
    state: input.state,
  });
  return `${META_DIALOG_URL}?${params.toString()}`;
}

export async function exchangeMetaCode(input: {
  appId: string;
  appSecret: string;
  redirectUri: string;
  code: string;
}): Promise<{ accessToken: string; expiresAt?: string }> {
  const params = new URLSearchParams({
    client_id: input.appId,
    client_secret: input.appSecret,
    redirect_uri: input.redirectUri,
    code: input.code,
  });
  const response = await fetch(`${META_BASE_URL}/oauth/access_token?${params.toString()}`);
  if (!response.ok) throw new Error(`Meta token exchange failed: ${await response.text()}`);
  const body = await response.json();
  return {
    accessToken: body.access_token,
    expiresAt: body.expires_in
      ? new Date(Date.now() + Number(body.expires_in) * 1000).toISOString()
      : undefined,
  };
}

export async function selectMetaConnection(accessToken: string): Promise<MetaConnectionSelection> {
  const [pages, accounts, businesses] = await Promise.all([
    getMetaList<{ id: string }>(`/me/accounts?fields=id,name&access_token=${encodeURIComponent(accessToken)}`),
    getMetaList<{ id: string }>(`/me/adaccounts?fields=id,name&access_token=${encodeURIComponent(accessToken)}`),
    getMetaList<{ id: string }>(`/me/businesses?fields=id,name&access_token=${encodeURIComponent(accessToken)}`),
  ]);

  const page = pages[0];
  const account = accounts[0];
  if (!page || !account) {
    throw new Error("Meta account needs at least one Page and one Ad Account.");
  }

  return {
    accessToken,
    businessId: businesses[0]?.id ?? account.id,
    adAccountId: account.id,
    pageId: page.id,
  };
}

function signStatePayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function base64Url(value: string): string {
  return Buffer.from(value).toString("base64url");
}

async function getMetaList<T>(pathWithQuery: string): Promise<T[]> {
  const response = await fetch(`${META_BASE_URL}${pathWithQuery}`);
  if (!response.ok) throw new Error(`Meta graph request failed: ${await response.text()}`);
  const body = await response.json();
  return Array.isArray(body.data) ? body.data : [];
}

