import assert from "node:assert/strict";
import test from "node:test";
import { editRuleForType, reviewEditAllows } from "../api/qm";

test("review type edit rules default by name (16.1)", () => {
  assert.deepEqual(editRuleForType({}, "Documentation"), { mode: "all", fields: [] });
  assert.deepEqual(editRuleForType({}, "Billing"), { mode: "list", fields: ["ePayment.*"] });
  assert.deepEqual(editRuleForType({}, "Clinical"), { mode: "none", fields: [] });
});

test("reviewer edit check matches the server", () => {
  const billing = { all: false, fields: ["ePayment.*", "eDisposition.12"] };
  assert.equal(reviewEditAllows(billing, "ePayment.01"), true);
  assert.equal(reviewEditAllows(billing, "eDisposition.12"), true);
  assert.equal(reviewEditAllows(billing, "eSituation.11"), false);
  assert.equal(reviewEditAllows({ all: true, fields: [] }, "eRecord.01"), false);
  assert.equal(reviewEditAllows(null, "ePayment.01"), false);
});
