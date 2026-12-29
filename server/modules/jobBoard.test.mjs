import test from "node:test";
import { register } from "./jobBoard.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("jobBoard health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/job-board", module: "jobBoard", view: "jobBoard.view", manage: "jobBoard.manage" }));
