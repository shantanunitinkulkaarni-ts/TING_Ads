import crypto from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";

import { parseMetaLeadEvents, verifyMetaSignature } from "../src/lib/meta/webhook";

test("verifies Meta SHA256 webhook signatures", () => {
  const rawBody = JSON.stringify({ hello: "world" });
  const secret = "test-secret";
  const signature = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  assert.equal(
    verifyMetaSignature({
      rawBody,
      appSecret: secret,
      signatureHeader: `sha256=${signature}`,
    }),
    true,
  );
});

test("rejects invalid Meta webhook signatures", () => {
  assert.equal(
    verifyMetaSignature({
      rawBody: "{}",
      appSecret: "test-secret",
      signatureHeader: "sha256=bad",
    }),
    false,
  );
});

test("extracts leadgen events from Meta webhook body", () => {
  const events = parseMetaLeadEvents({
    entry: [
      {
        changes: [
          {
            field: "leadgen",
            value: {
              leadgen_id: "lead-1",
              campaign_id: "campaign-1",
              ad_id: "ad-1",
              created_time: 123,
            },
          },
        ],
      },
    ],
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].metaLeadId, "lead-1");
  assert.equal(events[0].metaCampaignId, "campaign-1");
  assert.equal(events[0].metaAdId, "ad-1");
});

