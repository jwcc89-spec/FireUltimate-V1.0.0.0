import { apiJson, send } from "./maintenance";

export interface AccessCatalogRow {
  key: string;
  label: string;
  section: string;
  kind: string;
  inherits: string;
  minimumRole: string;
  defaultMinimumRole: string;
}

export interface AccessCatalogPayload {
  canEditAccess: boolean;
  rows: AccessCatalogRow[];
}

export interface MyAccess {
  role: string;
  grants: Record<string, boolean>;
  canEditAccess: boolean;
}

export interface PersonGrant {
  id: string;
  permission: string;
  effect: "allow" | "deny";
  userId: string;
  groupId: string;
}

export interface AccountAuditEntry {
  id: string;
  actorUsername: string;
  action: string;
  targetUsername: string;
  detail: string;
  createdAt: string;
}

export class AccessForbiddenError extends Error {}

async function readJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  const json = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (response.status === 403) throw new AccessForbiddenError(json?.message ?? "You do not have access.");
  if (!response.ok || !json) throw new Error(json?.message ?? `Request failed (${response.status}).`);
  return json;
}

export async function getAccessCatalog(): Promise<AccessCatalogPayload> {
  const json = await readJson<{ canEditAccess?: boolean; data?: AccessCatalogRow[] }>("/api/access/catalog");
  return { canEditAccess: json.canEditAccess === true, rows: json.data ?? [] };
}

export async function getMyAccess(): Promise<MyAccess> {
  const json = await readJson<{ role?: string; grants?: Record<string, boolean>; canEditAccess?: boolean }>(
    "/api/permissions",
  );
  return { role: json.role || "user", grants: json.grants ?? {}, canEditAccess: json.canEditAccess === true };
}

export async function saveRoleMinimum(permission: string, minimumRole: string): Promise<Record<string, string>> {
  const json = await readJson<{ policy?: Array<{ permission: string; minimumRole: string }> }>(
    "/api/permissions/policy",
    send("PUT", { permission, minimumRole }),
  );
  return Object.fromEntries((json.policy ?? []).map((row) => [row.permission, row.minimumRole]));
}

export async function getAccountAudit(): Promise<AccountAuditEntry[]> {
  const json = await readJson<{ entries?: AccountAuditEntry[] }>("/api/account-audit");
  return json.entries ?? [];
}

export const getAccessGrants = () => apiJson<PersonGrant[]>("/api/access/grants");

export const savePersonGrant = (permission: string, userId: string, effect: "" | "allow" | "deny") =>
  apiJson<void>("/api/access/grants", send("PUT", { permission, subjectType: "user", userId, effect }));

export interface WhoHasAccessRow {
  userId: string;
  username: string;
  fullName: string;
  role: string;
  hasAccess: boolean;
  reason: string;
}

export const getWhoHasAccess = (permission: string) =>
  apiJson<WhoHasAccessRow[]>(`/api/access/who?permission=${encodeURIComponent(permission)}`);
