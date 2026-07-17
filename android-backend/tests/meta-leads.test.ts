import assert from "node:assert/strict";
import test from "node:test";

import { parseMetaLeadDetails } from "../src/lib/meta/leads";

test("extracts common Meta lead contact fields", () => {
  const details = parseMetaLeadDetails({
    field_data: [
      { name: "full_name", values: ["Priya Mehta"] },
      { name: "phone_number", values: ["+919000000001"] },
      { name: "email", values: ["priya@example.com"] },
    ],
  });

  assert.equal(details.name, "Priya Mehta");
  assert.equal(details.phone, "+919000000001");
  assert.equal(details.email, "priya@example.com");
});

test("falls back across alternate field names", () => {
  const details = parseMetaLeadDetails({
    field_data: [
      { name: "name", values: ["Rahul"] },
      { name: "mobile_number", values: ["9000000002"] },
      { name: "email_address", values: ["rahul@example.com"] },
    ],
  });

  assert.equal(details.name, "Rahul");
  assert.equal(details.phone, "9000000002");
  assert.equal(details.email, "rahul@example.com");
});

