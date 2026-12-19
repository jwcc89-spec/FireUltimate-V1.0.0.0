import { useEffect, useState, type ReactNode } from "react";
import { getEmsReports, type EmsAgencySettings, type EmsPayload, type EmsReportDetail, type EmsRow } from "../../api/ems";
import {
  CREW_GROUP,
  EMS_SECTIONS,
  HOME_MEDS_GROUP,
  MEDICATIONS_GROUP,
  NON_CREW_GROUP,
  PROCEDURES_GROUP,
  SIGNATURE_GROUP,
  VITALS_GROUP,
  asList,
  asText,
  fieldApplies,
  fieldLabel,
  nemsisElement,
  optionLabel,
  rowsOf,
  type EmsGroup,
  type EmsRowGroup,
} from "../../ems/emsForm";
import { byTime, cincinnatiResult, clockOf, displayValue, raceScore, stampOf, vitalSummary } from "../../ems/emsClinical";
import { EXAM_AREAS, assessmentsOf, entryIsFilled, regionEntries, regionText } from "../../ems/emsExam";
import { formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";

interface Line {
  label: string;
  value: string;
}

/** Printable lines for a repeating group: one line per card, "Label: value" for each filled field, nested cards after it. */
function rowGroupLines(def: EmsRowGroup, rows: EmsPayload[], prefix = ""): Line[] {
  return rows.flatMap((row, index) => {
    const parts = def.fields
      .filter((field) => !field.applies || field.applies(row))
      .map((field) => {
        const dataType = nemsisElement(field.key)?.dataType;
        const isFile = dataType === "WaveformGraphic" || dataType === "FileImage";
        let value: string;
        if (field.kind === "readonly") value = asText(row[field.key]);
        else if (isFile) value = row[field.key] ? "file attached" : "";
        else value = displayValue(field, row[field.key]);
        return value ? `${fieldLabel(field)}: ${value}` : "";
      })
      .filter(Boolean);
    const own = parts.length > 0 ? [{ label: `${prefix}${def.itemLabel} ${index + 1}`, value: parts.join("; ") }] : [];
    const nested = (def.children ?? []).flatMap((child) => rowGroupLines(child, rowsOf(row, child.key), `${prefix}${def.itemLabel} ${index + 1} > `));
    return [...own, ...nested];
  });
}

const label = (key: string, value: unknown) => (asText(value as string) ? optionLabel(key, asText(value as string)) : "");

const GROUPS = new Map<string, EmsGroup>(EMS_SECTIONS.flatMap((section) => section.groups.map((group) => [group.id, group] as const)));

/** Groups printed in a named box; any other group with values goes under Additional Information. */
const BOXED_GROUPS = {
  patient: ["demographics", "contact"],
  impression: ["complaint", "impressions", "symptoms", "injury", "protocols"],
  history: ["allergies", "history", "practitioner", "immunizations"],
  incident: ["response", "dispatch", "scene", "otherAgencies", "destination"],
  insurance: ["payment", "insurance", "pcs", "conditionCodes"],
  mileage: ["mileage", "delays"],
  nextOfKin: ["nextOfKin"],
  transport: ["disposition"],
};
/** Printed by their own tables or not printable as fields. */
const SPECIAL_GROUPS = ["times", "crew", "vitalSets", "vitalTrend", "timeline", "medications", "procedures", "assessmentList", "narrativeText", "signatureList", "fireIncident", "missing", "nemsis", "status", "comments"];
const USED = new Set([...Object.values(BOXED_GROUPS).flat(), ...SPECIAL_GROUPS]);

function maskSsn(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 4 ? `***-**-${digits.slice(-4)}` : value ? "***" : "";
}

function groupLines(group: EmsGroup | undefined, payload: EmsPayload, hiddenKeys: ReadonlySet<string>): Line[] {
  if (!group) return [];
  const lines = (group.fields ?? [])
    .filter((field) => !hiddenKeys.has(field.key) && fieldApplies(group, field, payload))
    .map((field) => {
      const raw = displayValue(field, payload[field.key]);
      return { label: fieldLabel(field), value: field.key === "ePatient.12" ? maskSsn(raw) : raw };
    })
    .filter((line) => line.value);
  if (group.rowGroup) lines.push(...rowGroupLines(group.rowGroup, rowsOf(payload, group.rowGroup.key)));
  return lines;
}

function Box({ title, children, wide = true }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`ems-pcr-box${wide ? "" : " half"}`}>
      <h2>{title}</h2>
      <div className="ems-pcr-box-body">{children}</div>
    </section>
  );
}

function Fields({ lines }: { lines: Line[] }) {
  if (lines.length === 0) return <p className="ems-pcr-empty">None recorded</p>;
  return (
    <dl className="ems-pcr-fields">
      {lines.map((line, index) => (
        <div key={`${line.label}-${index}`}>
          <dt>{line.label}</dt>
          <dd>{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Table({ head, rows, empty = "None recorded" }: { head: string[]; rows: string[][]; empty?: string }) {
  if (rows.length === 0) return <p className="ems-pcr-empty">{empty}</p>;
  return (
    <table className="ems-pcr-table">
      <thead>
        <tr>
          {head.map((cell) => (
            <th key={cell}>{cell}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, cellIndex) => (
              <td key={cellIndex}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Text for a CSS `content:` string (page footer). */
const cssString = (value: string) => JSON.stringify(value.replace(/[\r\n\u2028\u2029]+/g, " "));

function temperature(row: EmsRow): string {
  const fahrenheit = asText(row["custom.tempF"]);
  if (fahrenheit) return `${fahrenheit} °F`;
  const celsius = asText(row["eVitals.24"]);
  return celsius ? `${celsius} °C` : "";
}

function vitalsCalculations(row: EmsRow): string[] | null {
  const sbp = Number(asText(row["eVitals.06"]));
  const dbp = Number(asText(row["eVitals.07"]));
  const hr = Number(asText(row["eVitals.10"]));
  const hasBp = sbp > 0 && dbp > 0;
  if (!hasBp && !(hr > 0 && sbp > 0)) return null;
  return [
    clockOf(row["eVitals.01"]),
    hasBp ? String(Math.round((sbp + 2 * dbp) / 3)) : "",
    hasBp ? String(sbp - dbp) : "",
    hr > 0 && sbp > 0 ? (hr / sbp).toFixed(2) : "",
  ];
}

/** Blank crew/provider names on a Clinical PCR when Lead provider is hidden in QM settings. */
function withoutCrewIdentity(payload: EmsPayload): EmsPayload {
  const next: EmsPayload = { ...payload };
  next[CREW_GROUP] = rowsOf(payload, CREW_GROUP).map((row, index) => ({ ...row, "eCrew.01": `Crew member ${index + 1}` }));
  next[NON_CREW_GROUP] = rowsOf(payload, NON_CREW_GROUP).map((row, index) => ({
    ...row,
    "custom.nonCrewName": `Non crew member ${index + 1}`,
  }));
  next[MEDICATIONS_GROUP] = rowsOf(payload, MEDICATIONS_GROUP).map((row) => ({ ...row, "eMedications.09": "" }));
  next[PROCEDURES_GROUP] = rowsOf(payload, PROCEDURES_GROUP).map((row) => ({ ...row, "eProcedures.09": "" }));
  next[SIGNATURE_GROUP] = rowsOf(payload, SIGNATURE_GROUP).map((row) => ({ ...row, "eOther.20": "", "eOther.21": "" }));
  if (asText(payload["eOther.08"])) next["eOther.08"] = "Hidden for clinical review";
  return next;
}

/**
 * The printable chart, laid out like the PCR reviewers know (ESO): header, boxed sections, signatures on their own page.
 * Hidden on screen; the page shows it only while printing. The footer (report #, page X of Y, printed on, locked by, report ID)
 * prints in the page margin. Admin-only fields print only for people allowed to see them.
 */
export function EmsPrintView({
  report,
  payload: rawPayload,
  settings,
  printedAt,
  hiddenKeys,
  inline = false,
  hideCrewIdentity = false,
}: {
  report: EmsReportDetail;
  payload: EmsPayload;
  settings: EmsAgencySettings | null;
  printedAt: string;
  hiddenKeys: ReadonlySet<string>;
  /** Shown on screen as a page (QM review), not only when printing. */
  inline?: boolean;
  /** Clinical QM: hide crew and provider names when Lead provider is unchecked. */
  hideCrewIdentity?: boolean;
}) {
  const payload = hideCrewIdentity ? withoutCrewIdentity(rawPayload) : rawPayload;
  const [patientOf, setPatientOf] = useState<{ index: number; total: number }>({ index: 1, total: 1 });
  useEffect(() => {
    if (!report.incidentId) return;
    let active = true;
    void getEmsReports({ incidentId: report.incidentId })
      .then((rows) => {
        if (!active || rows.length === 0) return;
        const ordered = [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const index = ordered.findIndex((row) => row.id === report.id);
        setPatientOf({ index: index >= 0 ? index + 1 : 1, total: Math.max(ordered.length, 1) });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [report.id, report.incidentId]);

  const lines = (ids: string[]) => ids.flatMap((id) => groupLines(GROUPS.get(id), payload, hiddenKeys));
  const patientName = [asText(payload["ePatient.03"]), asText(payload["ePatient.04"]), asText(payload["ePatient.02"])].filter(Boolean).join(" ");

  const crew = [
    ...rowsOf(payload, CREW_GROUP).map((row) => [asText(row["eCrew.01"]), label("eCrew.02", row["eCrew.02"]), asList(row["eCrew.03"]).map((code) => optionLabel("eCrew.03", code)).join(", ")]),
    ...rowsOf(payload, NON_CREW_GROUP).map((row) => [asText(row["custom.nonCrewName"]), "Non crew member", asText(row["custom.nonCrewType"])]),
  ];
  const homeMeds = rowsOf(payload, HOME_MEDS_GROUP).map((row) => [asText(row["custom.medicationName"]), asText(row["eHistory.13"]), label("eHistory.14", row["eHistory.14"]), label("eHistory.15", row["eHistory.15"])]);
  const vitalRows = rowsOf(payload, VITALS_GROUP).sort(byTime("eVitals.01"));
  const vitals = vitalRows.map((row) => [
    clockOf(row["eVitals.01"]),
    asText(row["eVitals.06"]) ? `${asText(row["eVitals.06"])}${asText(row["eVitals.07"]) ? `/${asText(row["eVitals.07"])}` : ""}` : "",
    asText(row["eVitals.10"]),
    asText(row["eVitals.14"]),
    asText(row["eVitals.12"]) ? `${asText(row["eVitals.12"])}%` : "",
    asText(row["eVitals.16"]),
    asText(row["eVitals.18"]),
    temperature(row),
    asText(row["eVitals.23"]),
    label("eVitals.26", row["eVitals.26"]),
    asText(row["eVitals.27"]),
  ]);
  const calculations = vitalRows.map(vitalsCalculations).filter((row): row is string[] => Boolean(row));
  const ecg = vitalRows
    .filter((row) => asList(row["eVitals.03"]).length > 0 || asText(row["eVitals.04"]))
    .map((row) => [clockOf(row["eVitals.01"]), label("eVitals.04", row["eVitals.04"]), asList(row["eVitals.03"]).map((code) => optionLabel("eVitals.03", code)).join(", ")]);

  const assessments = assessmentsOf(payload);
  const flow: { stamp: string; row: string[] }[] = [
    ...vitalRows.map((row) => ({ stamp: asText(row["eVitals.01"]), row: [clockOf(row["eVitals.01"]), "Vitals", vitalSummary(row), ""] })),
    ...rowsOf(payload, MEDICATIONS_GROUP).map((row) => ({
      stamp: asText(row["eMedications.01"]),
      row: [
        clockOf(row["eMedications.01"]),
        "Medication",
        [asText(row["custom.medicationName"]), `${asText(row["eMedications.05"])} ${label("eMedications.06", row["eMedications.06"])}`.trim(), label("eMedications.04", row["eMedications.04"]), label("eMedications.07", row["eMedications.07"])]
          .filter(Boolean)
          .join(" · "),
        asText(row["eMedications.09"]),
      ],
    })),
    ...rowsOf(payload, PROCEDURES_GROUP).map((row) => ({
      stamp: asText(row["eProcedures.01"]),
      row: [
        clockOf(row["eProcedures.01"]),
        "Procedure",
        [asText(row["custom.procedureName"]), asText(row["eProcedures.05"]) ? `${asText(row["eProcedures.05"])} attempt(s)` : "", label("eProcedures.06", row["eProcedures.06"]) ? `Successful: ${label("eProcedures.06", row["eProcedures.06"])}` : "", label("eProcedures.08", row["eProcedures.08"])]
          .filter(Boolean)
          .join(" · "),
        asText(row["eProcedures.09"]),
      ],
    })),
    ...assessments.map((row, index) => ({ stamp: asText(row["eExam.03"]), row: [clockOf(row["eExam.03"]), "Assessment", `Assessment ${index + 1}`, ""] })),
  ].sort((a, b) => (a.stamp || "9").localeCompare(b.stamp || "9"));

  const times = (GROUPS.get("times")?.fields ?? [])
    .filter((field) => asText(payload[field.key]))
    .map((field) => [fieldLabel(field), stampOf(payload[field.key])]);
  const signatures = rowsOf(payload, SIGNATURE_GROUP);
  const cpss = cincinnatiResult(payload);
  const race = raceScore(payload);
  const strokeLines: Line[] = [
    ...(cpss ? [{ label: "Cincinnati Stroke Scale", value: cpss }] : []),
    ...(race !== null ? [{ label: "RACE score", value: `${race}/9` }] : []),
  ];
  const additional = EMS_SECTIONS.flatMap((section) =>
    section.groups
      .filter((group) => !USED.has(group.id))
      .map((group) => ({ group, values: groupLines(group, payload, hiddenKeys) }))
      .filter((entry) => entry.values.length > 0),
  );

  const printed = formatTimestamp24(printedAt);
  const lockedLine = report.lockedBy ? (hideCrewIdentity ? "Locked" : `Locked by ${report.lockedBy}`) : "Not locked";
  const footerLeft = [`Report # ${report.reportNumber}`, `Printed on ${printed}`, lockedLine, `Report ID ${report.id}`].join("   ·   ");
  const pageStyle = `@page { margin: 14mm 12mm 16mm; @bottom-left { content: ${cssString(footerLeft)}; font-size: 7.5pt; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 7.5pt; } }`;

  return (
    <div className={`ems-print-root${inline ? " inline" : ""}`} aria-hidden={!inline}>
      <style>{`@media print { ${pageStyle} }`}</style>
      <header className="ems-pcr-header">
        <div>
          <strong className="ems-pcr-agency">{settings?.agencyName || "EMS Agency"}</strong>
          <span>Patient Care Report</span>
          <span className="ems-pcr-demo">DEMO – made-up patient data</span>
        </div>
        <div className="ems-pcr-patient">
          <span>Patient</span>
          <strong>{patientName || "Unnamed Patient"}</strong>
        </div>
        <dl>
          <div>
            <dt>Incident #</dt>
            <dd>{asText(payload["eResponse.03"]) || "—"}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{report.serviceDate ? formatDateKey(report.serviceDate) : "—"}</dd>
          </div>
          <div>
            <dt>Patient</dt>
            <dd>
              {patientOf.index} of {patientOf.total}
            </dd>
          </div>
          <div>
            <dt>Report #</dt>
            <dd>{report.reportNumber}</dd>
          </div>
        </dl>
      </header>

      <div className="ems-pcr-grid">
        <Box title="Patient Information" wide={false}>
          <Fields lines={lines(BOXED_GROUPS.patient)} />
        </Box>
        <Box title="Clinical Impression" wide={false}>
          <Fields lines={[...lines(BOXED_GROUPS.impression), ...strokeLines]} />
        </Box>
      </div>
      <Box title="Medications / Allergies / History">
        <Fields lines={lines(BOXED_GROUPS.history)} />
        {homeMeds.length > 0 ? <Table head={["Home Medication", "Dose", "Unit", "Route"]} rows={homeMeds} /> : null}
      </Box>
      <Box title="Vital Signs">
        <Table head={["Time", "BP", "Pulse", "Resp", "SpO2", "EtCO2", "BGL", "Temp", "GCS", "AVPU", "Pain"]} rows={vitals} />
      </Box>
      <div className="ems-pcr-grid">
        <Box title="Vitals Calculations" wide={false}>
          <Table head={["Time", "MAP", "Pulse Pressure", "Shock Index"]} rows={calculations} />
        </Box>
        <Box title="ECG" wide={false}>
          <Table head={["Time", "ECG Type", "Rhythm"]} rows={ecg} />
        </Box>
      </div>
      <Box title="Flow Chart">
        <Table head={["Time", "Type", "Description", "By"]} rows={flow.map((entry) => entry.row)} />
      </Box>
      <Box title="Assessments">
        {assessments.length === 0 ? (
          <p className="ems-pcr-empty">None recorded</p>
        ) : (
          assessments.map((row, index) => {
            const assessed = EXAM_AREAS.flatMap((area) =>
              area.regions
                .filter((region) => regionEntries(row, region).some(entryIsFilled))
                .map((region) => ({ label: area.regions.length > 1 ? `${area.label} – ${region.label}` : area.label, value: regionText(row, region) })),
            );
            const comments = asText(row["custom.assessmentComments"]);
            return (
              <div key={asText(row.id) || index} className="ems-pcr-assessment">
                <h3>
                  Assessment {index + 1} of {assessments.length}
                  {asText(row["eExam.03"]) ? ` – ${stampOf(row["eExam.03"])}` : ""}
                </h3>
                <Fields lines={[...assessed, ...(comments ? [{ label: "Comments", value: comments }] : [])]} />
              </div>
            );
          })
        )}
      </Box>
      <Box title="Narrative">
        {asText(payload["eNarrative.01"]) ? <div className="ems-pcr-narrative">{asText(payload["eNarrative.01"])}</div> : <p className="ems-pcr-empty">None recorded</p>}
      </Box>
      <Box title="Incident / Destination / Times">
        <Fields lines={lines(BOXED_GROUPS.incident)} />
        {times.length > 0 ? <Table head={["Time", "Date / Time"]} rows={times} /> : null}
      </Box>
      <Box title="Crew Members">
        <Table head={["Name", "Level", "Role"]} rows={crew} />
      </Box>
      <div className="ems-pcr-grid">
        <Box title="Insurance" wide={false}>
          <Fields lines={lines(BOXED_GROUPS.insurance)} />
        </Box>
        <Box title="Mileage and Delays" wide={false}>
          <Fields lines={lines(BOXED_GROUPS.mileage)} />
        </Box>
      </div>
      <div className="ems-pcr-grid">
        <Box title="Next of Kin" wide={false}>
          <Fields lines={lines(BOXED_GROUPS.nextOfKin)} />
        </Box>
        <Box title="Patient Transport" wide={false}>
          <Fields lines={lines(BOXED_GROUPS.transport)} />
        </Box>
      </div>
      {additional.length > 0 ? (
        <Box title="Additional Information">
          {additional.map(({ group, values }) => (
            <div key={group.id} className="ems-pcr-assessment">
              <h3>{group.label}</h3>
              <Fields lines={values} />
            </div>
          ))}
        </Box>
      ) : null}

      {hideCrewIdentity ? null : (
      <div className="ems-pcr-signature-page">
        <Box title="Billing Authorization and Signatures">
          {signatures.length === 0 ? (
            <p className="ems-pcr-empty">No signatures recorded</p>
          ) : (
            <div className="ems-pcr-signatures">
              {signatures.map((row) => (
                <div key={asText(row.id)}>
                  {asText(row["eOther.18"]) ? <img src={asText(row["eOther.18"])} alt="" /> : <div className="ems-pcr-unsigned">{label("eOther.15", row["eOther.15"])}</div>}
                  <strong>{label("eOther.12", row["eOther.12"])}</strong>
                  <span>
                    {[asText(row["eOther.21"]), asText(row["eOther.20"])].filter(Boolean).join(" ")}
                    {asText(row["eOther.19"]) ? ` – ${stampOf(row["eOther.19"])}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Box>
      </div>
      )}
      <footer className="ems-pcr-footer">{footerLeft}</footer>
    </div>
  );
}

