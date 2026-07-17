import { z } from "zod";

import { buildAssistantReply, buildCampaignDraftIntent, type CampaignDraftIntent } from "@/lib/campaign-intent";

export type ChatBrainInput = {
  message: string;
  business?: {
    name?: string;
    category?: string;
  };
};

export type ChatBrainResult = {
  assistantMessage: string;
  draftIntent: CampaignDraftIntent | null;
  source: "ai" | "fallback";
};

export type AiChatConfig = {
  configured: boolean;
  baseUrl: string;
  model: string;
  provider: "openai_compatible" | "z_ai" | "openai" | "fallback";
};

const aiResponseSchema = z.object({
  assistant_message: z.string().trim().min(1).max(800),
  draft: z
    .object({
      should_create: z.boolean(),
      title: z.string().trim().min(2).max(80).optional(),
      daily_budget_rupees: z.number().int().positive().max(500).optional(),
    })
    .optional(),
});

export async function runChatBrain(input: ChatBrainInput): Promise<ChatBrainResult> {
  const fallbackIntent = buildCampaignDraftIntent(input.message);
  const fallbackMessage = buildAssistantReply(input.message, fallbackIntent);

  const config = getAiChatConfig();
  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || process.env.GLM_API_KEY;

  if (!apiKey || !config.configured) {
    return { assistantMessage: fallbackMessage, draftIntent: fallbackIntent, source: "fallback" };
  }

  try {
    const ai = await callOpenAICompatibleJson({
      apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      input,
    });
    const parsed = aiResponseSchema.parse(ai);
    const aiDraft = toDraftIntent(input.message, parsed);
    return {
      assistantMessage: parsed.assistant_message,
      draftIntent: aiDraft,
      source: "ai",
    };
  } catch (error) {
    console.warn("AI chat fallback used", error);
    return { assistantMessage: fallbackMessage, draftIntent: fallbackIntent, source: "fallback" };
  }
}

export function getAiChatConfig(env: NodeJS.ProcessEnv = process.env): AiChatConfig {
  const hasGeneric = Boolean(env.AI_API_KEY?.trim());
  const hasOpenAi = Boolean(env.OPENAI_API_KEY?.trim());
  const hasGlm = Boolean(env.GLM_API_KEY?.trim());
  const provider = hasGeneric
    ? "openai_compatible"
    : hasGlm
      ? "z_ai"
      : hasOpenAi
        ? "openai"
        : "fallback";

  return {
    configured: hasGeneric || hasOpenAi || hasGlm,
    provider,
    baseUrl: env.AI_BASE_URL || (hasGlm ? "https://api.z.ai/api/paas/v4" : "https://api.openai.com/v1"),
    model: env.AI_MODEL || (hasGlm ? "glm-4.5-flash" : "gpt-4.1-mini"),
  };
}

function toDraftIntent(message: string, parsed: z.infer<typeof aiResponseSchema>): CampaignDraftIntent | null {
  if (!parsed.draft?.should_create) return null;
  if (!parsed.draft.title || !parsed.draft.daily_budget_rupees) return null;

  return {
    actionType: "create_campaign",
    title: parsed.draft.title,
    dailyBudgetRupees: parsed.draft.daily_budget_rupees,
    intentSnapshot: {
      raw_message: message.trim(),
      detected_goal: parsed.draft.title,
      detected_budget_rupees: parsed.draft.daily_budget_rupees,
    },
  };
}

async function callOpenAICompatibleJson(input: {
  apiKey: string;
  baseUrl: string;
  model: string;
  input: ChatBrainInput;
}): Promise<unknown> {
  const response = await fetch(`${input.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: input.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are TING, an ads assistant for Indian small businesses. Return only JSON. Never say an ad was published. If the owner wants promotion, create a draft under Rs 500/day and ask for PIN before publishing.",
        },
        {
          role: "user",
          content: JSON.stringify({
            business: input.input.business ?? {},
            owner_message: input.input.message,
            required_json_shape: {
              assistant_message: "short helpful reply",
              draft: {
                should_create: true,
                title: "campaign title",
                daily_budget_rupees: 200,
              },
            },
          }),
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`AI request failed: ${response.status} ${await response.text()}`);
  }

  const body = await response.json();
  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("AI response missing content.");
  return JSON.parse(content);
}
