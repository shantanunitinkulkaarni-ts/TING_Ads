import { errorResponse } from "@/lib/backend";
import { queueCampaignAction } from "@/lib/campaign-actions";

type RouteContext = {
  params: Promise<{ campaignId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { campaignId } = await context.params;
    return await queueCampaignAction({ request, campaignId, action: "resume_campaign" });
  } catch (error) {
    return errorResponse(error);
  }
}
