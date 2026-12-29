import test from "node:test";
import { register } from "./vacationBid.mjs";
import { checkModuleHealth } from "./moduleHealthTestKit.mjs";

test("vacationBid health answers only for the signed-in department", () =>
  checkModuleHealth(register, { route: "/api/vacation-bid", module: "vacationBid", view: "vacationBid.view", manage: "vacationBid.manage" }));
