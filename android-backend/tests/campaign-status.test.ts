import assert from "node:assert/strict";
import test from "node:test";

import { campaignNextStep } from "../src/lib/campaign-status";

test("explains campaign next steps in owner language", () => {
  assert.equal(campaignNextStep({ status: "queued" }), "Waiting for backend worker.");
  assert.equal(campaignNextStep({ status: "in_review" }), "Sent to Meta. Waiting for review.");
  assert.equal(campaignNextStep({ status: "live" }), "Running now. Watch leads and spend.");
  assert.equal(campaignNextStep({ status: "failed" }), "Needs attention. Check Meta connection or try a new campaign.");
});

test("failed backend job takes priority in campaign next step", () => {
  assert.equal(
    campaignNextStep({ status: "queued", lastError: "Meta API failed" }),
    "Needs attention. Run sync again or check the Meta connection.",
  );
});
