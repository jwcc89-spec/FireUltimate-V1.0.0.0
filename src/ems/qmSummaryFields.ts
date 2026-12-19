import { EMS_SECTIONS, type EmsFieldDef } from "./emsForm";

/** Never offered on a QM summary: patient name and identifiers stay on the PCR only. */
const NEVER_ON_SUMMARY = new Set(["ePatient.02", "ePatient.03", "ePatient.04", "ePatient.12", "ePatient.18", "ePatient.19", "ePatient.20", "ePatient.21"]);

export interface QmChartField {
  key: string;
  label: string;
  section: string;
  field: EmsFieldDef;
}

/** Every single-value field on the chart tabs (not repeating cards), for the QM summary picker. */
export const QM_CHART_FIELDS: QmChartField[] = EMS_SECTIONS.flatMap((section) =>
  section.groups.flatMap((group) =>
    (group.fields ?? [])
      .filter((field) => !NEVER_ON_SUMMARY.has(field.key) && field.kind !== "file")
      .map((field) => ({ key: field.key, label: field.label ?? field.key, section: section.label, field })),
  ),
);

export const QM_CHART_FIELD_BY_KEY = new Map(QM_CHART_FIELDS.map((entry) => [entry.key, entry]));
