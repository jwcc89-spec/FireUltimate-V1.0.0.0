import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, Pencil, Play } from "lucide-react";
import type { ChecklistAnswer, ChecklistItem } from "../../api/checklists";
import {
  completeFireInspection,
  deleteFireInspection,
  getFireInspection,
  startFireInspection,
  statusTone,
  updateFireInspection,
  type InspectionDetail,
} from "../../api/fireInspections";
import { ItemInput } from "../checklists/ChecklistRun";
import { itemFlag } from "../checklists/checklistUtils";
import { errorText, formatDateKey, formatTimestamp24, normalizeTime24, todayKey } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";
import { scheduledText } from "./preventionUtils";
import { ScheduleInspectionDialog } from "./ScheduleInspectionDialog";

function shown(item: ChecklistItem, value: string): string {
  if (!value) return "—";
  if (value === "NA") return "N/A";
  if (item.type === "expiration" || item.type === "date") return formatDateKey(value) || value;
  return value;
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="property-readonly">
      <span>{label}</span>
      <div>{children === "" || children == null ? "—" : children}</div>
    </div>
  );
}

const propertyHref = (id: string) => `/fire-prevention/properties?property=${encodeURIComponent(id)}&tab=inspections`;

/** One inspection: details, Start, the checklist, Passed or Failed with an optional reinspection, and results. */
export function InspectionScreen({
  inspectionId,
  canManage,
  onBack,
  onOpen,
  onChanged,
}: {
  inspectionId: string;
  canManage: boolean;
  onBack: () => void;
  onOpen: (id: string) => void;
  onChanged: () => void;
}) {
  const [detail, setDetail] = useState<InspectionDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [answers, setAnswers] = useState<Record<string, ChecklistAnswer>>({});
  const [completedOn, setCompletedOn] = useState(todayKey());
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState<"" | "Passed" | "Failed">("");
  const [reinspectOn, setReinspectOn] = useState("");
  const [reinspectTime, setReinspectTime] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<"" | "cancel" | "delete">("");
  const { saving, error, run } = useDialogSave();

  const load = useCallback(
    () =>
      getFireInspection(inspectionId)
        .then((next) => {
          setDetail(next);
          setLoadError("");
        })
        .catch((failure) => setLoadError(errorText(failure, "Could not load the inspection."))),
    [inspectionId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const breadcrumb = (
    <div className="maintenance-breadcrumb">
      <button type="button" className="edit-display-link" onClick={onBack}>
        Inspections
      </button>
      <span>&gt; {detail?.inspectionNumber ?? "Inspection"}</span>
    </div>
  );

  if (loadError || !detail) {
    return (
      <section className="page-section">
        {breadcrumb}
        {loadError ? <p className="field-error">{loadError}</p> : <p className="field-hint">Loading...</p>}
      </section>
    );
  }

  const items = detail.sections.flatMap((section) => section.items);
  const isOpen = detail.status === "Scheduled" || detail.status === "In Progress";
  const filling = detail.status === "In Progress";
  const finished = ["Passed", "Failed", "Pending Reinspection"].includes(detail.status);
  const flagged = items.filter((item) => itemFlag(item, answers[item.id]?.value ?? "", completedOn)).length;
  const unanswered = items.filter((item) => item.required && !answers[item.id]?.value).length;
  const setAnswer = (itemId: string, patch: Partial<ChecklistAnswer>) =>
    setAnswers((current) => ({ ...current, [itemId]: { ...(current[itemId] ?? { value: "", note: "" }), ...patch } }));

  const uncheckedCount = items.filter((item) => item.type === "check" && !answers[item.id]?.value).length;
  const markUncheckedOk = () =>
    setAnswers((current) => {
      const next = { ...current };
      for (const item of items) {
        if (item.type === "check" && !next[item.id]?.value) next[item.id] = { note: next[item.id]?.note ?? "", value: "OK" };
      }
      return next;
    });

  const changed = () => {
    onChanged();
    void load();
  };

  const start = () =>
    void run(async () => {
      await startFireInspection(detail.id);
      changed();
    }, "Could not start the inspection.");

  const complete = () =>
    void run(async () => {
      if (!outcome) throw new Error("Pick Passed or Failed.");
      const result = await completeFireInspection(detail.id, {
        outcome,
        completedOn,
        notes,
        results: answers,
        reinspectOn: outcome === "Failed" ? reinspectOn : "",
        reinspectTime: outcome === "Failed" ? normalizeTime24(reinspectTime) || reinspectTime : "",
      });
      setDetail(result);
      onChanged();
    }, "Could not complete the inspection.");

  const cancelInspection = () => {
    if (confirm !== "cancel") {
      setConfirm("cancel");
      return;
    }
    void run(async () => {
      await updateFireInspection(detail.id, { status: "Cancelled" });
      setConfirm("");
      changed();
    }, "Could not cancel the inspection.");
  };

  const remove = () => {
    if (confirm !== "delete") {
      setConfirm("delete");
      return;
    }
    void run(async () => {
      await deleteFireInspection(detail.id);
      onChanged();
      onBack();
    }, "Could not delete the inspection.");
  };

  return (
    <section className="page-section preplan-screen">
      <div className="preplan-sticky">
        {breadcrumb}
        <article className="panel preplan-header">
          <div>
            <h2>
              {detail.inspectionNumber} · {detail.inspectionType || "Inspection"}
            </h2>
            <p>
              <Link to={propertyHref(detail.propertyId)}>{detail.propertyAddress}</Link>
              {detail.propertyName ? ` · ${detail.propertyName}` : ""}
            </p>
            <div className="property-tags">
              <span className={`tone ${statusTone(detail.status)}`}>{detail.status}</span>
              {detail.isReinspection ? <span className="tone tone-warning">REINSPECTION</span> : null}
              <span className="tone tone-neutral">{scheduledText(detail)}</span>
              {filling ? (
                <span className="field-hint">
                  {unanswered > 0 ? `${unanswered} required left` : "All required answered"}
                  {flagged > 0 ? ` · ${flagged} flagged` : ""}
                </span>
              ) : null}
            </div>
          </div>
          <div className="header-actions">
            {detail.status === "Scheduled" ? (
              <button type="button" className="primary-button compact-button maintenance-icon-button" disabled={saving} onClick={start}>
                <Play size={14} aria-hidden="true" /> Start Inspection
              </button>
            ) : null}
            {filling ? (
              <button type="button" className="primary-button compact-button maintenance-icon-button" disabled={saving} onClick={complete}>
                <ClipboardCheck size={14} aria-hidden="true" /> {saving ? "Saving..." : "Complete Inspection"}
              </button>
            ) : null}
            {canManage && isOpen ? (
              <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setEditing(true)}>
                <Pencil size={14} aria-hidden="true" /> Edit
              </button>
            ) : null}
            {canManage && isOpen ? (
              <button type="button" className="secondary-button compact-button" disabled={saving} onClick={cancelInspection}>
                {confirm === "cancel" ? "Click again to cancel it" : "Cancel Inspection"}
              </button>
            ) : null}
            {canManage ? (
              <button type="button" className="secondary-button compact-button" disabled={saving} onClick={remove}>
                {confirm === "delete" ? "Click again to delete" : "Delete"}
              </button>
            ) : null}
          </div>
        </article>
        {error ? <p className="field-error">{error}</p> : null}
      </div>

      {editing ? (
        <ScheduleInspectionDialog
          existing={detail}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            changed();
          }}
        />
      ) : null}

      <article className="panel">
        <div className="property-form-grid">
          <Info label="Received">{formatDateKey(detail.receivedOn)}</Info>
          <Info label="Scheduled">{scheduledText(detail)}</Info>
          <Info label="Lead Inspector">{detail.leadInspector}</Info>
          <Info label="Other Inspectors">{detail.otherInspectors.join(", ")}</Info>
          <Info label="District / Division">{[detail.district, detail.division].filter(Boolean).join(" / ")}</Info>
          <Info label="Station / Shift / Unit">{[detail.station, detail.shift, detail.unit].filter(Boolean).join(" / ")}</Info>
          <Info label="Template">{detail.templateName ? `${detail.templateName} (v${detail.templateVersion})` : "No checklist"}</Info>
          <Info label="Last Updated">{formatTimestamp24(detail.updatedAt)}</Info>
          <div className="property-readonly property-form-wide">
            <span>Complaint or Review Reason</span>
            <div className="property-notes">{detail.reason || "—"}</div>
          </div>
          {detail.reinspectionOfId ? (
            <p className="property-form-wide">
              Follow-up of an earlier inspection.{" "}
              <button type="button" className="edit-display-link" onClick={() => onOpen(detail.reinspectionOfId)}>
                Open the original
              </button>
            </p>
          ) : null}
          {detail.reinspectionId ? (
            <p className="property-form-wide">
              A reinspection is scheduled.{" "}
              <button type="button" className="edit-display-link" onClick={() => onOpen(detail.reinspectionId)}>
                Open the reinspection
              </button>
            </p>
          ) : null}
        </div>
      </article>

      {detail.status === "Scheduled" ? (
        <article className="panel">
          <p className="field-hint">Press Start Inspection when you arrive. Anyone in the department can complete it.</p>
        </article>
      ) : null}

      {filling && items.length > 0 ? (
        <article className="panel inspection-run-toolbar">
          <p className="field-hint">
            {unanswered === 0 ? "Every required item has an answer." : `${unanswered} required item(s) still need an answer.`}
          </p>
          <button
            type="button"
            className="secondary-button compact-button maintenance-icon-button"
            disabled={uncheckedCount === 0}
            onClick={markUncheckedOk}
          >
            <ClipboardCheck size={14} aria-hidden="true" /> Mark Unchecked as OK
          </button>
        </article>
      ) : null}

      {filling
        ? detail.sections.map((section) => (
            <article key={section.id} className="panel">
              <h3>{section.title}</h3>
              <div className="inspection-run-items">
                {section.items.map((item) => {
                  const answer = answers[item.id] ?? { value: "", note: "" };
                  const flag = itemFlag(item, answer.value, completedOn);
                  return (
                    <div key={item.id} className={flag ? "inspection-run-item inspection-run-flagged" : "inspection-run-item"}>
                      <span className="inspection-run-label">
                        {item.label}
                        {item.required ? <span className="required-mark"> *</span> : null}
                        {flag ? <span className="tone tone-critical">{flag}</span> : null}
                      </span>
                      <ItemInput item={item} value={answer.value} onChange={(value) => setAnswer(item.id, { value })} />
                      <input
                        type="text"
                        className="inspection-run-note"
                        placeholder={flag ? "What needs to be fixed" : "Note (optional)"}
                        value={answer.note}
                        onChange={(event) => setAnswer(item.id, { note: event.target.value })}
                      />
                    </div>
                  );
                })}
              </div>
            </article>
          ))
        : null}

      {filling ? (
        <article className="panel">
          <h3>Result</h3>
          <div className="property-form-grid">
            <label>
              Completed Date
              <input type="date" value={completedOn} onChange={(event) => setCompletedOn(event.target.value)} />
            </label>
            <div className="property-readonly">
              <span>Outcome *</span>
              <span className="inspection-outcome-buttons" role="radiogroup">
                {(["Passed", "Failed"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={outcome === value}
                    className={`inspection-outcome-button ${outcome === value ? "inspection-result-active" : ""} ${value === "Failed" ? "checklist-choice-fail" : ""}`}
                    onClick={() => setOutcome(value)}
                  >
                    {value}
                  </button>
                ))}
              </span>
              {flagged > 0 && outcome !== "Failed" ? <span className="field-hint">{flagged} item(s) flagged. Most inspections with flags fail.</span> : null}
            </div>
            {outcome === "Failed" ? (
              <>
                <label>
                  Reinspection Date (optional)
                  <input type="date" value={reinspectOn} onChange={(event) => setReinspectOn(event.target.value)} />
                </label>
                <label>
                  Reinspection Time (24-hour)
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="HH:MM"
                    value={reinspectTime}
                    onChange={(event) => setReinspectTime(event.target.value)}
                    onBlur={() => setReinspectTime(normalizeTime24(reinspectTime) || reinspectTime)}
                  />
                </label>
              </>
            ) : null}
            <label className="property-form-wide">
              Inspector Notes
              <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </div>
          {outcome === "Failed" ? (
            <p className="field-hint">With a reinspection date, this inspection shows Pending Reinspection and a new REINSPECTION is scheduled.</p>
          ) : null}
          <div className="header-actions">
            <button type="button" className="primary-button compact-button" disabled={saving} onClick={complete}>
              {saving ? "Saving..." : "Complete Inspection"}
            </button>
          </div>
        </article>
      ) : null}

      {finished ? (
        <>
          <article className="panel">
            <h3>Result</h3>
            <div className="property-form-grid">
              <Info label="Completed">{formatDateKey(detail.completedOn)}</Info>
              <Info label="Completed By">{detail.completedBy}</Info>
              <div className="property-readonly property-form-wide">
                <span>Inspector Notes</span>
                <div className="property-notes">{detail.notes || "—"}</div>
              </div>
            </div>
            {detail.flags.length > 0 ? (
              <ul className="inspection-flag-list">
                {detail.flags.map((flag) => (
                  <li key={flag.itemId}>
                    <span className="tone tone-critical">{flag.reason}</span> {flag.label}
                    {flag.note ? <span className="field-hint"> · {flag.note}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="field-hint">No items were flagged.</p>
            )}
          </article>
          {detail.sections.map((section) => (
            <article key={section.id} className="panel">
              <h3>{section.title}</h3>
              <table className="inspection-results-table">
                <tbody>
                  {section.items.map((item) => {
                    const answer = detail.results[item.id];
                    return (
                      <tr key={item.id} className={answer?.flag ? "inspection-run-flagged" : ""}>
                        <td>{item.label}</td>
                        <td>{shown(item, answer?.value ?? "")}</td>
                        <td className="field-hint">{answer?.note ?? ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </article>
          ))}
        </>
      ) : null}
    </section>
  );
}
