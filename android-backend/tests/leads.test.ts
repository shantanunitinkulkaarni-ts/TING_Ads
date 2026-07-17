import assert from "node:assert/strict";
import test from "node:test";

import { leadDisplaySource } from "../src/lib/leads";

test("prefers campaign title for lead source display", () => {
  assert.equal(
    leadDisplaySource({ source: "meta_leadgen", campaignTitle: "Weekend offer campaign" }),
    "Weekend offer campaign",
  );
});

test("uses friendly Meta lead source fallback", () => {
  assert.equal(leadDisplaySource({ source: "meta_leadgen" }), "Meta lead form");
  assert.equal(leadDisplaySource({ source: "walk_in" }), "walk_in");
  assert.equal(leadDisplaySource({}), "Lead");
});
