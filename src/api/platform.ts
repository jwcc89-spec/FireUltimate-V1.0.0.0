import { apiJson } from "./maintenance";

export interface PlatformTenant {
  id: string;
  slug: string;
  name: string;
  status: string;
  hostname: string;
  otherHostnames: string[];
  userCount: number;
  createdAt: string;
}

export const getPlatformContext = () => apiJson<{ isHq: boolean }>("/api/platform/context");
export const getPlatformTenants = () => apiJson<{ tenants: PlatformTenant[] }>("/api/platform/tenants");
