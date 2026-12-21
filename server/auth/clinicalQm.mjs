/**
 * Clinical-only Quality Management reviewers (Stage 13.9, path A).
 *
 * A person is a Clinical-only reviewer when they hold ems.qm.clinical but not ems.qm (for example a User in a "Clinical Review"
 * group with that one allow). They can only work the review type named Clinical. When their role is User they are also locked
 * to the QM screens: every other grant is turned off and every other route is refused, so a page or permission added later
 * stays closed to them without anyone having to remember a deny.
 */
import { canonicalRole } from "./permissions.mjs";

export const CLINICAL_QM_KEY = "ems.qm.clinical";
const FULL_QM_KEY = "ems.qm";

export function isClinicalTypeName(name) {
  return String(name ?? "").trim().toLowerCase() === "clinical";
}

/**
 * Takes the grants worked out from role, group and person rules and returns the final grants plus the reviewer scope.
 * Everyone who holds ems.qm also counts as holding ems.qm.clinical, so screens and routes check one key.
 */
export function applyClinicalQmScope(role, grants) {
  const hasFull = grants[FULL_QM_KEY] === true;
  const hasClinical = grants[CLINICAL_QM_KEY] === true;
  if (hasFull) {
    return { grants: { ...grants, [CLINICAL_QM_KEY]: true }, clinicalQmOnly: false, clinicalQmLockdown: false };
  }
  if (!hasClinical) {
    return { grants, clinicalQmOnly: false, clinicalQmLockdown: false };
  }
  if (canonicalRole(role) === "user") {
    const closed = Object.fromEntries(Object.keys(grants).map((key) => [key, false]));
    return { grants: { ...closed, [CLINICAL_QM_KEY]: true }, clinicalQmOnly: true, clinicalQmLockdown: true };
  }
  return { grants, clinicalQmOnly: true, clinicalQmLockdown: false };
}

/** The only routes a locked-down Clinical reviewer may reach: sign-in session, their own grants, and the QM review routes. */
export function clinicalQmLockdownAllows(method, path) {
  const verb = String(method || "").toUpperCase() === "HEAD" ? "GET" : String(method || "").toUpperCase();
  let route = String(path || "").split("?")[0];
  if (route.length > 1 && route.endsWith("/")) route = route.slice(0, -1);
  if (/^\/api\/auth(\/|$)/.test(route)) return true;
  if (verb === "GET" && route === "/api/permissions") return true;
  if (route === "/api/ems/qm/reviews" || /^\/api\/ems\/qm\/reviews\/[^/]+(\/(feedback|notes|messages))?$/.test(route)) return true;
  return false;
}
