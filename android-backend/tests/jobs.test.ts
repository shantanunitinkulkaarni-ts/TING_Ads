import assert from "node:assert/strict";
import test from "node:test";

import { ApiError } from "../src/lib/backend";
import { buildInsightSyncIdempotencyKey, requirePayloadInteger, requirePayloadString, shouldFailCampaignForJob } from "../src/lib/jobs";

test("reads required string job payload values", () => {
  assert.equal(requirePayloadString({ campaign_id: "campaign-1" }, "campaign_id"), "campaign-1");
});

test("rejects missing job payload values", () => {
  assert.throws(() => requirePayloadString({}, "campaign_id"), ApiError);
});

test("reads required integer job payload values", () => {
  assert.equal(requirePayloadInteger({ daily_budget_rupees: 300 }, "daily_budget_rupees"), 300);
});

test("rejects invalid integer job payload values", () => {
  assert.throws(() => requirePayloadInteger({ daily_budget_rupees: 0 }, "daily_budget_rupees"), ApiError);
});

test("builds hourly insight sync idempotency keys", () => {
  assert.equal(
    buildInsightSyncIdempotencyKey("campaign-1", "2026-07-17T10"),
    "sync_insights:campaign-1:2026-07-17T10",
  );
});

test("only exhausted publish jobs fail the campaign", () => {
  assert.equal(shouldFailCampaignForJob("publish_campaign"), true);
  assert.equal(shouldFailCampaignForJob("pause_campaign"), false);
  assert.equal(shouldFailCampaignForJob("resume_campaign"), false);
  assert.equal(shouldFailCampaignForJob("change_budget"), false);
  assert.equal(shouldFailCampaignForJob("sync_insights"), false);
});
