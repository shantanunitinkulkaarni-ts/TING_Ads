import assert from "node:assert/strict";
import test from "node:test";

import { checkCampaignGuardrails } from "../src/lib/guardrails";

test("blocks every protected action without a verified PIN", () => {
  const actions = [
    "publish_campaign",
    "change_budget",
    "pause_campaign",
    "resume_campaign",
  ] as const;

  for (const action of actions) {
    const result = checkCampaignGuardrails({
      action,
      pinVerified: false,
      dailyBudgetRupees: 300,
    });
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.code, "pin_required");
  }
});

test("allows a verified action at the default Rs 500 cap", () => {
  assert.deepEqual(
    checkCampaignGuardrails({
      action: "publish_campaign",
      pinVerified: true,
      dailyBudgetRupees: 500,
    }),
    { allowed: true },
  );
});

test("blocks a budget above the configured cap", () => {
  const result = checkCampaignGuardrails({
    action: "change_budget",
    pinVerified: true,
    dailyBudgetRupees: 501,
  });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "budget_cap_exceeded");
});

test("rejects zero, negative, and fractional budgets", () => {
  for (const dailyBudgetRupees of [0, -10, 99.5]) {
    const result = checkCampaignGuardrails({
      action: "publish_campaign",
      pinVerified: true,
      dailyBudgetRupees,
    });
    assert.equal(result.allowed, false);
    if (!result.allowed) assert.equal(result.code, "invalid_budget");
  }
});
