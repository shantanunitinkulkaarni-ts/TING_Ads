export type MetaLeadDetails = {
  name?: string;
  phone?: string;
  email?: string;
  raw: unknown;
};

type MetaLeadField = {
  name?: string;
  values?: string[];
};

type MetaLeadResponse = {
  field_data?: MetaLeadField[];
};

const META_API_VERSION = "v19.0";
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

export async function getMetaLeadDetails(input: {
  accessToken: string;
  metaLeadId: string;
}): Promise<MetaLeadDetails> {
  const url = `${META_API_BASE}/${input.metaLeadId}?fields=field_data&access_token=${encodeURIComponent(input.accessToken)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Meta lead detail failed: ${await response.text()}`);
  const body = (await response.json()) as MetaLeadResponse;
  return parseMetaLeadDetails(body);
}

export function parseMetaLeadDetails(body: MetaLeadResponse): MetaLeadDetails {
  const fields = body.field_data ?? [];
  return {
    name: firstFieldValue(fields, ["full_name", "name", "first_name", "last_name"]),
    phone: firstFieldValue(fields, ["phone_number", "phone", "mobile", "mobile_number"]),
    email: firstFieldValue(fields, ["email", "email_address"]),
    raw: body,
  };
}

function firstFieldValue(fields: MetaLeadField[], names: string[]): string | undefined {
  for (const name of names) {
    const field = fields.find((candidate) => candidate.name?.toLowerCase() === name);
    const value = field?.values?.[0]?.trim();
    if (value) return value;
  }
  return undefined;
}

