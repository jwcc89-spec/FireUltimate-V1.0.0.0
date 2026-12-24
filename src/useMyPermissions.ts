import { useEffect, useState } from "react";

export const PERMISSIONS_CHANGED = "fire-ultimate:permissions-changed";

export type PermissionGrants = Record<string, boolean>;

export function notifyPermissionsChanged() {
  window.dispatchEvent(new Event(PERMISSIONS_CHANGED));
}

interface PermissionsPayload {
  grants: PermissionGrants;
  /** True for an account locked to Clinical Quality Management reviews (Stage 13.9). */
  clinicalQmOnly: boolean;
  /** Keys only a superadmin can use in this department; the server sends them to superadmins only. */
  superadminOnlyKeys: string[];
}

/** null until /api/permissions answers. */
function useMyPermissionsPayload(): PermissionsPayload | null {
  const [payload, setPayload] = useState<PermissionsPayload | null>(null);
  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/permissions")
        .then(async (response) => {
          if (!response.ok) return null;
          return (await response.json()) as {
            grants?: PermissionGrants;
            clinicalQmOnly?: boolean;
            superadminOnlyKeys?: string[];
          };
        })
        .then((next) => {
          if (active) {
            setPayload({
              grants: next?.grants ?? {},
              clinicalQmOnly: next?.clinicalQmOnly === true,
              superadminOnlyKeys: Array.isArray(next?.superadminOnlyKeys) ? next.superadminOnlyKeys : [],
            });
          }
        })
        .catch(() => {
          if (active) setPayload({ grants: {}, clinicalQmOnly: false, superadminOnlyKeys: [] });
        });
    };
    load();
    window.addEventListener(PERMISSIONS_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(PERMISSIONS_CHANGED, load);
    };
  }, []);
  return payload;
}

export function useMyPermissions(): PermissionGrants | null {
  return useMyPermissionsPayload()?.grants ?? null;
}

/** True when the signed-in account may only use Clinical Quality Management; false until /api/permissions answers. */
export function useClinicalQmOnly(): boolean {
  return useMyPermissionsPayload()?.clinicalQmOnly === true;
}

/** Permission keys only a superadmin can use in this department; empty for everyone else. */
export function useSuperadminOnlyKeys(): string[] {
  return useMyPermissionsPayload()?.superadminOnlyKeys ?? EMPTY_KEYS;
}

const EMPTY_KEYS: string[] = [];
