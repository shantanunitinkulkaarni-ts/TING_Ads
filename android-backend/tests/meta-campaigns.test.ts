import assert from "node:assert/strict";
import test from "node:test";

import { buildDefaultMetaDraft, createMetaCampaign, mapMetaCampaignStatus, normalizeAdAccountId } from "../src/lib/meta/campaigns";

test("normalizes Meta ad account ids", () => {
  assert.equal(normalizeAdAccountId("123456"), "act_123456");
  assert.equal(normalizeAdAccountId("act_123456"), "act_123456");
});

test("builds a safe default Meta campaign draft", () => {
  const draft = buildDefaultMetaDraft({
    title: "Salon weekend offer",
    dailyBudgetRupees: 300,
    businessName: "Maya Salon",
    siteUrl: "https://example.com",
  });

  assert.equal(draft.dailyBudgetRupees, 300);
  assert.equal(draft.linkUrl, "https://example.com");
  assert.match(draft.primaryText, /Maya Salon/);
  assert.equal(draft.headline, "Salon weekend offer");
});

test("creates Meta campaigns as active when publishing", async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  const ids = ["campaign-1", "adset-1", "creative-1", "ad-1"];

  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({
      url: String(url),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    return Response.json({ id: ids[requests.length - 1] });
  }) as typeof fetch;

  try {
    const refs = await createMetaCampaign(
      "token-1",
      { metaAdAccountId: "123456", metaPageId: "page-1" },
      {
        title: "Salon weekend offer",
        dailyBudgetRupees: 300,
        primaryText: "Book a salon visit this weekend.",
        headline: "Salon offer",
        linkUrl: "https://example.com",
      },
    );

    assert.deepEqual(refs, {
      campaignId: "campaign-1",
      adSetId: "adset-1",
      creativeId: "creative-1",
      adId: "ad-1",
    });
    assert.equal(requests[0].body.status, "ACTIVE");
    assert.equal(requests[1].body.status, "ACTIVE");
    assert.equal(requests[3].body.status, "ACTIVE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("maps Meta delivery statuses to local campaign states", () => {
  assert.equal(mapMetaCampaignStatus("ACTIVE", "ACTIVE"), "live");
  assert.equal(mapMetaCampaignStatus("PAUSED", "PAUSED"), "paused");
  assert.equal(mapMetaCampaignStatus("ACTIVE", "DISAPPROVED"), "failed");
  assert.equal(mapMetaCampaignStatus("ACTIVE", "PENDING_REVIEW"), "in_review");
  assert.equal(mapMetaCampaignStatus("ACTIVE", ""), "live");
});
