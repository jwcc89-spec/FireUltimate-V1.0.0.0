/** PPE API client (sprint C2). Retirement is manufacture date plus the type's years. */
import { apiJson, send } from "./maintenance";

export interface PpeType {
  id: string;
  name: string;
  routineInspectionMonths: number;
  advancedInspectionMonths: number;
  advancedCleaningMonths: number;
  retirementYears: number;
  active: boolean;
}

export interface PpeEvent {
  id: string;
  kind: string;
  incidentNumber: string;
  note: string;
  userId: string;
  occurredAt: string;
}

export interface PpeItem {
  id: string;
  userId: string;
  userName: string;
  station: string;
  ppeTypeId: string;
  typeName: string;
  manufacturer: string;
  model: string;
  serial: string;
  size: string;
  manufactureDate: string;
  inServiceDate: string;
  status: string;
  routineDue: string;
  advancedDue: string;
  cleaningDue: string;
  retirementDate: string;
  routineOverdue: boolean;
  advancedOverdue: boolean;
  cleaningOverdue: boolean;
  retirementDue: boolean;
  events: PpeEvent[];
}

export interface PpeMember {
  userId: string;
  username: string;
  name: string;
  station: string;
}

export interface PpeOverview {
  types: PpeType[];
  items: PpeItem[];
  members: PpeMember[];
}

export const getPpe = () => apiJson<PpeOverview>("/api/ppe");
export const getPpeDue = () => apiJson<PpeItem[]>("/api/ppe/due");
export const getMemberPpe = (userId: string) => apiJson<PpeItem[]>(`/api/ppe/member/${encodeURIComponent(userId)}`);
export const createPpeType = (input: Partial<PpeType>) => apiJson<PpeType>("/api/ppe/types", send("POST", input));
export const updatePpeType = (id: string, input: Partial<PpeType>) =>
  apiJson<PpeType>(`/api/ppe/types/${encodeURIComponent(id)}`, send("PATCH", input));
export const createPpeItem = (input: Record<string, unknown>) => apiJson<PpeItem>("/api/ppe/items", send("POST", input));
export const updatePpeItem = (id: string, input: Record<string, unknown>) =>
  apiJson<PpeItem>(`/api/ppe/items/${encodeURIComponent(id)}`, send("PATCH", input));
export const deletePpeItem = (id: string) => apiJson<void>(`/api/ppe/items/${encodeURIComponent(id)}`, send("DELETE"));
export const recordPpeEvent = (input: { itemId: string; kind: string; note?: string; failed?: boolean; incidentNumber?: string }) =>
  apiJson<PpeItem>("/api/ppe/events", send("POST", input));
