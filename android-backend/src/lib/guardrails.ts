export const DEFAULT_DAILY_BUDGET_CAP_RUPEES = 500;

export type ProtectedCampaignAction =
  | "publish_campaign"
  | "change_budget"
  | "pause_campaign"
  | "resume_campaign";

type GuardrailInput = {
  action: ProtectedCampaignAction;
  pinVerified: boolean;
  dailyBudgetRupees?: number;
  budgetCapRupees?: number;
};

export type GuardrailDecision =
  | { allowed: true }
  | {
      allowed: false;
      code: "pin_required" | "invalid_budget" | "budget_cap_exceeded";
      message: string;
    };

export function checkCampaignGuardrails(input: GuardrailInput): GuardrailDecision {
  if (!input.pinVerified) {
    return {
      allowed: false,
      code: "pin_required",
      message: "Enter your PIN before TING changes an ad.",
    };
  }

  if (input.dailyBudgetRupees !== undefined) {
    if (!Number.isInteger(input.dailyBudgetRupees) || input.dailyBudgetRupees <= 0) {
      return {
        allowed: false,
        code: "invalid_budget",
        message: "Daily budget must be a positive whole number.",
      };
    }

    const cap = input.budgetCapRupees ?? DEFAULT_DAILY_BUDGET_CAP_RUPEES;
    if (input.dailyBudgetRupees > cap) {
      return {
        allowed: false,
        code: "budget_cap_exceeded",
        message: `Daily budget cannot exceed Rs ${cap}.`,
      };
    }
  }

  return { allowed: true };
}
