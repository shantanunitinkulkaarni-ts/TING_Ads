import assert from "node:assert/strict";
import test from "node:test";

import { buildOverviewReport } from "../src/lib/reports";

test("builds campaign overview totals", () => {
  const report = buildOverviewReport([
    {
      status: "live",
      lead_count: 4,
      impressions: 1000,
      clicks: 50,
      spend_rupees: 400,
    },
    {
      status: "paused",
      lead_count: 1,
      impressions: 200,
      clicks: 10,
      spend_rupees: "100",
    },
  ]);

  assert.deepEqual(report, {
    activeCampaigns: 1,
    totalLeads: 5,
    totalImpressions: 1200,
    totalClicks: 60,
    totalSpendRupees: 500,
    costPerLeadRupees: 100,
  });
});

test("keeps cost per lead empty when there are no leads", () => {
  const report = buildOverviewReport([{ status: "live", lead_count: 0, spend_rupees: 200 }]);
  assert.equal(report.costPerLeadRupees, null);
});

