export type CampaignStatusInput = {
  status: string;
  lastError?: string | null;
};

export function campaignNextStep(input: CampaignStatusInput): string {
  if (input.lastError) {
    return "Needs attention. Run sync again or check the Meta connection.";
  }

  switch (input.status) {
    case "queued":
      return "Waiting for backend worker.";
    case "in_review":
      return "Sent to Meta. Waiting for review.";
    case "live":
      return "Running now. Watch leads and spend.";
    case "paused":
      return "Paused. Resume when you want leads again.";
    case "failed":
      return "Needs attention. Check Meta connection or try a new campaign.";
    default:
      return "Draft saved.";
  }
}
