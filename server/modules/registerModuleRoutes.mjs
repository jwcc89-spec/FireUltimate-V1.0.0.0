/**
 * Routes for the operations modules (maintenance, maps, displays, inventory, policies, prevention, timesheets).
 * The sign-in, tenant and permission middleware in neris-proxy.mjs runs before these.
 * Every query must filter on request.tenant.id, and each route needs a line in permissionForRequest.
 */
import { register as registerChecklists } from "./checklists.mjs";
import { register as registerControlled } from "./controlled.mjs";
import { register as registerCustomFields } from "./customFields.mjs";
import { register as registerDashboard } from "./dashboard.mjs";
import { register as registerDisplays } from "./displays.mjs";
import { register as registerEms } from "./ems.mjs";
import { register as registerEmsQm } from "./emsQm.mjs";
import { register as registerGroups } from "./groups.mjs";
import { register as registerInspections } from "./inspections.mjs";
import { register as registerKitSeals } from "./kitSeals.mjs";
import { register as registerMaintenance } from "./maintenance.mjs";
import { register as registerMaps } from "./maps.mjs";
import { register as registerMessages } from "./messages.mjs";
import { register as registerParts } from "./parts.mjs";
import { register as registerNotifications } from "./notifications.mjs";
import { register as registerPersonnel } from "./personnel.mjs";
import { register as registerPolicies } from "./policies.mjs";
import { register as registerPrevention } from "./prevention.mjs";
import { register as registerPreventionImport } from "./preventionImport.mjs";
import { register as registerPrePlans } from "./preventionPrePlans.mjs";
import { register as registerFireInspections } from "./preventionInspections.mjs";
import { register as registerTablePrefs } from "./tablePrefs.mjs";
// Sprint modules (A0)
import { register as registerTimeOff } from "./timeOff.mjs";
import { register as registerOtCallouts } from "./otCallouts.mjs";
import { register as registerOtEqualization } from "./otEqualization.mjs";
import { register as registerJobBoard } from "./jobBoard.mjs";
import { register as registerVacationBid } from "./vacationBid.mjs";
import { register as registerPersonHub } from "./personHub.mjs";
import { register as registerSupplies } from "./supplies.mjs";
import { register as registerPpe } from "./ppe.mjs";
import { register as registerJournal } from "./journal.mjs";
import { register as registerAnalytics } from "./analytics.mjs";

export function registerModuleRoutes(app, prisma) {
  app.get("/api/modules/health", (request, response) => {
    const tenantSlug = request.tenant?.slug;
    if (!tenantSlug) {
      response.status(400).json({ ok: false, message: "Department not found for this address." });
      return;
    }
    response.json({ ok: true, tenant: tenantSlug });
  });

  registerMaintenance(app, prisma);
  registerParts(app, prisma);

  // --- Lane A additions ---
  registerTimeOff(app, prisma);
  registerOtCallouts(app, prisma);
  registerOtEqualization(app, prisma);
  registerJobBoard(app, prisma);
  registerVacationBid(app, prisma);
  registerPersonHub(app, prisma);

  registerInspections(app, prisma);
  registerMaps(app, prisma);
  registerDisplays(app, prisma);
  registerChecklists(app, prisma);
  registerControlled(app, prisma);
  registerKitSeals(app, prisma);
  registerDashboard(app, prisma);
  registerPolicies(app, prisma);

  // --- Lane B additions ---

  registerPreventionImport(app, prisma);
  registerPrevention(app, prisma);
  registerPrePlans(app, prisma);
  registerFireInspections(app, prisma);
  registerEms(app, prisma);
  registerEmsQm(app, prisma);
  registerCustomFields(app, prisma);
  registerPersonnel(app, prisma);
  registerGroups(app, prisma);
  registerNotifications(app, prisma);
  registerMessages(app, prisma);
  registerTablePrefs(app, prisma);

  // --- Lane C additions ---
  registerSupplies(app, prisma);
  registerPpe(app, prisma);
  registerJournal(app, prisma);
  registerAnalytics(app, prisma);
}
