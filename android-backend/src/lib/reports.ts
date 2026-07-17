export type CampaignReportRow = {
  status: string;
  lead_count: number;
  impressions?: number;
  clicks?: number;
  spend_rupees?: number | string;
};

export type OverviewReport = {
  activeCampaigns: number;
  totalLeads: number;
  totalImpressions: number;
  totalClicks: number;
  totalSpendRupees: number;
  costPerLeadRupees: number | null;
};

export function buildOverviewReport(campaigns: CampaignReportRow[]): OverviewReport {
  const totalLeads = campaigns.reduce((sum, campaign) => sum + Number(campaign.lead_count ?? 0), 0);
  const totalSpendRupees = Math.round(
    campaigns.reduce((sum, campaign) => sum + Number(campaign.spend_rupees ?? 0), 0),
  );

  return {
    activeCampaigns: campaigns.filter((campaign) => campaign.status === "live").length,
    totalLeads,
    totalImpressions: campaigns.reduce((sum, campaign) => sum + Number(campaign.impressions ?? 0), 0),
    totalClicks: campaigns.reduce((sum, campaign) => sum + Number(campaign.clicks ?? 0), 0),
    totalSpendRupees,
    costPerLeadRupees: totalLeads > 0 ? Math.round(totalSpendRupees / totalLeads) : null,
  };
}

