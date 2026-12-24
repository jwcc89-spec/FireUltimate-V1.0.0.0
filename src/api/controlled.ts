/** Controlled substances API client: drug boxes, counts, events, drugs, lots, settings and reports. */
import { apiJson, send } from "./maintenance";

export type TagColor = "red" | "green" | "blue" | "purple" | "yellow" | "orange";
export const TAG_COLORS: TagColor[] = ["red", "green", "blue", "purple", "yellow", "orange"];
export type CountFrequency = "12h" | "24h" | "weekly" | "monthly";
export const COUNT_FREQUENCIES: { value: CountFrequency; label: string }[] = [
  { value: "12h", label: "Every 12 hours" },
  { value: "24h", label: "Every 24 hours" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];
export type MoveType = "receive" | "restock" | "transfer" | "administer" | "waste" | "dispose";
export type EventType = MoveType | "count" | "correction" | "reseal";
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  count: "Count",
  receive: "Receive (new lot)",
  restock: "Restock",
  transfer: "Transfer",
  administer: "Administer",
  waste: "Waste",
  dispose: "Dispose",
  correction: "Correction",
  reseal: "Open and Reseal",
};
export const MOVE_TYPES: MoveType[] = ["receive", "restock", "transfer", "administer", "waste", "dispose"];
export const DEA_SCHEDULES = ["II", "III", "IV", "V"];
/** NEMSIS eCrew.02 levels, the same codes saved on each personnel record. */
export const EMS_LEVELS: { value: string; label: string }[] = [
  { value: "9925003", label: "Emergency Medical Responder (EMR)" },
  { value: "9925005", label: "Emergency Medical Technician (EMT)" },
  { value: "9925001", label: "Advanced EMT (AEMT)" },
  { value: "9925002", label: "EMT - Intermediate" },
  { value: "9925007", label: "Paramedic" },
  { value: "9925033", label: "Critical Care Paramedic" },
  { value: "9925035", label: "Community Paramedicine" },
  { value: "9925043", label: "Registered Nurse" },
  { value: "9925041", label: "Licensed Practical Nurse (LPN)" },
  { value: "9925037", label: "Nurse Practitioner" },
  { value: "9925039", label: "Physician Assistant" },
  { value: "9925027", label: "Physician" },
  { value: "9925029", label: "Respiratory Therapist" },
  { value: "9925031", label: "Student" },
  { value: "9925023", label: "Other Healthcare Professional" },
  { value: "9925025", label: "Other Non-Healthcare Professional" },
];

export interface ControlledSettings {
  countFrequency: CountFrequency;
  tagNumberMode: "required" | "off";
  signerLevels: string[];
  expirationWarningDays: number;
}

export interface ControlledDrug {
  id: string;
  name: string;
  concentration: string;
  unit: string;
  deaSchedule: string;
  active: boolean;
  sortOrder: number;
}

export interface ControlledLot {
  id: string;
  drugId: string;
  lotNumber: string;
  expiresOn: string;
  active: boolean;
}

export interface SealTag {
  color: TagColor | "";
  number: string;
}

export interface BoxSummary {
  id: string;
  name: string;
  kitType: string;
  locationRef: string;
  /** Set to Tag seal on the Kits page: opened through Open and Reseal. */
  sealed: boolean;
  onHand: Record<string, number>;
  lastCount: { eventNumber: string; occurredAt: string; flagged: boolean } | null;
  tag: SealTag | null;
  status: "ok" | "overdue" | "never";
  expiringLots: number;
}

export interface Overview {
  settings: ControlledSettings;
  drugs: ControlledDrug[];
  boxes: BoxSummary[];
}

export interface BoxDetail {
  box: { id: string; name: string; kitType: string; locationRef: string };
  tag: (SealTag & { at: string; eventNumber: string }) | null;
  lastCount: { eventNumber: string; occurredAt: string } | null;
  drugs: (ControlledDrug & { onHand: number; lots: (ControlledLot & { onHand: number })[] })[];
}

export interface Signer {
  userId: string;
  name: string;
  emsLevel: string;
}

export interface SignInput {
  pin: string;
  witnessUserId: string;
  witnessPin: string;
}

export interface ControlledEvent {
  id: string;
  eventNumber: string;
  eventType: EventType;
  kitId: string;
  kitName: string;
  toKitId: string;
  toKitName: string;
  occurredAt: string;
  tagNumber: string;
  tagColor: string;
  toTagNumber: string;
  toTagColor: string;
  flagged: boolean;
  reversesEventId: string | null;
  reversesEventNumber: string;
  reversedByEventNumber: string;
  notes: string;
  reason: string;
  incidentNumber: string;
  problems: string[];
  explanations: { userId: string; signerName: string; text: string }[];
  /** Open and Reseal only: why it was opened, the seal found on it, and each kit item's count. */
  openReason: string;
  foundTag: { color: string; number: string; missing: boolean } | null;
  contents: { id: string; label: string; par: number; used: number; counted: number; expiresOn: string; flags: string[] }[];
  lines: {
    kitId: string;
    kitName: string;
    drugId: string;
    drugName: string;
    lotId: string | null;
    lotNumber: string;
    quantity: number;
    expected: number | null;
    counted: number | null;
  }[];
  signatures: { userId: string; signerName: string; emsLevel: string; method: string; signedAt: string }[];
  createdBy: string;
}

export interface OnHandRow {
  kitId: string;
  kitName: string;
  locationRef: string;
  drugId: string;
  drugName: string;
  deaSchedule: string;
  lotId: string;
  lotNumber: string;
  expiresOn: string;
  onHand: number;
  expiry: "ok" | "soon" | "expired";
}

export interface CountInput {
  kitId: string;
  counts: Record<string, number | string>;
  tag: SealTag;
  notes?: string;
  explanations?: { signer: string; witness: string };
  signers?: SignInput;
}

export interface EventLineInput {
  lotId?: string;
  drugId?: string;
  lotNumber?: string;
  expiresOn?: string;
  quantity: number | string;
}

export interface EventInput {
  eventType: MoveType | "correction";
  kitId?: string;
  toKitId?: string;
  occurredAt?: string;
  tag?: SealTag;
  toTag?: SealTag;
  lines?: EventLineInput[];
  reason?: string;
  notes?: string;
  incidentNumber?: string;
  reversesEventId?: string;
  signers: SignInput;
}

export const drugLabel = (drug: Pick<ControlledDrug, "name" | "concentration"> | undefined) =>
  drug ? (drug.concentration ? `${drug.name} ${drug.concentration}` : drug.name) : "";

export const emsLevelLabel = (code: string) => EMS_LEVELS.find((level) => level.value === code)?.label ?? "";

export const getOverview = () => apiJson<Overview>("/api/controlled/overview");
export const getBox = (kitId: string) => apiJson<BoxDetail>(`/api/controlled/boxes/${encodeURIComponent(kitId)}`);
export const getSigners = () => apiJson<Signer[]>("/api/controlled/signers");
export const previewCount = (input: CountInput) =>
  apiJson<{ problems: string[] }>("/api/controlled/counts/preview", send("POST", input));
export const submitCount = (input: CountInput) =>
  apiJson<{ id: string; eventNumber: string; flagged: boolean; problems: string[] }>("/api/controlled/counts", send("POST", input));
export const submitEvent = (input: EventInput) =>
  apiJson<{ id: string; eventNumber: string }>("/api/controlled/events", send("POST", input));
export const getEvents = (filters: { from?: string; to?: string; kitId?: string; eventType?: string } = {}) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value) as [string, string][]);
  const query = params.toString();
  return apiJson<ControlledEvent[]>(`/api/controlled/events${query ? `?${query}` : ""}`);
};
export const getDrugs = () => apiJson<ControlledDrug[]>("/api/controlled/drugs");
export const createDrug = (input: Omit<ControlledDrug, "id">) => apiJson<ControlledDrug>("/api/controlled/drugs", send("POST", input));
export const updateDrug = (id: string, input: Omit<ControlledDrug, "id">) =>
  apiJson<ControlledDrug>(`/api/controlled/drugs/${encodeURIComponent(id)}`, send("PATCH", input));
export const getLots = () => apiJson<ControlledLot[]>("/api/controlled/lots");
export const updateLot = (id: string, input: Partial<Omit<ControlledLot, "id" | "drugId">>) =>
  apiJson<ControlledLot>(`/api/controlled/lots/${encodeURIComponent(id)}`, send("PATCH", input));
export const getDrugBoxes = () =>
  apiJson<{ id: string; name: string; kitType: string; locationRef: string; drugBox: boolean }[]>("/api/controlled/drug-boxes");
export const setDrugBox = (kitId: string, drugBox: boolean) =>
  apiJson<{ id: string; drugBox: boolean }>(`/api/controlled/drug-boxes/${encodeURIComponent(kitId)}`, send("PUT", { drugBox }));
export const getSettings = () => apiJson<ControlledSettings>("/api/controlled/settings");
export const saveSettings = (input: ControlledSettings) => apiJson<ControlledSettings>("/api/controlled/settings", send("PUT", input));
export const getOnHandReport = () => apiJson<{ warningDays: number; rows: OnHandRow[] }>("/api/controlled/reports/on-hand");

/**
 * Like apiJson, but a count that does not match comes back as { problems } instead of an error,
 * so the screen can ask both signers to explain.
 */
export async function submitCountOrExplain(
  input: CountInput,
): Promise<{ saved: { eventNumber: string; flagged: boolean } } | { explain: string[] }> {
  const response = await fetch("/api/controlled/counts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = (await response.json().catch(() => null)) as
    | { data?: { eventNumber: string; flagged: boolean }; message?: string; code?: string; problems?: string[] }
    | null;
  if (response.ok && json?.data) return { saved: json.data };
  if (json?.code === "EXPLAIN") return { explain: json.problems ?? [] };
  throw new Error(json?.message ?? `Request failed (${response.status}).`);
}
