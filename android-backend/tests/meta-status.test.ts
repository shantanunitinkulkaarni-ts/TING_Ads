import assert from "node:assert/strict";
import test from "node:test";

import { buildMetaConnectionHealth } from "../src/lib/meta/status";

const now = new Date("2026-07-17T10:00:00.000Z");

test("marks complete Meta connection ready", () => {
  const health = buildMetaConnectionHealth(
    {
      meta_status: "connected",
      meta_business_id: "biz-1",
      meta_ad_account_id: "act-1",
      meta_page_id: "page-1",
      meta_access_token: "token-1",
    },
    now,
  );

  assert.equal(health.ready, true);
  assert.equal(health.status, "connected");
  assert.deepEqual(health.missing, []);
});

test("reports missing Meta connection fields", () => {
  const health = buildMetaConnectionHealth({ meta_status: "not_connected" }, now);

  assert.equal(health.ready, false);
  assert.equal(health.status, "not_connected");
  assert.deepEqual(health.missing, ["business_id", "ad_account_id", "page_id", "access_token"]);
});

test("reports expired Meta token", () => {
  const health = buildMetaConnectionHealth(
    {
      meta_status: "connected",
      meta_business_id: "biz-1",
      meta_ad_account_id: "act-1",
      meta_page_id: "page-1",
      meta_access_token: "token-1",
      meta_token_expires_at: "2026-07-16T10:00:00.000Z",
    },
    now,
  );

  assert.equal(health.ready, false);
  assert.equal(health.status, "needs_attention");
  assert.equal(health.tokenExpired, true);
});

test("warns when Meta token expires soon", () => {
  const health = buildMetaConnectionHealth(
    {
      meta_status: "connected",
      meta_business_id: "biz-1",
      meta_ad_account_id: "act-1",
      meta_page_id: "page-1",
      meta_access_token: "token-1",
      meta_token_expires_at: "2026-07-20T10:00:00.000Z",
    },
    now,
  );

  assert.equal(health.ready, true);
  assert.equal(health.tokenExpiresSoon, true);
});
