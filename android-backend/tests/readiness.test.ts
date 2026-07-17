import assert from "node:assert/strict";
import test from "node:test";

import { buildBackendReadiness, buildLaunchReadiness } from "../src/lib/readiness";

test("reports missing backend configuration groups", () => {
  const readiness = buildBackendReadiness({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    CRON_SECRET: "cron",
  });

  assert.equal(readiness.status, "needs_configuration");
  assert.equal(readiness.checks.supabase, true);
  assert.equal(readiness.checks.cron, true);
  assert.equal(readiness.checks.ai, false);
  assert.deepEqual(readiness.missing, ["ai", "metaOAuth", "metaWebhook"]);
});

test("reports ready when required backend groups are configured", () => {
  const readiness = buildBackendReadiness({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    AI_API_KEY: "ai",
    META_APP_ID: "meta-app",
    META_APP_SECRET: "meta-secret",
    META_REDIRECT_URI: "https://example.com/api/meta/callback",
    META_WEBHOOK_VERIFY_TOKEN: "verify",
    CRON_SECRET: "cron",
  });

  assert.equal(readiness.status, "ready");
  assert.deepEqual(readiness.missing, []);
});

test("summarizes launch readiness without claiming live verification", () => {
  const readiness = buildLaunchReadiness({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
    AI_API_KEY: "ai",
    META_APP_ID: "meta-app",
    META_APP_SECRET: "meta-secret",
    META_REDIRECT_URI: "https://example.com/api/meta/callback",
    META_WEBHOOK_VERIFY_TOKEN: "verify",
    CRON_SECRET: "cron",
  });

  assert.equal(readiness.status, "ready_for_live_verification");
  assert.equal(readiness.requirements.every((item) => item.ready), true);
  assert.ok(readiness.liveVerificationRequired.length >= 1);
});

test("launch readiness reports missing configuration", () => {
  const readiness = buildLaunchReadiness({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "anon",
    SUPABASE_SERVICE_ROLE_KEY: "service",
  });

  assert.equal(readiness.status, "needs_configuration");
  assert.equal(readiness.requirements.find((item) => item.id === "ai_chat")?.ready, false);
});
