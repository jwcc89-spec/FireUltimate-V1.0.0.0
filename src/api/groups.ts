import { apiJson, send } from "./maintenance";

export interface GroupMember {
  userId: string;
  username: string;
  fullName: string;
  isLeader: boolean;
}

export interface GroupGrant {
  id: string;
  permission: string;
  effect: "allow" | "deny";
}

export interface GroupRecord {
  id: string;
  name: string;
  description: string;
  members: GroupMember[];
  grants: GroupGrant[];
  mine: { isMember: boolean; isLeader: boolean };
}

export interface GroupPerson {
  userId: string;
  username: string;
  fullName: string;
  role: string;
}

export interface GroupsPayload {
  mode: "all" | "mine";
  groups: GroupRecord[];
  people: GroupPerson[];
}

export interface GroupPermissionsCatalogRow {
  key: string;
  label: string;
  section: string;
  kind: string;
  effect: "" | "allow" | "deny";
  canGrant: boolean;
}

export interface GroupPermissionsPayload {
  group: { id: string; name: string; description: string };
  catalog: GroupPermissionsCatalogRow[];
}

export const getGroups = () => apiJson<GroupsPayload>("/api/groups");
export const getMyGroups = () => apiJson<GroupsPayload>("/api/groups/mine");
export const createGroup = (input: { name: string; description: string }) =>
  apiJson<{ id: string; name: string; description: string }>("/api/groups", send("POST", input));
export const updateGroup = (groupId: string, input: Partial<{ name: string; description: string }>) =>
  apiJson<{ id: string; name: string; description: string }>(`/api/groups/${encodeURIComponent(groupId)}`, send("PATCH", input));
export const deleteGroup = (groupId: string) =>
  apiJson<void>(`/api/groups/${encodeURIComponent(groupId)}`, send("DELETE"));
export const saveGroupMember = (groupId: string, input: { userId: string; isLeader: boolean }) =>
  apiJson<void>(`/api/groups/${encodeURIComponent(groupId)}/members`, send("POST", input));
export const removeGroupMember = (groupId: string, userId: string) =>
  apiJson<void>(`/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`, send("DELETE"));
export const getGroupPermissions = (groupId: string) =>
  apiJson<GroupPermissionsPayload>(`/api/groups/${encodeURIComponent(groupId)}/permissions`);
export const saveGroupPermission = (groupId: string, permission: string, effect: "" | "allow" | "deny") =>
  apiJson<void>(`/api/groups/${encodeURIComponent(groupId)}/permissions`, send("PUT", { permission, effect }));
