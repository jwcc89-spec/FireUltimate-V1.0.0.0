import assert from "node:assert/strict";
import test from "node:test";
import { withoutHiddenSuperadmins } from "./permissions.mjs";

const people = [
  { id: "1", role: "superadmin" },
  { id: "2", role: "super_admin" },
  { id: "3", role: "admin" },
  { id: "4", role: "user" },
];

test("admin and below do not see superadmin accounts", () => {
  for (const viewer of ["admin", "subadmin", "user", ""]) {
    assert.deepEqual(withoutHiddenSuperadmins(people, viewer).map((row) => row.id), ["3", "4"], viewer);
  }
});

test("a superadmin sees everyone", () => {
  assert.deepEqual(withoutHiddenSuperadmins(people, "superadmin").map((row) => row.id), ["1", "2", "3", "4"]);
});

test("a custom role reader is used for nested rows", () => {
  const members = [{ userId: "1", user: { role: "Super Admin" } }, { userId: "3", user: { role: "admin" } }];
  assert.deepEqual(withoutHiddenSuperadmins(members, "admin", (row) => row.user?.role).map((row) => row.userId), ["3"]);
});
