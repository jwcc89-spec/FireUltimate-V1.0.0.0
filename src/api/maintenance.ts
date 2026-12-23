/** Maintenance, vendors, PM schedules and equipment registry API client. */

export type MaintenanceAssetKind = "apparatus" | "equipment";

export const OPEN_MAINTENANCE_STATUSES = ["Draft", "Scheduled", "Open", "Assigned", "In Progress", "Parts Ordered"] as const;
export const MAINTENANCE_LABOR_TYPES = ["On Shift", "Overtime", "Comp Time"] as const;

/** One labor line on a record. Read by the cost and down time report, and later by payroll. */
export interface MaintenanceLaborLine {
  personName: string;
  /** YYYY-MM-DD; blank on lines entered before dates were tracked. */
  workDate: string;
  hours: number;
  laborType: string;
  note: string;
}
export const MAINTENANCE_STATUSES = [...OPEN_MAINTENANCE_STATUSES, "Completed", "Cancelled"] as const;
export const MAINTENANCE_PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export const MAINTENANCE_FREQUENCIES = ["Weekly", "Monthly", "Quarterly", "Semi-Annual", "Annual", "5 Years"] as const;
export const EQUIPMENT_STATUSES = ["In Service", "Out of Service", "Retired"] as const;

export interface MaintenanceReadings {
  mileage: number | null;
  engineHours: number | null;
  pumpHours: number | null;
}

export const EMPTY_READINGS: MaintenanceReadings = { mileage: null, engineHours: null, pumpHours: null };

export interface ApparatusStatus {
  unitId: string;
  status: "In Service" | "Out of Service";
  outOfServiceSince: string;
  outOfServiceRecordId: string;
  outOfServiceRecordNumber: string;
  outOfServiceReason: string;
  openRecords: number;
  openDeficiencies: number;
  readings: MaintenanceReadings & { generatorHours?: number | null; recordedAt: string };
}

export interface MaintenanceAsset {
  kind: MaintenanceAssetKind;
  ref: string;
  label: string;
}

export interface MaintenanceCostLine {
  id?: string;
  description: string;
  amount: number;
  vendorId: string;
}

export interface MaintenanceAttachment {
  id?: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  addedBy?: string;
  addedAt?: string;
}

export interface MaintenanceComment {
  id: string;
  body: string;
  authorName: string;
  createdAt: string;
}

/** Extra fields on an "Oil and Filter Change" ticket. The oil change mileage and hours are the ticket's readings. */
export interface OilChangeDetails {
  oilType: string;
  quarts: number | null;
  filterPartNumber: string;
}

export const EMPTY_OIL_CHANGE: OilChangeDetails = { oilType: "", quarts: null, filterPartNumber: "" };

export interface MaintenanceRecordSummary {
  id: string;
  recordNumber: string;
  assetKind: MaintenanceAssetKind;
  assetRef: string;
  assets: MaintenanceAsset[];
  typeId: string;
  typeName: string;
  typeCategory: string;
  nfpaStandard: string;
  description: string;
  status: string;
  priority: string;
  dueDate: string;
  completedDate: string;
  performedByKind: "personnel" | "vendor";
  performedByName: string;
  vendorId: string;
  vendorName: string;
  outOfService: boolean;
  /** ISO timestamps; blank when not set. */
  outOfServiceAt: string;
  completedAt: string;
  assignedUserId: string;
  assignedTo: string;
  readings: MaintenanceReadings;
  /** Who opened the record, when (ISO), and the unit's readings at that moment. */
  openedAt: string;
  openedByName: string;
  openReadings: MaintenanceReadings | null;
  /** Readings entered when the record was completed; null while open. */
  completedReadings: MaintenanceReadings | null;
  /** Set when the record was filed from an inspection. */
  source: MaintenanceRecordSource | null;
  pmPerformed: PmPerformedEntry[];
  oilChange: OilChangeDetails;
  location: string;
  locationDetails: string;
  laborHours: MaintenanceLaborLine[];
  costTotal: number;
  costLines: { amount: number; vendorId: string }[];
  attachmentCount: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  /** The signed-in member may close, reopen or delete this record (equipment records follow their Equipment, Hose or SCBA group). */
  canManage?: boolean;
}

export interface MaintenanceRecordSource {
  kind: "inspection";
  /** "X" = Repair Needed, "O" = Repair Made. */
  result: "X" | "O";
  submissionId: string;
  submissionNumber: string;
  itemId: string;
  itemLabel: string;
}

export interface MaintenanceRecordDetail extends MaintenanceRecordSummary {
  costs: MaintenanceCostLine[];
  attachments: MaintenanceAttachment[];
  comments: MaintenanceComment[];
  parts: RecordPartLine[];
}

/** A part used on a record. quantity is how many were used; unitCost is fixed when first saved. */
export interface RecordPartLine {
  partId: string;
  partNumber: string;
  description: string;
  quantity: number;
  unitCost: number;
}

export interface Part {
  id: string;
  partNumber: string;
  description: string;
  vendorId: string;
  vendorName: string;
  unitCost: number;
  reorderLevel: number;
  storageLocation: string;
  onHand: number;
}

export type PartInput = Pick<Part, "partNumber" | "description" | "vendorId" | "unitCost" | "reorderLevel" | "storageLocation">;

export interface PartTransaction {
  id: string;
  partId: string;
  kind: "received" | "used" | "adjusted";
  quantity: number;
  unitCost: number;
  recordId: string;
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface MaintenanceRecordInput {
  assetKind: MaintenanceAssetKind;
  assets: MaintenanceAsset[];
  typeId: string;
  description: string;
  status: string;
  priority: string;
  dueDate: string;
  completedDate: string;
  performedByKind: "personnel" | "vendor";
  performedByName: string;
  vendorId: string;
  outOfService: boolean;
  outOfServiceAt: string;
  assignedUserId: string;
  assignedTo: string;
  readings: MaintenanceReadings;
  pmPerformed: PmPerformedEntry[];
  oilChange: OilChangeDetails;
  location: string;
  locationDetails: string;
  laborHours: MaintenanceLaborLine[];
  costs: MaintenanceCostLine[];
  attachments: MaintenanceAttachment[];
  /** Sent only when the parts list changed; replaces the record's parts. */
  parts?: { partId: string; quantity: number }[];
}

export interface MaintenanceType {
  id: string;
  name: string;
  category: string;
  nfpaStandard: string;
  defaultFrequency: string;
  description: string;
  isSystem: boolean;
  enabled: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  website: string;
  services: string;
}

export type PmTrackingBasis = "date" | "engineHours" | "pumpHours" | "mileage";

export const PM_TRACKING_BASES: { value: PmTrackingBasis; label: string; unit: string }[] = [
  { value: "engineHours", label: "Engine Hours", unit: "hours" },
  { value: "pumpHours", label: "Pump Hours", unit: "hours" },
  { value: "mileage", label: "Miles", unit: "miles" },
  { value: "date", label: "Date", unit: "days" },
];

export interface PmSchedule {
  id: string;
  name: string;
  typeId: string;
  assetKind: MaintenanceAssetKind;
  assetRef: string;
  frequency: string;
  nextDueAt: string;
  trackingBasis: PmTrackingBasis;
  /** Hours or miles between services (reading-based tasks). */
  intervalValue: number | null;
  lastServiceReading: number | null;
  lastServiceDate: string;
  /** Hours, miles or days before due to show Approaching. */
  earlyWarning: number | null;
  active: boolean;
}

export interface PmPerformedEntry {
  scheduleId: string;
  reading: number | null;
}

export interface EquipmentItem {
  id: string;
  name: string;
  equipmentType: string;
  serialNumber: string;
  locationRef: string;
  status: string;
  /** The signed-in member may change this item (manage right for its Equipment, Hose or SCBA group). */
  canManage?: boolean;
}

export async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  const json = (await response.json().catch(() => null)) as { data?: T; message?: string } | null;
  if (!response.ok) {
    throw new Error(json?.message ?? `Request failed (${response.status}).`);
  }
  return json?.data as T;
}

export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const getMaintenanceRecords = (assetKind: MaintenanceAssetKind) =>
  apiJson<MaintenanceRecordSummary[]>(`/api/maintenance/records?assetKind=${assetKind}`);
export const getApparatusStatus = () => apiJson<ApparatusStatus[]>("/api/maintenance/apparatus-status");
export const getMaintenanceRecord = (id: string) =>
  apiJson<MaintenanceRecordDetail>(`/api/maintenance/records/${encodeURIComponent(id)}`);
export const createMaintenanceRecord = (input: MaintenanceRecordInput) =>
  apiJson<MaintenanceRecordDetail>("/api/maintenance/records", send("POST", input));
export const updateMaintenanceRecord = (id: string, input: Partial<MaintenanceRecordInput>) =>
  apiJson<MaintenanceRecordDetail>(`/api/maintenance/records/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteMaintenanceRecord = (id: string) =>
  apiJson<void>(`/api/maintenance/records/${encodeURIComponent(id)}`, send("DELETE"));
export const addMaintenanceComment = (id: string, body: string) =>
  apiJson<MaintenanceComment>(
    `/api/maintenance/records/${encodeURIComponent(id)}/comments`,
    send("POST", { body }),
  );

export const getMaintenanceTypes = () => apiJson<MaintenanceType[]>("/api/maintenance/types");
export const createMaintenanceType = (input: Partial<MaintenanceType>) =>
  apiJson<MaintenanceType>("/api/maintenance/types", send("POST", input));
export const updateMaintenanceType = (id: string, input: Partial<MaintenanceType>) =>
  apiJson<MaintenanceType>(`/api/maintenance/types/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteMaintenanceType = (id: string) =>
  apiJson<void>(`/api/maintenance/types/${encodeURIComponent(id)}`, send("DELETE"));

export const getVendors = () => apiJson<Vendor[]>("/api/maintenance/vendors");
export const createVendor = (input: Omit<Vendor, "id">) =>
  apiJson<Vendor>("/api/maintenance/vendors", send("POST", input));
export const updateVendor = (id: string, input: Omit<Vendor, "id">) =>
  apiJson<Vendor>(`/api/maintenance/vendors/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteVendor = (id: string) =>
  apiJson<void>(`/api/maintenance/vendors/${encodeURIComponent(id)}`, send("DELETE"));

export const getPmSchedules = () => apiJson<PmSchedule[]>("/api/maintenance/schedules");
export const createPmSchedule = (input: Omit<PmSchedule, "id">) =>
  apiJson<PmSchedule>("/api/maintenance/schedules", send("POST", input));
export const updatePmSchedule = (id: string, input: Omit<PmSchedule, "id">) =>
  apiJson<PmSchedule>(`/api/maintenance/schedules/${encodeURIComponent(id)}`, send("PATCH", input));
export const deletePmSchedule = (id: string) =>
  apiJson<void>(`/api/maintenance/schedules/${encodeURIComponent(id)}`, send("DELETE"));

export const getParts = () => apiJson<Part[]>("/api/maintenance/parts");
export const getPartTransactions = () => apiJson<PartTransaction[]>("/api/maintenance/parts/transactions");
export const createPart = (input: PartInput) => apiJson<Part>("/api/maintenance/parts", send("POST", input));
export const updatePart = (id: string, input: PartInput) =>
  apiJson<Part>(`/api/maintenance/parts/${encodeURIComponent(id)}`, send("PATCH", input));
export const deletePart = (id: string) => apiJson<void>(`/api/maintenance/parts/${encodeURIComponent(id)}`, send("DELETE"));
export const changePartStock = (
  id: string,
  input: { kind: "received" | "adjusted"; quantity: number; unitCost?: number; note: string },
) => apiJson<Part>(`/api/maintenance/parts/${encodeURIComponent(id)}/stock`, send("POST", input));

export const getEquipment = () => apiJson<EquipmentItem[]>("/api/equipment");
export const createEquipment = (input: Omit<EquipmentItem, "id">) =>
  apiJson<EquipmentItem>("/api/equipment", send("POST", input));
export const updateEquipment = (id: string, input: Omit<EquipmentItem, "id">) =>
  apiJson<EquipmentItem>(`/api/equipment/${encodeURIComponent(id)}`, send("PATCH", input));
export const deleteEquipment = (id: string) =>
  apiJson<void>(`/api/equipment/${encodeURIComponent(id)}`, send("DELETE"));

export interface InventoryItem {
  id: string;
  label: string;
  /** How many should be in the compartment; null when not counted. */
  quantity: number | null;
}

export interface InventorySubheader {
  id: string;
  /** Blank for items listed straight under the compartment. */
  title: string;
  items: InventoryItem[];
}

export interface InventoryCompartment {
  id: string;
  title: string;
  subheaders: InventorySubheader[];
}

export interface ApparatusInventory {
  unitRef: string;
  compartments: InventoryCompartment[];
  updatedAt: string;
  updatedBy: string;
}

export const getApparatusInventory = (unitRef: string) =>
  apiJson<ApparatusInventory>(`/api/equipment/inventory?unit=${encodeURIComponent(unitRef)}`);
export const getApparatusInventories = () => apiJson<ApparatusInventory[]>("/api/equipment/inventory");
export const saveApparatusInventory = (unitRef: string, compartments: InventoryCompartment[]) =>
  apiJson<ApparatusInventory>("/api/equipment/inventory", send("PUT", { unitRef, compartments }));
