import test from "node:test";
import { register } from "./journal.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("journal health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/journal", module: "journal", view: "journal.view", manage: "journal.manage" }));
