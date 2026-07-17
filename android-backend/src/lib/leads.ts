export type LeadDisplayInput = {
  source?: string | null;
  campaignTitle?: string | null;
};

export function leadDisplaySource(input: LeadDisplayInput): string {
  if (input.campaignTitle?.trim()) return input.campaignTitle.trim();
  if (input.source === "meta_leadgen") return "Meta lead form";
  return input.source?.trim() || "Lead";
}
