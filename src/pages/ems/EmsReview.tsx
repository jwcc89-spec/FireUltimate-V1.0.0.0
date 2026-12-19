import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight } from "lucide-react";
import {
  addEmsComment,
  checkEmsReportNemsis,
  emsStatusTone,
  getEmsComments,
  type EmsComment,
  type EmsReportDetail,
  type EmsStatusAction,
  type NemsisCheckResult,
  type NemsisIssue,
} from "../../api/ems";
import { EMS_SECTIONS, nemsisElement, rowGroupFieldKeys } from "../../ems/emsForm";
import type { MissingItem, TimeWarning } from "../../ems/emsClinical";
import { errorText, formatTimestamp24 } from "../maintenance/maintenanceUtils";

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
      if (group.custom === "assessments" && elementId.startsWith("eExam.")) return { sectionId: section.id, groupId: group.id };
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
  result,
  onResult,
  onJump,
}: {
  reportId: string;
  saveFirst: () => Promise<boolean>;
  /** Last Check or Lock attempt — kept on the chart so leaving this tab does not clear the list. */
  result: NemsisCheckResult | null;
  onResult: (next: NemsisCheckResult | null) => void;
  onJump: (sectionId: string, groupId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      if (!(await saveFirst())) return;
      onResult(await checkEmsReportNemsis(reportId));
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
        Builds this report's NEMSIS 3.5.1 file on the server and checks it against the national and Illinois rules. Nothing is sent or stored. Save
        happens first. Lock runs the same check. The list below stays while you move around the chart to fix things — it only refreshes when you Check
        again or click Lock.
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
            {!result.valid ? " Jump to each item, fix it, then Check again or Lock." : ""}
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

  return (
    <div className="ems-panel">
      <div className="ems-status-line">
        <span className={`neris-status-pill tone tone-${emsStatusTone(status)}`}>{status}</span>
        <span className="field-hint">
          {status === "Draft" ? "The crew is still working on this report." : null}
          {status === "In Review" ? "Waiting for a reviewer to approve or return it. The crew can still edit." : null}
          {status === "Info Needed" ? "Quality Management sent this chart back. The crew fixes what QM listed, then locks it again." : null}
          {status === "Locked" ? `Locked ${formatTimestamp24(report.lockedAt)} by ${report.lockedBy}. Only an admin can edit or unlock it (Lock button in the top bar).` : null}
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
        <p className="field-hint">
          {status === "Locked" ? "" : "When every required field is filled and the NEMSIS check has no errors, click Lock in the top bar."}
        </p>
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
