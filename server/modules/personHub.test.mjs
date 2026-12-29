import test from "node:test";
import { register } from "./personHub.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("personHub health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/person-hub", module: "personHub", view: "users.manage", manage: "users.manage" }));
