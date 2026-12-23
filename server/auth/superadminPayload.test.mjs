import assert from "node:assert/strict";
import test from "node:test";
import { keepHiddenSuperadminEntries } from "./superadminPayload.mjs";

const existing = {
  userFullNames: { superadmin: "Fire Ultimate HQ", jsmith: "John Smith", chief: "Pat Chief" },
  userTypeLabels: { superadmin: "Super Admin", jsmith: "User", chief: "Super Admin" },
  schedulerPersonnelRecords: [
    { name: "John Smith", shift: "A" },
    { name: "Pat Chief", shift: "B", qualifications: ["Captain"] },
  ],
};

test("an admin save keeps superadmin names, labels, and schedule records it could not see", () => {
  const payload = {
    userFullNames: { jsmith: "John Smith" },
    userTypeLabels: { jsmith: "User" },
    schedulerPersonnelRecords: [{ name: "John Smith", shift: "C" }],
  };
  keepHiddenSuperadminEntries(payload, existing, ["superadmin", "Chief"]);
  assert.deepEqual(payload.userFullNames, { jsmith: "John Smith", superadmin: "Fire Ultimate HQ", chief: "Pat Chief" });
  assert.equal(payload.userTypeLabels.chief, "Super Admin");
  assert.deepEqual(payload.schedulerPersonnelRecords, [
    { name: "John Smith", shift: "C" },
    { name: "Pat Chief", shift: "B", qualifications: ["Captain"] },
  ]);
});

test("records of regular people removed by the admin stay removed", () => {
  const payload = { schedulerPersonnelRecords: [] };
  keepHiddenSuperadminEntries(payload, existing, ["superadmin"]);
  assert.deepEqual(payload.schedulerPersonnelRecords, []);
});

test("an edited superadmin entry sent in the save is not overwritten", () => {
  const payload = { schedulerPersonnelRecords: [{ name: "Pat Chief", shift: "A" }] };
  keepHiddenSuperadminEntries(payload, existing, ["chief"]);
  assert.deepEqual(payload.schedulerPersonnelRecords, [{ name: "Pat Chief", shift: "A" }]);
});
