export type CampaignDraftIntent = {
  actionType: "create_campaign";
  title: string;
  dailyBudgetRupees: number;
  intentSnapshot: {
    raw_message: string;
    detected_goal: string;
    detected_budget_rupees: number;
  };
};

const DEFAULT_DRAFT_BUDGET_RUPEES = 200;
const CAMPAIGN_WORDS = [
  "ad",
  "ads",
  "advertise",
  "advertisement",
  "campaign",
  "lead",
  "leads",
  "sale",
  "offer",
  "discount",
  "customer",
  "customers",
  "promote",
  "boost",
];

export function buildCampaignDraftIntent(message: string): CampaignDraftIntent | null {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();
  const looksLikeCampaign = CAMPAIGN_WORDS.some((word) => lower.includes(word));
  if (!looksLikeCampaign) return null;

  const budget = extractBudgetRupees(lower) ?? DEFAULT_DRAFT_BUDGET_RUPEES;
  const title = buildTitle(trimmed);

  return {
    actionType: "create_campaign",
    title,
    dailyBudgetRupees: budget,
    intentSnapshot: {
      raw_message: trimmed,
      detected_goal: title,
      detected_budget_rupees: budget,
    },
  };
}

export function buildAssistantReply(message: string, draft: CampaignDraftIntent | null): string {
  if (!draft) {
    return "Tell me what you want to promote, the area, and daily budget. I will prepare the ad before anything is published.";
  }

  return `I prepared an ad draft: ${draft.title}. Daily budget is Rs ${draft.dailyBudgetRupees}. Enter your PIN to publish it.`;
}

function extractBudgetRupees(lower: string): number | null {
  const rsMatch = lower.match(/(?:rs|inr|rupees)\s*(\d{2,5})/i);
  if (rsMatch) return Number.parseInt(rsMatch[1], 10);

  const perDayMatch = lower.match(/(\d{2,5})\s*(?:per day|daily|day)/i);
  if (perDayMatch) return Number.parseInt(perDayMatch[1], 10);

  return null;
}

function buildTitle(message: string): string {
  const compact = message.replace(/\s+/g, " ").trim();
  if (compact.length <= 60) return compact;
  return `${compact.slice(0, 57).trim()}...`;
}

