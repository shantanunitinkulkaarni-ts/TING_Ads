import crypto from "node:crypto";

export type MetaLeadEvent = {
  metaLeadId: string;
  metaCampaignId?: string;
  metaAdId?: string;
  createdTime?: number;
  raw: unknown;
};

type MetaWebhookBody = {
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        leadgen_id?: string;
        campaign_id?: string;
        ad_id?: string;
        created_time?: number;
      };
    }>;
  }>;
};

export function verifyMetaSignature(input: {
  rawBody: string;
  signatureHeader: string | null;
  appSecret?: string;
}): boolean {
  if (!input.appSecret) return false;
  if (!input.signatureHeader?.startsWith("sha256=")) return false;

  const received = input.signatureHeader.slice("sha256=".length);
  const expected = crypto
    .createHmac("sha256", input.appSecret)
    .update(input.rawBody)
    .digest("hex");

  const receivedBuffer = Buffer.from(received, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (receivedBuffer.length !== expectedBuffer.length) return false;
  return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function parseMetaLeadEvents(body: MetaWebhookBody): MetaLeadEvent[] {
  const events: MetaLeadEvent[] = [];
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "leadgen") continue;
      const value = change.value;
      if (!value?.leadgen_id) continue;
      events.push({
        metaLeadId: value.leadgen_id,
        metaCampaignId: value.campaign_id,
        metaAdId: value.ad_id,
        createdTime: value.created_time,
        raw: value,
      });
    }
  }
  return events;
}

