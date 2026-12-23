import assert from "node:assert/strict";
import test from "node:test";
import { bulkTestError, buildBulkTestRecords, defaultTestType, type BulkTestForm } from "./bulkTest";

const form: BulkTestForm = {
  testType: "Hose Service Test",
  typeId: "type-1962",
  testedOn: "2026-12-23",
  testedBy: "Alice Adams",
  vendorId: "",
  note: "Annual test",
};
const items = [
  { id: "h1", name: "Attack Line 1" },
  { id: "h2", name: "Attack Line 2" },
  { id: "h3", name: "Supply Line 1" },
];

test("each selected item gets its own record; only failed items go out of service", () => {
  const records = buildBulkTestRecords(form, items, new Set(["h2"]));
  assert.equal(records.length, 3);
  assert.deepEqual(records.map((record) => record.assets[0].ref), ["h1", "h2", "h3"]);
  assert.deepEqual(records.map((record) => record.status), ["Completed", "Open", "Completed"]);
  assert.deepEqual(records.map((record) => record.outOfService), [false, true, false]);
  assert.equal(records[0].completedDate, "2026-12-23");
  assert.equal(records[1].completedDate, "");
  assert.equal(records[1].priority, "High");
  assert.equal(records[0].description, "Hose Service Test: Passed. Annual test");
  assert.equal(records[1].description, "Hose Service Test: Failed. Annual test");
  assert.equal(records[0].typeId, "type-1962");
  assert.equal(records[0].performedByKind, "personnel");
});

test("a vendor-only test is recorded as performed by the vendor", () => {
  const [record] = buildBulkTestRecords({ ...form, testedBy: " ", vendorId: "v1", note: "" }, items.slice(0, 1), new Set());
  assert.equal(record.performedByKind, "vendor");
  assert.equal(record.vendorId, "v1");
  assert.equal(record.description, "Hose Service Test: Passed");
});

test("the form needs items, a date and who tested", () => {
  assert.equal(bulkTestError(form, []), "Select at least one item.");
  assert.equal(bulkTestError({ ...form, testedOn: "" }, items), "Enter the test date.");
  assert.match(bulkTestError({ ...form, testedBy: "", vendorId: "" }, items), /who tested/);
  assert.equal(bulkTestError(form, items), "");
  assert.equal(defaultTestType("SCBA"), "SCBA Flow Test");
  assert.equal(defaultTestType(undefined), "Hose Service Test");
});
