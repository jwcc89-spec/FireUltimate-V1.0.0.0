/**
 * Platform (Fire Ultimate HQ) screens open only for a superadmin signed in on the HQ department.
 * The HQ department slug is set in Render env PLATFORM_HQ_TENANT_SLUG. When it is not set, nobody qualifies.
 */
import { canonicalRole } from "./permissions.mjs";

export function platformHqSlug(env = process.env) {
  return String(env.PLATFORM_HQ_TENANT_SLUG ?? "").trim().toLowerCase();
}

export function isPlatformHqRequest(request, hqSlug = platformHqSlug()) {
  if (!hqSlug) return false;
  if (canonicalRole(request?.auth?.role) !== "superadmin") return false;
  return String(request?.tenant?.slug ?? "").trim().toLowerCase() === hqSlug;
}

export function platformTenantRow(tenant) {
  const domains = Array.isArray(tenant.domains) ? tenant.domains : [];
  const primary = domains.find((domain) => domain.isPrimary) ?? domains[0];
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    status: tenant.status,
    hostname: primary?.hostname ?? "",
    otherHostnames: domains.filter((domain) => domain !== primary).map((domain) => domain.hostname),
    userCount: Number(tenant._count?.users ?? 0),
    menusOff: Array.isArray(tenant.disabledMenusJson) ? tenant.disabledMenusJson.filter((entry) => !String(entry).startsWith("+")).length : 0,
    createdAt: tenant.createdAt instanceof Date ? tenant.createdAt.toISOString() : String(tenant.createdAt ?? ""),
  };
}
