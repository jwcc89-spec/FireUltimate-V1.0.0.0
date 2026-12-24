/** Sealed kits API client (Logistics 2.5): seal overview, expirations, the Open and Reseal check, and history. */
import { apiJson } from "./maintenance";
import type { ControlledEvent, SealTag, SignInput, Signer } from "./controlled";
import type { KitContent } from "./checklists";

export type ExpirationStatus = "expired" | "soon" | "ok" | "unknown";

export interface KitExpiration {
  kitId: string;
  kitName: string;
  locationRef: string;
  itemId: string;
  label: string;
  expiresOn: string;
  status: ExpirationStatus;
  controlled: boolean;
}

export interface SealedKitSummary {
  id: string;
  name: string;
  kitType: string;
  locationRef: string;
  seal: "tag" | "none";
  signers: 1 | 2;
  drugBox: boolean;
  lastSealedAt: string | null;
  lastSealEvent: string;
  nextExpiration: { label: string; expiresOn: string; status: ExpirationStatus } | null;
  expiringCount: number;
}

export interface KitSealOverview {
  warningDays: number;
  numberMode: "required" | "off";
  kits: SealedKitSummary[];
  expirations: KitExpiration[];
}

export interface ResealLot {
  id: string;
  drugId: string;
  lotNumber: string;
  expiresOn: string;
}

export interface ResealForm {
  kit: { id: string; name: string; locationRef: string; seal: "tag" | "none"; signers: 1 | 2; drugBox: boolean };
  numberMode: "required" | "off";
  warningDays: number;
  reasons: string[];
  lastSealedAt: string | null;
  lastSealEvent: string;
  contents: KitContent[];
  controlled: { drugs: { id: string; label: string; unit: string }[]; lotsInBox: ResealLot[]; restockLots: ResealLot[] } | null;
}

export interface ResealMove {
  lotId: string;
  quantity: number | string;
}

export interface ResealInput {
  openReason: string;
  sealMissing: boolean;
  foundTag: SealTag;
  contents: Record<string, { used: string; counted: string; expiresOn: string }>;
  controlled?: { given: ResealMove[]; wasted: ResealMove[]; added: ResealMove[]; wasteReason: string; counts: Record<string, string> };
  newTag: SealTag;
  notes: string;
  incidentNumber: string;
  explanations?: { signer: string; witness: string };
  signers: SignInput;
}

export interface ResealSaved {
  id: string;
  eventNumber: string;
  flagged: boolean;
  problems: string[];
  restock: string[];
}

const kitPath = (kitId: string) => `/api/kit-seals/${encodeURIComponent(kitId)}`;

export const EXPIRATION_TEXT: Record<ExpirationStatus, { label: string; tone: string }> = {
  expired: { label: "Expired", tone: "tone tone-critical" },
  soon: { label: "Expiring soon", tone: "tone tone-warning" },
  ok: { label: "OK", tone: "tone tone-positive" },
  unknown: { label: "No date yet", tone: "tone tone-neutral" },
};

export const getKitSeals = () => apiJson<KitSealOverview>("/api/kit-seals");
export const getResealForm = (kitId: string) => apiJson<ResealForm>(`${kitPath(kitId)}/form`);
export const getKitSigners = (kitId: string) => apiJson<Signer[]>(`${kitPath(kitId)}/signers`);
export const getKitHistory = (kitId: string) => apiJson<ControlledEvent[]>(`${kitPath(kitId)}/history`);

/** Like apiJson, but a reseal that finds a problem comes back as { explain } so the signers can explain. */
export async function submitResealOrExplain(kitId: string, input: ResealInput): Promise<{ saved: ResealSaved } | { explain: string[] }> {
  const response = await fetch(`${kitPath(kitId)}/reseal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = (await response.json().catch(() => null)) as { data?: ResealSaved; message?: string; code?: string; problems?: string[] } | null;
  if (response.ok && json?.data) return { saved: json.data };
  if (json?.code === "EXPLAIN") return { explain: json.problems ?? [] };
  throw new Error(json?.message ?? `Request failed (${response.status}).`);
}
