import { apiJson } from "./maintenance";

export interface PlatformTenant {
  id: string;
  slug: string;
  name: string;
  status: string;
  hostname: string;
  otherHostnames: string[];
  userCount: number;
  menusOff: number;
  createdAt: string;
}

export interface MenuSwitchPage {
  path: string;
  label: string;
  enabled: boolean;
}

export interface MenuSwitchMenu {
  path: string;
  title: string;
  enabled: boolean;
  submenus: MenuSwitchPage[];
}

export const getPlatformContext = () => apiJson<{ isHq: boolean }>("/api/platform/context");
export const getTenantMenus = (tenantId: string) =>
  apiJson<{ tenant: { id: string; slug: string; name: string }; menus: MenuSwitchMenu[] }>(
    `/api/platform/tenants/${encodeURIComponent(tenantId)}/menus`,
  );
export const saveTenantMenus = (tenantId: string, checks: Record<string, boolean>) =>
  apiJson<{ menus: MenuSwitchMenu[] }>(`/api/platform/tenants/${encodeURIComponent(tenantId)}/menus`, {
    method: "PUT",
    body: JSON.stringify({ checks }),
  });
export const getPlatformTenants = () => apiJson<{ tenants: PlatformTenant[] }>("/api/platform/tenants");
