/**
 * Supplies routes (sprint Lane C). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/supplies are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/supplies/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "supplies", tenant: request.tenant.slug });
  });
}
