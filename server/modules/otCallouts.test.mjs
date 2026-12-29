import test from "node:test";
import { register } from "./otCallouts.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("otCallouts health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/ot-callouts", module: "otCallouts", view: "otCallout.view", manage: "otCallout.manage" }));
