import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, Printer } from "lucide-react";
import {
  addEmsComment,
  checkEmsReportNemsis,
  emsStatusTone,
  getEmsComments,
  type EmsAgencySettings,
  type EmsComment,
  type EmsPayload,
  type EmsReportDetail,
  type EmsStatusAction,
  type NemsisCheckResult,
  type NemsisIssue,
} from "../../api/ems";
import {
  CREW_GROUP,
  EMS_SECTIONS,
  EXAM_NOT_ASSESSED,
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
  fieldOptions,
  nemsisElement,
  optionLabel,
  rowGroupFieldKeys,
  rowsOf,
  type EmsRowGroup,
} from "../../ems/emsForm";
import {
  byTime,
  cincinnatiResult,
  clockOf,
  displayValue,
  raceScore,
  stampOf,
  vitalSummary,
  type MissingItem,
  type TimeWarning,
} from "../../ems/emsClinical";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";

function TimeWarningList({ warnings, onJump }: { warnings: TimeWarning[]; onJump: (sectionId: string, groupId: string) => void }) {
  if (warnings.length === 0) return null;
  return (
    <div className="ems-missing-section ems-time-warnings">
      <h4>
        Times out of order <small>{warnings.length}</small>
      </h4>
      <ul>
        {warnings.map((warning) => (
          <li key={warning.key}>
            <button type="button" onClick={() => onJump(warning.sectionId, warning.groupId)}>
              <span>{warning.message}</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MissingPanel({
  missing,
  warnings = [],
  onJump,
}: {
  missing: MissingItem[];
  warnings?: TimeWarning[];
  onJump: (sectionId: string, groupId: string) => void;
}) {
  if (missing.length === 0) {
    return (
      <div className="ems-missing">
        <p className="ems-all-clear">
          <CheckCircle2 size={18} aria-hidden="true" /> Every required field that applies has a value.
        </p>
        <TimeWarningList warnings={warnings} onJump={onJump} />
      </div>
    );
  }
  const bySection = new Map<string, MissingItem[]>();
  for (const item of missing) bySection.set(item.sectionLabel, [...(bySection.get(item.sectionLabel) ?? []), item]);
  return (
    <div className="ems-missing">
      <TimeWarningList warnings={warnings} onJump={onJump} />
      <p className="field-hint">
        {missing.length} required item{missing.length === 1 ? "" : "s"} still empty. Click one to go to it.
      </p>
      {[...bySection.entries()].map(([section, items]) => (
        <div key={section} className="ems-missing-section">
          <h4>
            {section} <small>{items.length}</small>
          </h4>
          <ul>
            {items.map((item) => (
              <li key={`${item.groupId}-${item.label}`}>
                <button type="button" onClick={() => onJump(item.sectionId, item.groupId)}>
                  <span>
                    {item.groupLabel}: <strong>{item.label}</strong>
                  </span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const ROW_PANEL_BY_PREFIX: Record<string, string> = {
  eVitals: "vitals",
  eMedications: "medications",
  eProcedures: "procedures",
  eOther: "signatures",
  eCrew: "crew",
};

/** Where on the chart an element lives, so a result can link to it. */
function locateElement(elementId: string): { sectionId: string; groupId: string } | null {
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      if (group.fields?.some((field) => field.key === elementId)) return { sectionId: section.id, groupId: group.id };
      if (group.exam && (group.exam.key === elementId || group.exam.locationKey === elementId)) return { sectionId: section.id, groupId: group.id };
      if (group.rowGroup && rowGroupFieldKeys(group.rowGroup).includes(elementId)) return { sectionId: section.id, groupId: group.id };
    }
  }
  const panel = ROW_PANEL_BY_PREFIX[elementId.split(".")[0]];
  if (!panel) return null;
  for (const section of EMS_SECTIONS) {
    for (const group of section.groups) {
      if (group.custom === panel || (panel === "crew" && group.table === "crew")) return { sectionId: section.id, groupId: group.id };
    }
  }
  return null;
}

/** Printable lines for a repeating group: one line per card, "Label: value" for each filled field, nested cards after it. */
function rowGroupLines(def: EmsRowGroup, rows: EmsPayload[], prefix = ""): { label: string; value: string }[] {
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

const SOURCE_LABEL: Record<NemsisIssue["source"], string> = {
  xsd: "File format",
  national: "National rule",
  illinois: "Illinois rule",
  pretest: "Test rule",
  app: "FireUltimate check",
};

export function NemsisCheckPanel({
  reportId,
  saveFirst,
  onJump,
}: {
  reportId: string;
  saveFirst: () => Promise<boolean>;
  onJump: (sectionId: string, groupId: string) => void;
}) {
  const [result, setResult] = useState<NemsisCheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      if (!(await saveFirst())) return;
      setResult(await checkEmsReportNemsis(reportId));
    } catch (checkError) {
      setError(errorText(checkError, "Could not check the NEMSIS file."));
    } finally {
      setBusy(false);
    }
  };

  const groups: { level: NemsisIssue["level"]; title: string }[] = [
    { level: "error", title: "Errors (these block a clean file)" },
    { level: "warning", title: "Warnings" },
    { level: "info", title: "Notes" },
  ];

  return (
    <div className="ems-panel">
      <p className="field-hint">
        Builds this report's NEMSIS 3.5.1 file on the server and checks it against the national and Illinois rules. Nothing is sent or stored. Save happens first.
      </p>
      <div className="ems-summary-actions">
        <button type="button" className="primary-button compact-button" disabled={busy} onClick={() => void run()}>
          {busy ? "Checking..." : result ? "Check again" : "Check NEMSIS file"}
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {result ? (
        <div className="ems-nemsis-check">
          <p className={result.valid ? "ems-all-clear" : "field-hint"}>
            {result.valid ? <CheckCircle2 size={18} aria-hidden="true" /> : null}{" "}
            {result.valid ? "No errors." : `${result.counts.error} error${result.counts.error === 1 ? "" : "s"}.`} {result.counts.warning} warning
            {result.counts.warning === 1 ? "" : "s"}. Checked {formatTimestamp24(result.checkedAt)}.
            {result.skipped.length > 0 ? ` Skipped: ${result.skipped.join(", ")} (fix the file format errors first).` : ""}
          </p>
          {groups.map(({ level, title }) => {
            const items = result.issues.filter((issue) => issue.level === level);
            if (items.length === 0) return null;
            return (
              <div key={level} className="ems-missing-section">
                <h4>
                  {title} <small>{items.length}</small>
                </h4>
                <ul>
                  {items.map((issue, index) => {
                    const place = locateElement(issue.element);
                    const name = nemsisElement(issue.element)?.name;
                    const body = (
                      <span>
                        <strong>{issue.element ? `${issue.element}${name ? ` ${name}` : ""}` : "Report"}</strong>
                        <small className="ems-nemsis-source"> {SOURCE_LABEL[issue.source]}</small>
                        <br />
                        {issue.message}
                      </span>
                    );
                    return (
                      <li key={`${issue.source}-${issue.element}-${index}`}>
                        {place ? (
                          <button type="button" onClick={() => onJump(place.sectionId, place.groupId)}>
                            {body}
                            <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        ) : (
                          <div className="ems-nemsis-issue">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {result.truncated ? <p className="field-hint">Only the first {result.issues.length} results are shown.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export function StatusPanel({
  report,
  canEdit,
  canReview,
  missingCount,
  onAction,
  onRenumber,
}: {
  report: EmsReportDetail;
  canEdit: boolean;
  canReview: boolean;
  missingCount: number;
  onAction: (action: EmsStatusAction, note: string) => Promise<boolean>;
  onRenumber: (reportNumber: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [number, setNumber] = useState(report.reportNumber);

  const run = async (action: EmsStatusAction) => {
    if (action === "submit" && missingCount > 0 && !window.confirm(`${missingCount} required item(s) are still empty. Submit for review anyway?`)) return;
    if (action === "return" && !note.trim() && !window.confirm("Return without a note telling the crew what to fix?")) return;
    setBusy(true);
    const ok = await onAction(action, note.trim());
    setBusy(false);
    if (ok) setNote("");
  };

  const status = report.status;
  const actions: { action: EmsStatusAction; label: string; primary?: boolean }[] = [];
  if (status === "Draft" && canEdit) actions.push({ action: "submit", label: "Submit for Review", primary: true });
  if (status === "In Review" && canReview) actions.push({ action: "return", label: "Return to Crew" });
  if ((status === "Draft" || status === "In Review") && canReview) actions.push({ action: "lock", label: "Approve and Lock", primary: status === "In Review" });
  if (status === "Locked" && canReview) actions.push({ action: "unlock", label: "Unlock" });

  return (
    <div className="ems-panel">
      <div className="ems-status-line">
        <span className={`neris-status-pill tone tone-${emsStatusTone(status)}`}>{status}</span>
        <span className="field-hint">
          {status === "Draft" ? "The crew is still working on this report." : null}
          {status === "In Review" ? "Waiting for a reviewer to approve or return it. The crew can still edit." : null}
          {status === "Locked" ? `Locked ${formatTimestamp24(report.lockedAt)} by ${report.lockedBy}. No one can edit until it is unlocked.` : null}
        </span>
      </div>
      {actions.length > 0 ? (
        <>
          <label className="ems-field">
            <span className="ems-field-label">Note (optional, saved as a comment)</span>
            <textarea rows={2} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="ems-summary-actions">
            {actions.map((entry) => (
              <button
                key={entry.action}
                type="button"
                className={`${entry.primary ? "primary-button" : "secondary-button"} compact-button`}
                disabled={busy}
                onClick={() => void run(entry.action)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="field-hint">{canReview ? "" : "Only a reviewer (admin) can approve, return, lock or unlock."}</p>
      )}
      {canReview ? (
        <div className="ems-renumber">
          <label className="ems-field">
            <span className="ems-field-label">Report Number (admin)</span>
            <input type="text" value={number} maxLength={30} disabled={status === "Locked"} onChange={(event) => setNumber(event.target.value.trim())} />
          </label>
          <button
            type="button"
            className="secondary-button compact-button"
            disabled={busy || status === "Locked" || !number || number === report.reportNumber}
            onClick={() => {
              setBusy(true);
              void onRenumber(number).finally(() => setBusy(false));
            }}
          >
            Change Number
          </button>
          <small className="field-hint">New reports use the format set in EMS Settings on the EMS Reports page.</small>
        </div>
      ) : null}
    </div>
  );
}

export function CommentsPanel({ reportId, refreshKey }: { reportId: string; refreshKey: string }) {
  const [comments, setComments] = useState<EmsComment[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void getEmsComments(reportId)
      .then((rows) => {
        if (active) setComments(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [reportId, refreshKey]);

  const add = async () => {
    setSaving(true);
    setError("");
    try {
      const comment = await addEmsComment(reportId, body.trim());
      setComments((previous) => [...previous, comment]);
      setBody("");
    } catch (addError) {
      setError(errorText(addError, "Could not add the comment."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ems-panel">
      {comments.length === 0 ? <p className="field-hint">No comments yet.</p> : null}
      <ul className="ems-comments">
        {comments.map((comment) => (
          <li key={comment.id}>
            <header>
              <strong>{comment.authorName}</strong> <span>{formatTimestamp24(comment.createdAt)}</span>
            </header>
            <p>{comment.body}</p>
          </li>
        ))}
      </ul>
      <label className="ems-field">
        <span className="ems-field-label">Add a comment</span>
        <textarea rows={2} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      {error ? <p className="field-error">{error}</p> : null}
      <div className="ems-summary-actions">
        <button type="button" className="primary-button compact-button" disabled={saving || !body.trim()} onClick={() => void add()}>
          {saving ? "Adding..." : "Add Comment"}
        </button>
      </div>
    </div>
  );
}

export function PrintPanel({ onPrint }: { onPrint: () => void }) {
  return (
    <div className="ems-panel ems-summary-row">
      <p className="field-hint">Prints the whole chart (every tab with values, vitals, treatments, narrative and signatures).</p>
      <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={onPrint}>
        <Printer size={14} aria-hidden="true" /> Print Chart
      </button>
    </div>
  );
}

function PrintTable({ head, rows }: { head: string[]; rows: string[][] }) {
  if (rows.length === 0) return null;
  return (
    <table className="ems-print-table">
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

const label = (key: string, value: unknown) => (asText(value as string) ? optionLabel(key, asText(value as string)) : "");

/** The printable chart. Hidden on screen; the page shows it only while printing. */
export function EmsPrintView({ report, payload, settings }: { report: EmsReportDetail; payload: EmsPayload; settings: EmsAgencySettings | null }) {
  const crew = [
    ...rowsOf(payload, CREW_GROUP).map((row) => [asText(row["eCrew.01"]), label("eCrew.02", row["eCrew.02"]), asList(row["eCrew.03"]).map((code) => optionLabel("eCrew.03", code)).join(", ")]),
    ...rowsOf(payload, NON_CREW_GROUP).map((row) => [asText(row["custom.nonCrewName"]), "Non crew member", asText(row["custom.nonCrewType"])]),
  ];
  const homeMeds = rowsOf(payload, HOME_MEDS_GROUP).map((row) => [asText(row["custom.medicationName"]), asText(row["eHistory.13"]), label("eHistory.14", row["eHistory.14"]), label("eHistory.15", row["eHistory.15"])]);
  const vitals = rowsOf(payload, VITALS_GROUP)
    .sort(byTime("eVitals.01"))
    .map((row) => [clockOf(row["eVitals.01"]), vitalSummary(row), label("eVitals.26", row["eVitals.26"])]);
  const meds = rowsOf(payload, MEDICATIONS_GROUP)
    .sort(byTime("eMedications.01"))
    .map((row) => [
      clockOf(row["eMedications.01"]),
      asText(row["custom.medicationName"]),
      `${asText(row["eMedications.05"])} ${label("eMedications.06", row["eMedications.06"])}`.trim(),
      label("eMedications.04", row["eMedications.04"]),
      label("eMedications.07", row["eMedications.07"]),
      asText(row["eMedications.09"]),
    ]);
  const procedures = rowsOf(payload, PROCEDURES_GROUP)
    .sort(byTime("eProcedures.01"))
    .map((row) => [
      clockOf(row["eProcedures.01"]),
      asText(row["custom.procedureName"]),
      asText(row["eProcedures.05"]),
      label("eProcedures.06", row["eProcedures.06"]),
      label("eProcedures.08", row["eProcedures.08"]),
      asText(row["eProcedures.09"]),
    ]);
  const signatures = rowsOf(payload, SIGNATURE_GROUP);
  const notAssessed = asList(payload[EXAM_NOT_ASSESSED]);
  const cpss = cincinnatiResult(payload);
  const race = raceScore(payload);

  return (
    <div className="ems-print-root" aria-hidden="true">
      <header className="ems-print-header">
        <div>
          <h1>{settings?.agencyName || "EMS Patient Care Report"}</h1>
          <p>DEMO – made-up patient data</p>
        </div>
        <div>
          <strong>EHR {report.reportNumber}</strong>
          <span>
            {report.status} · {formatDateKey(report.serviceDate)}
          </span>
          {asText(payload["eResponse.03"]) ? <span>Incident {asText(payload["eResponse.03"])}</span> : null}
        </div>
      </header>
      {EMS_SECTIONS.map((section) => {
        const blocks = section.groups
          .map((group) => {
            const values = (group.fields ?? [])
              .filter((field) => fieldApplies(group, field, payload))
              .map((field) => ({ label: fieldLabel(field), value: displayValue(field, payload[field.key]) }))
              .filter((entry) => entry.value);
            if (group.rowGroup) values.push(...rowGroupLines(group.rowGroup, rowsOf(payload, group.rowGroup.key)));
            if (group.exam) {
              const key = group.exam.key;
              const text = notAssessed.includes(key)
                ? "Not assessed"
                : asList(payload[key])
                    .map((code) => optionLabel(key, code, group.exam?.options ?? fieldOptions({ key })))
                    .join(", ");
              const location = group.exam.locationKey ? label(group.exam.locationKey, payload[group.exam.locationKey]) : "";
              if (text) values.push({ label: group.label, value: location ? `${text} (${location})` : text });
            }
            return { group, values };
          })
          .filter((block) => block.values.length > 0);
        const extra =
          section.id === "incident" ? (
            <PrintTable head={["Crew", "Level", "Role"]} rows={crew} />
          ) : section.id === "patient" ? (
            <PrintTable head={["Home Medication", "Dose", "Unit", "Route"]} rows={homeMeds} />
          ) : section.id === "vitals" ? (
            <PrintTable head={["Time", "Vitals", "AVPU"]} rows={vitals} />
          ) : section.id === "flowchart" ? (
            <>
              <PrintTable head={["Time", "Medication", "Dose", "Route", "Response", "Given By"]} rows={meds} />
              <PrintTable head={["Time", "Procedure", "Attempts", "Successful", "Response", "By"]} rows={procedures} />
            </>
          ) : section.id === "forms" && (cpss || race !== null) ? (
            <p>
              {cpss ? `Cincinnati Stroke Scale: ${cpss}. ` : ""}
              {race !== null ? `RACE score: ${race}/9.` : ""}
            </p>
          ) : section.id === "narrative" && asText(payload["eNarrative.01"]) ? (
            <div className="ems-print-narrative">{asText(payload["eNarrative.01"])}</div>
          ) : section.id === "signatures" && signatures.length > 0 ? (
            <div className="ems-print-signatures">
              {signatures.map((row) => (
                <div key={row.id}>
                  {asText(row["eOther.18"]) ? <img src={asText(row["eOther.18"])} alt="" /> : <div className="ems-print-unsigned">{label("eOther.15", row["eOther.15"])}</div>}
                  <span>
                    {[asText(row["eOther.21"]), asText(row["eOther.20"])].filter(Boolean).join(" ")} – {label("eOther.12", row["eOther.12"])}
                    {asText(row["eOther.19"]) ? ` – ${stampOf(row["eOther.19"])}` : ""}
                  </span>
                </div>
              ))}
            </div>
          ) : null;
        if (blocks.length === 0 && !extra) return null;
        return (
          <section key={section.id} className="ems-print-section">
            <h2>{section.label}</h2>
            {blocks.map(({ group, values }) => (
              <div key={group.id} className="ems-print-group">
                <h3>{group.label}</h3>
                <dl>
                  {values.map((entry) => (
                    <div key={entry.label}>
                      <dt>{entry.label}</dt>
                      <dd>{entry.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
            {extra}
          </section>
        );
      })}
      <footer className="ems-print-footer">Printed {formatTimestamp24(new Date().toISOString())}</footer>
    </div>
  );
}
