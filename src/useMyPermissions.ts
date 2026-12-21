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
          return (await response.json()) as { grants?: PermissionGrants; clinicalQmOnly?: boolean };
        })
        .then((next) => {
          if (active) setPayload({ grants: next?.grants ?? {}, clinicalQmOnly: next?.clinicalQmOnly === true });
        })
        .catch(() => {
          if (active) setPayload({ grants: {}, clinicalQmOnly: false });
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
