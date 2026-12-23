import { EMPTY_OIL_CHANGE, EMPTY_READINGS, type MaintenanceRecordInput } from "../../api/maintenance";

export const BULK_TEST_TYPES = ["Hose Service Test", "SCBA Flow Test", "Hydrostatic Test"] as const;
export type BulkTestType = (typeof BULK_TEST_TYPES)[number];

export interface BulkTestForm {
  testType: BulkTestType;
  /** Maintenance category, so results group under its NFPA standard. Blank = none. */
  typeId: string;
  testedOn: string;
  testedBy: string;
  vendorId: string;
  note: string;
}

export interface BulkTestItem {
  id: string;
  name: string;
}

/** The test most likely meant for a page: hose on Hose, flow test on SCBA. */
export function defaultTestType(typeFilter: string | undefined): BulkTestType {
  return typeFilter === "SCBA" ? "SCBA Flow Test" : "Hose Service Test";
}

/** First error that stops the save, or "" when the form can be saved. */
export function bulkTestError(form: BulkTestForm, items: BulkTestItem[]): string {
  if (items.length === 0) return "Select at least one item.";
  if (!form.testedOn) return "Enter the test date.";
  if (!form.testedBy.trim() && !form.vendorId) return "Enter who tested the items or pick the vendor.";
  return "";
}

/**
 * One maintenance record per item, so each keeps its own history. Passed items are Completed on the test date;
 * failed items stay Open, High priority and Out of Service until repaired.
 */
export function buildBulkTestRecords(form: BulkTestForm, items: BulkTestItem[], failedIds: ReadonlySet<string>): MaintenanceRecordInput[] {
  const testedBy = form.testedBy.trim();
  const note = form.note.trim();
  return items.map((item) => {
    const failed = failedIds.has(item.id);
    return {
      assetKind: "equipment",
      assets: [{ kind: "equipment", ref: item.id, label: item.name }],
      typeId: form.typeId,
      description: `${form.testType}: ${failed ? "Failed" : "Passed"}${note ? `. ${note}` : ""}`,
      status: failed ? "Open" : "Completed",
      priority: failed ? "High" : "Medium",
      dueDate: "",
      completedDate: failed ? "" : form.testedOn,
      performedByKind: testedBy ? "personnel" : "vendor",
      performedByName: testedBy,
      vendorId: form.vendorId,
      outOfService: failed,
      outOfServiceAt: "",
      assignedUserId: "",
      assignedTo: "",
      readings: EMPTY_READINGS,
      pmPerformed: [],
      oilChange: EMPTY_OIL_CHANGE,
      location: "",
      locationDetails: "",
      laborHours: [],
      costs: [],
      attachments: [],
    };
  });
}
