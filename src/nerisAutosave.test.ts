import assert from "node:assert/strict";
import test from "node:test";
import {
  formatNerisSaveClock,
  nerisDraftSignature,
  nerisSaveClockLabel,
} from "./nerisAutosave.ts";

test("signature ignores key order and changes when a value changes", () => {
  const a = nerisDraftSignature({ one: "1", two: "2" }, [], []);
  const b = nerisDraftSignature({ two: "2", one: "1" }, [], []);
  assert.equal(a, b);
  assert.notEqual(a, nerisDraftSignature({ one: "1", two: "3" }, [], []));
});

test("signature changes when aid entries change", () => {
  const base = nerisDraftSignature({}, [], []);
  assert.notEqual(
    base,
    nerisDraftSignature({}, [{ aidDirection: "given", aidType: "fire", aidDepartment: "X" }], []),
  );
  assert.notEqual(base, nerisDraftSignature({}, [], [{ aidDirection: "GIVEN", aidType: "ems" }]));
});

test("save clock is 24-hour and zero padded", () => {
  assert.equal(formatNerisSaveClock(new Date(2026, 11, 13, 0, 5, 9)), "00:05:09");
  assert.equal(formatNerisSaveClock(new Date(2026, 11, 13, 23, 59, 1)), "23:59:01");
});

test("indicator label shows HH:MM or nothing", () => {
  assert.equal(nerisSaveClockLabel("14:05:33"), "14:05");
  assert.equal(nerisSaveClockLabel("9:07:00"), "09:07");
  assert.equal(nerisSaveClockLabel("Not saved"), "");
  assert.equal(nerisSaveClockLabel(""), "");
});
