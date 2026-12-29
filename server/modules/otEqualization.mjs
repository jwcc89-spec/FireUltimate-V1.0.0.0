/**
 * OT Equalization list routes (sprint Lane A). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/ot-equalization are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/ot-equalization/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "otEqualization", tenant: request.tenant.slug });
  });
}
