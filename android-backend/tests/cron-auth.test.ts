import assert from "node:assert/strict";
import test from "node:test";

import { ApiError, requireCronSecret } from "../src/lib/backend";

test("accepts cron secret from bearer auth", () => {
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "secret";
  try {
    requireCronSecret(new Request("https://ting.test", { headers: { authorization: "Bearer secret" } }));
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test("rejects missing or invalid cron secret", () => {
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = "secret";
  try {
    assert.throws(
      () => requireCronSecret(new Request("https://ting.test", { headers: { authorization: "Bearer bad" } })),
      ApiError,
    );
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

