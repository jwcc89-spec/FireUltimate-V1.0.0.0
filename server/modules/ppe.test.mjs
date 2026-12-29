import test from "node:test";
import { register } from "./ppe.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("ppe health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/ppe", module: "ppe", view: "ppe.view", manage: "ppe.manage" }));
