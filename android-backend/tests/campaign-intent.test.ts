import assert from "node:assert/strict";
import test from "node:test";

import { buildAssistantReply, buildCampaignDraftIntent } from "../src/lib/campaign-intent";

test("creates a campaign draft from a shop owner ad request", () => {
  const draft = buildCampaignDraftIntent("Run an ad for my salon offer Rs 300 daily");

  assert.ok(draft);
  assert.equal(draft.actionType, "create_campaign");
  assert.equal(draft.dailyBudgetRupees, 300);
  assert.match(draft.title, /salon/i);
});

test("does not create a campaign draft from a general chat message", () => {
  const draft = buildCampaignDraftIntent("hello can you help me");
  assert.equal(draft, null);
});

test("assistant reply asks for PIN before publishing", () => {
  const draft = buildCampaignDraftIntent("promote my cloth shop sale 250 per day");
  const reply = buildAssistantReply("promote my cloth shop sale 250 per day", draft);

  assert.match(reply, /PIN/i);
  assert.match(reply, /Rs 250/);
});
