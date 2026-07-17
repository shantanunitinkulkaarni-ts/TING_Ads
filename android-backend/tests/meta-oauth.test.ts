import assert from "node:assert/strict";
import test from "node:test";

import { createMetaOAuthState, verifyMetaOAuthState } from "../src/lib/meta/oauth";

test("creates and verifies signed Meta OAuth state", () => {
  const state = createMetaOAuthState({
    userId: "user-1",
    businessId: "business-1",
    secret: "secret",
    now: 1000,
  });

  assert.deepEqual(verifyMetaOAuthState({ state, secret: "secret", now: 2000 }), {
    userId: "user-1",
    businessId: "business-1",
  });
});

test("rejects expired Meta OAuth state", () => {
  const state = createMetaOAuthState({
    userId: "user-1",
    businessId: "business-1",
    secret: "secret",
    now: 1000,
  });

  assert.throws(() => verifyMetaOAuthState({ state, secret: "secret", now: 11 * 60 * 1000 }));
});

