/**
 * Time off and availability routes (sprint Lane A). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/time-off are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/time-off/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "timeOff", tenant: request.tenant.slug });
  });
}
