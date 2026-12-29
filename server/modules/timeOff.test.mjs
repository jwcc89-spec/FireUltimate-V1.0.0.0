import test from "node:test";
import { register } from "./timeOff.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("timeOff health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/time-off", module: "timeOff", view: "timeOff.view", manage: "timeOff.manage" }));
