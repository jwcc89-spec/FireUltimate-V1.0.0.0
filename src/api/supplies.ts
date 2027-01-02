/** Supplies API client (sprint C1). Quantity on hand is the sum of signed transactions. */
import { apiJson, send } from "./maintenance";

export type SupplyLocationKind = "station" | "apparatus" | "kit";

export interface SupplyItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  parLevel: number;
  minimum: number;
  vendor: string;
  active: boolean;
  onHand: number;
}

export interface SupplyLot {
  id: string;
  itemId: string;
  itemName: string;
  lotNumber: string;
  expiration: string;
  locationKind: SupplyLocationKind;
  locationId: string;
  onHand: number;
  status?: "expired" | "soon";
}

export interface SupplyLookups {
  stations: string[];
  apparatus: { id: string; label: string }[];
  kits: { id: string; label: string; locationRef: string }[];
}

export interface SuppliesOverview {
  items: SupplyItem[];
  lots: SupplyLot[];
  settings: { expirationWarningDays: number };
  lookups: SupplyLookups;
}

export const getSupplies = () => apiJson<SuppliesOverview>("/api/supplies");
export const getSupplyReorder = () => apiJson<SupplyItem[]>("/api/supplies/reorder");
export const getSupplyExpiring = () => apiJson<SupplyLot[]>("/api/supplies/expiring");
export const createSupplyItem = (input: Partial<SupplyItem>) => apiJson<SupplyItem>("/api/supplies", send("POST", input));
export const updateSupplyItem = (id: string, input: Partial<SupplyItem>) =>
  apiJson<SupplyItem>(`/api/supplies/${encodeURIComponent(id)}`, send("PATCH", input));
export const saveSupplySettings = (expirationWarningDays: number) =>
  apiJson<{ expirationWarningDays: number }>("/api/supplies/settings", send("PUT", { expirationWarningDays }));
export const receiveSupply = (input: {
  itemId: string;
  lotNumber: string;
  expiration: string;
  locationKind: SupplyLocationKind;
  locationId: string;
  quantity: number;
  reason?: string;
}) => apiJson<SuppliesOverview>("/api/supplies/receive", send("POST", input));
export const moveSupply = (input: { lotId: string; kind: "use" | "waste" | "adjust"; quantity?: number; counted?: number; reason?: string }) =>
  apiJson<SuppliesOverview>("/api/supplies/move", send("POST", input));
export const transferSupply = (input: { lotId: string; quantity: number; locationKind: SupplyLocationKind; locationId: string; reason?: string }) =>
  apiJson<SuppliesOverview>("/api/supplies/transfer", send("POST", input));
