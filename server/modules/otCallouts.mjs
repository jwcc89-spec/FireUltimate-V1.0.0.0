/**
 * Overtime hiring runs routes (sprint Lane A). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/ot-callouts are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/ot-callouts/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "otCallouts", tenant: request.tenant.slug });
  });
}
