/**
 * Job Board routes (sprint Lane A). Every query must filter on the department from tenantIdOf(request, response).
 * The view and manage keys for /api/job-board are set in permissionForRequest.
 */
import { tenantIdOf } from "./moduleHelpers.mjs";

export function register(app) {
  app.get("/api/job-board/health", (request, response) => {
    const tenantId = tenantIdOf(request, response);
    if (!tenantId) return;
    response.json({ ok: true, module: "jobBoard", tenant: request.tenant.slug });
  });
}
