import test from "node:test";
import { register } from "./otEqualization.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("otEqualization health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/ot-equalization", module: "otEqualization", view: "otEqualization.view", manage: "otEqualization.manage" }));
