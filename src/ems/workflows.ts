/**
 * Call-type workflows (plan 15.6), set in ePCR Settings > Workflows. When one chart field has one of the chosen
 * answers, a set of fields becomes required and some procedures and medications must be charted at least once.
 * Required fields join Edit Fields' rules, so Required Fields, the missing list and Lock all follow them.
 */
import { requiredWhenMet } from "../api/customFields";
import type { EmsPayload, EmsWorkflow } from "../api/ems";
import { MEDICATIONS_GROUP, PROCEDURES_GROUP, asList, asText, rowsOf } from "./emsForm";
import type { MissingItem } from "./emsClinical";

const valuesOf = (payload: EmsPayload) => (key: string) => {
  const list = asList(payload[key]);
  return list.length ? list : [asText(payload[key])].filter(Boolean);
};

/** Workflows whose condition this chart meets. */
export function activeWorkflows(workflows: EmsWorkflow[] | undefined, payload: EmsPayload): EmsWorkflow[] {
  const valueOf = valuesOf(payload);
  return (workflows ?? []).filter((workflow) => requiredWhenMet(workflow.when, valueOf));
}

export function workflowRequires(workflows: EmsWorkflow[] | undefined, key: string, payload: EmsPayload): boolean {
  return activeWorkflows(workflows, payload).some((workflow) => workflow.fields.includes(key));
}

const PLACES = {
  procedures: { sectionId: "flowchart", sectionLabel: "Flowchart", groupId: "procedures", groupLabel: "Procedures" },
  medications: { sectionId: "flowchart", sectionLabel: "Flowchart", groupId: "medications", groupLabel: "Medications" },
};

/** Procedures and medications an active workflow needs that are not charted yet (by pick-list name). */
export function missingWorkflowTreatments(workflows: EmsWorkflow[] | undefined, payload: EmsPayload): MissingItem[] {
  const charted = {
    procedures: new Set(rowsOf(payload, PROCEDURES_GROUP).map((row) => asText(row["custom.procedureName"]).trim().toLowerCase())),
    medications: new Set(rowsOf(payload, MEDICATIONS_GROUP).map((row) => asText(row["custom.medicationName"]).trim().toLowerCase())),
  };
  const missing: MissingItem[] = [];
  const seen = new Set<string>();
  for (const workflow of activeWorkflows(workflows, payload)) {
    for (const kind of ["procedures", "medications"] as const) {
      for (const label of workflow[kind]) {
        const key = `${kind}|${label.toLowerCase()}`;
        if (seen.has(key) || charted[kind].has(label.trim().toLowerCase())) continue;
        seen.add(key);
        missing.push({ ...PLACES[kind], label: `${label} (${workflow.name} workflow)` });
      }
    }
  }
  return missing;
}
