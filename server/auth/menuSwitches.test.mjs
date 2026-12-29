import assert from "node:assert/strict";
import test from "node:test";
import {
  SWITCHABLE_MENUS,
  applyMenuSwitchesToGrants,
  disabledListFromChecks,
  isMenuOff,
  isRequestBlockedByMenuSwitch,
  menuSwitchView,
  normalizeDisabledMenus,
} from "./menuSwitches.mjs";
import { ACCESS_CATALOG } from "./accessCatalog.mjs";
import { roleLevel } from "./permissions.mjs";

/** Menus and pages added by the Kankakee sprint (A0). They start off for every department. */
const SPRINT_PATHS = [
  "/incidents-mapping/dispatch-audio",
  "/reporting/neris-settings",
  "/analytics",
  "/analytics/reports",
  "/analytics/dashboards",
  "/analytics/builder",
  "/personnel/shift-board",
  "/personnel/time-off",
  "/personnel/ot-equalization",
  "/personnel/job-board",
  "/personnel/vacation-bid",
  "/personnel/health-wellness",
  "/e-checks/ppe-checks",
  "/e-checks/kit-seals",
  "/e-checks/due-list",
  "/file-center/department-lists",
  "/command-360",
  "/payroll",
  "/payroll/time-clock",
  "/payroll/time-cards",
  "/phone-preview",
];
const ALL_PATHS = SWITCHABLE_MENUS.flatMap((menu) => [menu.path, ...menu.submenus.map((submenu) => submenu.path)]);

function defaultGrants(role) {
  return Object.fromEntries(ACCESS_CATALOG.map((item) => [item.key, roleLevel(role) >= roleLevel(item.minimumRole)]));
}

function checksOf(list) {
  return Object.fromEntries(
    menuSwitchView(list).flatMap((menu) => [[menu.path, menu.enabled], ...menu.submenus.map((page) => [page.path, page.enabled])]),
  );
}

test("the switch list matches the menus in src/appData.ts", async () => {
  const { MAIN_MENUS } = await import("../../src/appData.ts");
  const notSwitchable = new Set(["dashboard", "adminFunctions", "training"]);
  const expected = MAIN_MENUS.filter((menu) => !notSwitchable.has(menu.id));
  assert.deepEqual(SWITCHABLE_MENUS.map((menu) => menu.path), expected.map((menu) => menu.path));
  for (const menu of expected) {
    const mine = SWITCHABLE_MENUS.find((entry) => entry.path === menu.path);
    assert.deepEqual(
      mine.submenus.map((submenu) => [submenu.path, submenu.accessKey, Boolean(submenu.defaultOff)]),
      menu.submenus.map((submenu) => [submenu.path, submenu.accessKey, Boolean(submenu.startsOff)]),
      `${menu.path} pages changed in appData.ts; update server/auth/menuSwitches.mjs`,
    );
    assert.deepEqual([mine.accessKey, Boolean(mine.defaultOff)], [menu.accessKey, Boolean(menu.startsOff)], menu.path);
    // A menu with no pages needs its own key, or nothing could hide it.
    if (menu.submenus.length === 0) assert.ok(menu.accessKey, `${menu.path} has no accessKey`);
  }
});

test("every department starts with the sprint pages off and everything else on", () => {
  assert.deepEqual(ALL_PATHS.filter((path) => isMenuOff([], path)).sort(), [...SPRINT_PATHS].sort());
  assert.deepEqual(normalizeDisabledMenus(undefined), []);
  assert.deepEqual(normalizeDisabledMenus(["/personnel", "/not-a-menu", 5, "+/assets"]), ["/personnel", "+/assets"]);
});

test("turning a menu off turns its pages and their API routes off", () => {
  const list = ["/personnel"];
  assert.equal(isMenuOff(list, "/personnel/schedule"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/schedule-assignments"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/trades/abc"), true);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/incidents"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/auth/session"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/api/permissions"), false);
  assert.equal(isRequestBlockedByMenuSwitch(list, "/personnel/schedule"), false);
});

test("the most specific API prefix wins", () => {
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/qm"], "/api/ems/qm/reviews"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/qm"], "/api/ems/reports"), false);
  assert.equal(isRequestBlockedByMenuSwitch(["/reporting/ems"], "/api/ems/reports"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/kits"], "/api/checklists/kits"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/kits"], "/api/checklists/templates"), false);
});

test("one page on and the rest off keeps just that page", () => {
  const checks = {};
  for (const submenu of SWITCHABLE_MENUS.find((menu) => menu.path === "/personnel").submenus) {
    checks[submenu.path] = submenu.path === "/personnel/notifications";
  }
  const list = disabledListFromChecks(checks);
  assert.deepEqual(list.sort(), ["/personnel/certifications", "/personnel/schedule", "/personnel/trades"]);
  assert.equal(isMenuOff(list, "/personnel/notifications"), false);
  assert.equal(isMenuOff(list, "/personnel/schedule"), true);
  const grants = applyMenuSwitchesToGrants(
    { "page.schedule.view": true, "page.myNotifications.view": true, "page.trades.view": true },
    list,
  );
  assert.equal(grants["page.schedule.view"], false);
  assert.equal(grants["page.trades.view"], false);
  assert.equal(grants["page.myNotifications.view"], true);
});

test("no page on stores the menu itself; everything on stores nothing", () => {
  const off = {};
  const on = {};
  for (const submenu of SWITCHABLE_MENUS.find((menu) => menu.path === "/assets").submenus) {
    off[submenu.path] = false;
    on[submenu.path] = true;
  }
  assert.deepEqual(disabledListFromChecks(off), ["/assets"]);
  assert.deepEqual(disabledListFromChecks(on), []);
});

test("with nothing switched, only the sprint pages' keys turn to no", () => {
  const before = defaultGrants("admin");
  const after = applyMenuSwitchesToGrants(before, []);
  const sprintKeys = SWITCHABLE_MENUS.flatMap((menu) => [menu, ...menu.submenus])
    .filter((entry) => SPRINT_PATHS.includes(entry.path) && entry.accessKey)
    .map((entry) => entry.accessKey);
  assert.deepEqual(Object.keys(before).filter((key) => before[key] !== after[key]).sort(), sprintKeys.sort());
});

test("no two pages share a View key, so switching one off never hides another", async () => {
  const { MAIN_MENUS } = await import("../../src/appData.ts");
  const keys = MAIN_MENUS.flatMap((menu) => [menu.accessKey, ...menu.submenus.map((submenu) => submenu.accessKey)]).filter(Boolean);
  assert.deepEqual(keys.filter((key, index) => keys.indexOf(key) !== index), []);
});

test("existing pages still open and sprint pages stay hidden until HQ turns them on", async () => {
  const { MAIN_MENUS, canOpenPath, getVisibleMenus } = await import("../../src/appData.ts");
  const allOn = disabledListFromChecks(Object.fromEntries(ALL_PATHS.map((path) => [path, true])));
  for (const role of ["user", "subadmin", "admin", "superadmin"]) {
    const isAdmin = role === "admin" || role === "superadmin";
    const off = applyMenuSwitchesToGrants(defaultGrants(role), []);
    const on = applyMenuSwitchesToGrants(defaultGrants(role), allOn);
    const shown = getVisibleMenus(role, off).flatMap((menu) => [menu.path, ...menu.submenus.map((submenu) => submenu.path)]);
    assert.deepEqual(shown.filter((path) => SPRINT_PATHS.includes(path)), [], `${role} sees a sprint page`);
    const loading = getVisibleMenus(role, null).flatMap((menu) => [menu.path, ...menu.submenus.map((submenu) => submenu.path)]);
    assert.deepEqual(loading.filter((path) => SPRINT_PATHS.includes(path)), [], `${role} sees a sprint page while access loads`);
    for (const menu of MAIN_MENUS) {
      for (const page of menu.submenus.length ? menu.submenus : [menu]) {
        const allowed = page.superadminOnly || page.accessKey === "ems.qm.clinical"
          ? defaultGrants(role)[page.accessKey]
          : isAdmin || !(menu.adminOnly || page.adminOnly);
        const sprint = SPRINT_PATHS.includes(page.path);
        // A superadmin may open a sprint page by its address before it is turned on.
        assert.equal(canOpenPath(page.path, role, off), sprint ? role === "superadmin" : allowed, `${role} ${page.path} off`);
        assert.equal(canOpenPath(page.path, role, on), allowed, `${role} ${page.path} on`);
      }
    }
  }
});

test("a page that starts off can be turned on alone and saved again without changing", () => {
  const list = disabledListFromChecks({ ...checksOf([]), "/personnel/time-off": true, "/analytics/reports": true });
  assert.deepEqual([...list].sort(), ["+/analytics", "+/personnel/time-off", "/analytics/builder", "/analytics/dashboards"]);
  assert.equal(isMenuOff(list, "/personnel/time-off"), false);
  assert.equal(isMenuOff(list, "/personnel/job-board"), true);
  assert.equal(isMenuOff(list, "/personnel/schedule"), false);
  assert.deepEqual(disabledListFromChecks(checksOf(list)), list);
  assert.deepEqual(disabledListFromChecks(checksOf([])), []);
  assert.deepEqual(disabledListFromChecks(checksOf(["/personnel"])), ["/personnel"]);
  assert.deepEqual(disabledListFromChecks({}), [], "a save that does not mention the new pages leaves them off");
  const phone = disabledListFromChecks({ ...checksOf([]), "/phone-preview": true });
  assert.deepEqual(phone, ["+/phone-preview"]);
  assert.equal(applyMenuSwitchesToGrants({ "phonePreview.view": true }, phone)["phonePreview.view"], true);
});

test("sprint API routes are refused until their page is on; a shared route needs only one page on", () => {
  assert.equal(isRequestBlockedByMenuSwitch([], "/api/analytics/health"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["+/analytics"], "/api/analytics/health"), false);
  assert.equal(isRequestBlockedByMenuSwitch([], "/api/time-off/health"), true);
  assert.equal(isRequestBlockedByMenuSwitch([], "/api/ppe/health"), false);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/ppe"], "/api/ppe/health"), true);
  assert.equal(isRequestBlockedByMenuSwitch(["/assets/ppe", "+/e-checks/ppe-checks"], "/api/ppe/health"), false);
});

test("the HQ view shows every menu and page with its state", () => {
  const view = menuSwitchView(["/maintenance"]);
  const maintenance = view.find((menu) => menu.path === "/maintenance");
  assert.equal(maintenance.enabled, false);
  assert.ok(maintenance.submenus.every((submenu) => submenu.enabled === false));
  assert.equal(view.find((menu) => menu.path === "/personnel").enabled, true);
  assert.equal(view.find((menu) => menu.path === "/dashboard"), undefined);
  assert.equal(view.find((menu) => menu.path === "/admin-functions"), undefined);
});
