import test from "node:test";
import { register } from "./supplies.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("supplies health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/supplies", module: "supplies", view: "supplies.view", manage: "supplies.manage" }));
