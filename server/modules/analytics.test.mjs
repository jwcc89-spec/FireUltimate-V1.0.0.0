import test from "node:test";
import { register } from "./analytics.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("analytics health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/analytics", module: "analytics", view: "analytics.view", manage: "analytics.manage" }));
