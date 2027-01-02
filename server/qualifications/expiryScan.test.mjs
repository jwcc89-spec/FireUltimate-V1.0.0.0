import assert from "node:assert/strict";
import test from "node:test";
import { departmentDateKey, dueExpirations } from "./expiryScan.mjs";

const day = (value) => new Date(`${value}T00:00:00Z`);
const tables = {
  qualifications: [
    { id: "medic", name: "Paramedic", active: true },
    { id: "test", name: "Test Seat", active: true },
    { id: "gone", name: "Old Badge", active: false },
  ],
  users: [{ id: "u1" }, { id: "u2" }, { id: "u3" }],
  details: [{ userId: "u3", emsLicenseExpiresOn: day("2027-01-10") }],
  holdings: [
    { userId: "u1", qualificationId: "test", expiresOn: day("2027-01-02") },
    { userId: "u2", qualificationId: "test", expiresOn: day("2026-12-31") },
    { userId: "u1", qualificationId: "gone", expiresOn: day("2027-01-02") },
    { userId: "u2", qualificationId: "medic", expiresOn: day("2027-01-02") },
    { userId: "u3", qualificationId: "medic", expiresOn: null },
    { userId: "u3", qualificationId: "test", expiresOn: day("2027-03-01") },
  ],
};

test("warns inside 30 days, reports expired after the last good day, and uses the license date for Paramedic", () => {
  assert.deepEqual(
    dueExpirations(tables, "2027-01-01").map((item) => [item.userId, item.qualification, item.expiresOn, item.expired]),
    [
      ["u1", "Test Seat", "2027-01-02", false],
      ["u2", "Test Seat", "2026-12-31", true],
      ["u3", "Paramedic", "2027-01-10", false],
    ],
  );
});

test("the last good day is not yet expired", () => {
  const [item] = dueExpirations({ ...tables, holdings: [tables.holdings[0]] }, "2027-01-02");
  assert.equal(item.expired, false);
});

test("the date follows the department's time zone", () => {
  const now = new Date("2027-01-02T05:30:00Z");
  assert.equal(departmentDateKey("GMT-06:00 Central", now), "2027-01-01");
  assert.equal(departmentDateKey("GMT-05:00 Eastern", now), "2027-01-02");
  assert.equal(departmentDateKey("", now), "2027-01-01");
});
