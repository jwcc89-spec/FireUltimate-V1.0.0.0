import assert from "node:assert/strict";
import test from "node:test";
import { dateKeyOf, effectiveDates, isFilterActive, matchesFieldFilter, rangeBounds } from "./tableFilters";

const TODAY = new Date(2026, 11, 10, 9, 30);

test("date presets count back from today, today included", () => {
  assert.deepEqual(rangeBounds("today", TODAY), { from: "2026-12-10", to: "2026-12-10" });
  assert.deepEqual(rangeBounds("last7", TODAY), { from: "2026-12-04", to: "2026-12-10" });
  assert.deepEqual(rangeBounds("last30", TODAY), { from: "2026-11-11", to: "2026-12-10" });
  assert.deepEqual(rangeBounds("thisYear", TODAY), { from: "2026-01-01", to: "2026-12-10" });
  assert.deepEqual(effectiveDates({ range: "custom", from: "2026-01-05" }, TODAY), { from: "2026-01-05", to: "" });
});

test("cell dates read plain dates, local date-times and UTC timestamps", () => {
  assert.equal(dateKeyOf("2026-12-10"), "2026-12-10");
  assert.equal(dateKeyOf("2026-12-10T23:59:00"), "2026-12-10");
  assert.equal(dateKeyOf(new Date(2026, 11, 10, 12).toISOString()), "2026-12-10");
  assert.equal(dateKeyOf("2m ago"), "");
});

test("text contains, dropdown matches exactly, dates stay inside the range", () => {
  assert.equal(matchesFieldFilter("123 Main St", { value: "main" }, "text", TODAY), true);
  assert.equal(matchesFieldFilter("Draft", { value: "draft" }, "select", TODAY), true);
  assert.equal(matchesFieldFilter("Draft Two", { value: "Draft" }, "select", TODAY), false);
  assert.equal(matchesFieldFilter("2026-12-01", { range: "last7" }, "date", TODAY), false);
  assert.equal(matchesFieldFilter("2026-12-05T10:00:00", { range: "last7" }, "date", TODAY), true);
  assert.equal(matchesFieldFilter("", { range: "last7" }, "date", TODAY), false);
  assert.equal(matchesFieldFilter("anything", { value: "  " }, "text", TODAY), true);
  assert.equal(isFilterActive({ range: "custom" }, "date"), false);
});
