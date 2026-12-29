/**
 * Journal and due list routes (sprint Lane C). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/journal are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/journal/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "journal", tenant: request.tenant.slug });
  });
}
