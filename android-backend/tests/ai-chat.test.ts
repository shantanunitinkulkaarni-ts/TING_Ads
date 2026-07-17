import assert from "node:assert/strict";
import test from "node:test";

import { getAiChatConfig, runChatBrain } from "../src/lib/ai-chat";

test("chat brain falls back when no AI key is configured", async () => {
  const previousAi = process.env.AI_API_KEY;
  const previousOpenAi = process.env.OPENAI_API_KEY;
  const previousGlm = process.env.GLM_API_KEY;
  delete process.env.AI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GLM_API_KEY;

  try {
    const result = await runChatBrain({
      message: "Run an ad for my cloth shop sale Rs 300 daily",
      business: { name: "Kumar Cloth Store", category: "retail" },
    });

    assert.equal(result.source, "fallback");
    assert.ok(result.draftIntent);
    assert.equal(result.draftIntent.dailyBudgetRupees, 300);
    assert.match(result.assistantMessage, /PIN/i);
  } finally {
    if (previousAi === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = previousAi;
    if (previousOpenAi === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousOpenAi;
    if (previousGlm === undefined) delete process.env.GLM_API_KEY;
    else process.env.GLM_API_KEY = previousGlm;
  }
});

test("reports AI chat configuration without exposing secrets", () => {
  assert.deepEqual(
    getAiChatConfig({ OPENAI_API_KEY: "secret" } as unknown as NodeJS.ProcessEnv),
    {
      configured: true,
      provider: "openai",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4.1-mini",
    },
  );

  assert.equal(getAiChatConfig({} as unknown as NodeJS.ProcessEnv).configured, false);
  assert.equal(getAiChatConfig({ GLM_API_KEY: "secret" } as unknown as NodeJS.ProcessEnv).provider, "z_ai");
});
