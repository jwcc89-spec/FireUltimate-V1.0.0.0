import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardCheck, Download, FileText, History, PackagePlus, Pill, Printer, Settings } from "lucide-react";
import {
  COUNT_FREQUENCIES,
  DEA_SCHEDULES,
  EMS_LEVELS,
  EVENT_TYPE_LABELS,
  MOVE_TYPES,
  TAG_COLORS,
  createDrug,
  drugLabel,
  emsLevelLabel,
  getBox,
  getDrugBoxes,
  getDrugs,
  getEvents,
  getLots,
  getOnHandReport,
  getOverview,
  getSettings,
  getSigners,
  previewCount,
  saveSettings,
  setDrugBox,
  submitCountOrExplain,
  submitEvent,
  updateDrug,
  updateLot,
  type BoxDetail,
  type BoxSummary,
  type ControlledDrug,
  type ControlledEvent,
  type ControlledLot,
  type ControlledSettings,
  type EventLineInput,
  type MoveType,
  type OnHandRow,
  type Overview,
  type SealTag,
  type SignInput,
  type Signer,
} from "../../api/controlled";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useTabParam } from "../../useTabParam";
import { useMyPermissions } from "../../useMyPermissions";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey, formatTimestamp24, isoToLocalParts, normalizeTime24, todayKey } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";

type Tab = "boxes" | "log" | "reports" | "setup";
type View =
  | { kind: "list" }
  | { kind: "count"; boxId: string }
  | { kind: "event"; boxId: string }
  | { kind: "correct"; event: ControlledEvent };

const TABS: { id: Tab; label: string; Icon: typeof Pill; permission: string }[] = [
  { id: "boxes", label: "Drug Boxes", Icon: Pill, permission: "page.controlledSubstances.view" },
  { id: "log", label: "Event Log", Icon: History, permission: "controlled.sign" },
  { id: "reports", label: "Reports", Icon: FileText, permission: "controlled.manage" },
  { id: "setup", label: "Setup", Icon: Settings, permission: "controlled.manage" },
];

const EMPTY_SIGN: SignInput = { pin: "", witnessUserId: "", witnessPin: "" };
const STATUS_TEXT: Record<BoxSummary["status"], { label: string; tone: string }> = {
  ok: { label: "Counted", tone: "tone tone-positive" },
  overdue: { label: "Count overdue", tone: "tone tone-critical" },
  never: { label: "Never counted", tone: "tone tone-warning" },
};

function tagText(tag: { color: string; number: string } | null | undefined) {
  if (!tag || (!tag.color && !tag.number)) return "None";
  return [tag.color ? tag.color[0].toUpperCase() + tag.color.slice(1) : "", tag.number].filter(Boolean).join(" ");
}

function TagSwatch({ color }: { color: string }) {
  return color ? <span className={`controlled-tag-swatch controlled-tag-${color}`} aria-hidden="true" /> : null;
}

function csvCell(value: unknown) {
  const raw = String(value ?? "");
  return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

function downloadCsv(filename: string, header: string[], rows: unknown[][]) {
  const body = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`${body}\n`], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Seal tag color buttons and, unless the department turned it off, the tag number. */
function SealTagFields({
  label,
  value,
  onChange,
  numberMode,
}: {
  label: string;
  value: SealTag;
  onChange: (tag: SealTag) => void;
  numberMode: ControlledSettings["tagNumberMode"];
}) {
  return (
    <fieldset className="controlled-tag-fields">
      <legend>
        {label}
        <span className="required-mark"> *</span>
      </legend>
      <div className="controlled-tag-colors" role="radiogroup" aria-label={`${label} color`}>
        {TAG_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={value.color === color}
            className={`controlled-tag-color controlled-tag-${color} ${value.color === color ? "is-selected" : ""}`}
            onClick={() => onChange({ ...value, color })}
          >
            {color[0].toUpperCase() + color.slice(1)}
          </button>
        ))}
      </div>
      {numberMode === "off" ? null : (
        <label>
          <span>
            Tag Number<span className="required-mark"> *</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={value.number}
            onChange={(event) => onChange({ ...value, number: event.target.value })}
          />
        </label>
      )}
    </fieldset>
  );
}

/** The signed-in member's PIN, then the second signer picked from the list and their PIN, on the same device. */
function SignFields({ value, onChange }: { value: SignInput; onChange: (next: SignInput) => void }) {
  const [signers, setSigners] = useState<Signer[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    getSigners()
      .then(setSigners)
      .catch((loadError) => setError(errorText(loadError, "Could not load signers.")));
  }, []);
  const pinInput = (field: "pin" | "witnessPin", label: string) => (
    <label>
      <span>
        {label}
        <span className="required-mark"> *</span>
      </span>
      <input
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={value[field]}
        onChange={(event) => onChange({ ...value, [field]: event.target.value.replace(/\D/g, "") })}
      />
    </label>
  );
  return (
    <article className="panel controlled-sign-panel">
      <h3>Two-Person Sign-Off</h3>
      <div className="department-edit-grid">
        {pinInput("pin", "Your PIN")}
        <label>
          <span>
            Second Signer<span className="required-mark"> *</span>
          </span>
          <select value={value.witnessUserId} onChange={(event) => onChange({ ...value, witnessUserId: event.target.value })}>
            <option value="">Pick a person</option>
            {signers.map((signer) => (
              <option key={signer.userId} value={signer.userId}>
                {signer.name}
                {signer.emsLevel ? ` (${emsLevelLabel(signer.emsLevel) || signer.emsLevel})` : ""}
              </option>
            ))}
          </select>
        </label>
        {pinInput("witnessPin", "Second Signer's PIN")}
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      <p className="field-hint">
        Each person enters the signing PIN they set in My Profile. Five wrong tries lock a PIN for 15 minutes. PINs are never saved on the record.
      </p>
    </article>
  );
}

function CountScreen({
  boxId,
  settings,
  onClose,
}: {
  boxId: string;
  settings: ControlledSettings;
  onClose: (message: string | null) => void;
}) {
  const [detail, setDetail] = useState<BoxDetail | null>(null);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [tag, setTag] = useState<SealTag>({ color: "", number: "" });
  const [notes, setNotes] = useState("");
  const [problems, setProblems] = useState<string[] | null>(null);
  const [explanations, setExplanations] = useState({ signer: "", witness: "" });
  const [sign, setSign] = useState<SignInput>(EMPTY_SIGN);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getBox(boxId)
      .then(setDetail)
      .catch((loadError) => setError(errorText(loadError, "Could not load the drug box.")));
  }, [boxId]);

  const toCount = (detail?.drugs ?? []).filter((drug) => drug.active || drug.onHand > 0);
  const input = { kitId: boxId, counts, tag, notes };

  const check = async () => {
    setError("");
    setSaving(true);
    try {
      const result = await previewCount(input);
      setProblems(result.problems);
    } catch (checkError) {
      setError(errorText(checkError, "Could not check the count."));
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      const result = await submitCountOrExplain({
        ...input,
        explanations: problems && problems.length > 0 ? explanations : undefined,
        signers: sign,
      });
      if ("explain" in result) {
        setProblems(result.explain);
        setError("This count does not match. Both signers must explain before signing.");
        return;
      }
      onClose(
        result.saved.flagged
          ? `Count ${result.saved.eventNumber} saved and flagged for review.`
          : `Count ${result.saved.eventNumber} saved. Everything matched.`,
      );
    } catch (submitError) {
      setError(errorText(submitError, "Could not save the count."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-section controlled-screen">
      <header className="page-header">
        <div>
          <h1>Count {detail?.box.name ?? "Drug Box"}</h1>
          <p>
            {detail?.box.locationRef ? `${detail.box.locationRef} · ` : ""}
            Last seal tag: <TagSwatch color={detail?.tag?.color ?? ""} /> {tagText(detail?.tag)}
            {detail?.lastCount ? ` · Last count ${formatTimestamp24(detail.lastCount.occurredAt)}` : " · Never counted"}
          </p>
        </div>
      </header>
      {!detail && !error ? <p className="field-hint">Loading...</p> : null}
      {detail ? (
        <>
          <article className="panel">
            <h3>What Is in the Box</h3>
            <p className="field-hint">Count each drug without looking at the expected number. The app compares it with the ledger.</p>
            <div className="controlled-count-list">
              {toCount.map((drug) => (
                <label key={drug.id} className="controlled-count-row">
                  <span>
                    <strong>{drugLabel(drug)}</strong>
                    <small>
                      Schedule {drug.deaSchedule} · {drug.unit}
                    </small>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={counts[drug.id] ?? ""}
                    onChange={(event) => {
                      setProblems(null);
                      setCounts({ ...counts, [drug.id]: event.target.value.replace(/[^0-9]/g, "") });
                    }}
                  />
                </label>
              ))}
              {toCount.length === 0 ? <p className="field-hint">No drugs are on the list. An admin can add them in Setup.</p> : null}
            </div>
          </article>
          <article className="panel">
            <SealTagFields
              label="Seal Tag on the Box Now"
              value={tag}
              numberMode={settings.tagNumberMode}
              onChange={(next) => {
                setProblems(null);
                setTag(next);
              }}
            />
            <label className="maintenance-textarea-label">
              Notes
              <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </article>
          {problems === null ? null : problems.length === 0 ? (
            <p className="tone tone-positive controlled-match">The count and seal tag match. Both signers can sign.</p>
          ) : (
            <article className="panel controlled-problems">
              <h3>Does Not Match</h3>
              <ul>
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              <p className="field-hint">Both signers explain what happened. The count is saved flagged and the people set up for discrepancy alerts are told.</p>
              <label className="maintenance-textarea-label">
                <span>
                  Your Explanation<span className="required-mark"> *</span>
                </span>
                <textarea rows={2} value={explanations.signer} onChange={(event) => setExplanations({ ...explanations, signer: event.target.value })} />
              </label>
              <label className="maintenance-textarea-label">
                <span>
                  Second Signer's Explanation<span className="required-mark"> *</span>
                </span>
                <textarea rows={2} value={explanations.witness} onChange={(event) => setExplanations({ ...explanations, witness: event.target.value })} />
              </label>
            </article>
          )}
          {problems === null ? null : <SignFields value={sign} onChange={setSign} />}
        </>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions controlled-actions">
        {problems === null ? (
          <button type="button" className="primary-button" disabled={saving || !detail} onClick={() => void check()}>
            {saving ? "Checking..." : "Check Count"}
          </button>
        ) : (
          <button type="button" className="primary-button" disabled={saving} onClick={() => void submit()}>
            {saving ? "Saving..." : "Sign and Save Count"}
          </button>
        )}
        <button type="button" className="secondary-button" onClick={() => onClose(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}

interface LineDraft {
  key: string;
  lotId: string;
  drugId: string;
  lotNumber: string;
  expiresOn: string;
  quantity: string;
}

const newLine = (): LineDraft => ({ key: Math.random().toString(36).slice(2), lotId: "", drugId: "", lotNumber: "", expiresOn: "", quantity: "1" });

function EventScreen({
  boxId,
  overview,
  onClose,
}: {
  boxId: string;
  overview: Overview;
  onClose: (message: string | null) => void;
}) {
  const settings = overview.settings;
  const now = isoToLocalParts(new Date().toISOString());
  const [eventType, setEventType] = useState<MoveType>("administer");
  const [kitId, setKitId] = useState(boxId);
  const [toKitId, setToKitId] = useState("");
  const [detail, setDetail] = useState<BoxDetail | null>(null);
  const [allLots, setAllLots] = useState<ControlledLot[]>([]);
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [date, setDate] = useState(now.date);
  const [time, setTime] = useState(now.time);
  const [tag, setTag] = useState<SealTag>({ color: "", number: "" });
  const [toTag, setToTag] = useState<SealTag>({ color: "", number: "" });
  const [reason, setReason] = useState("");
  const [incidentNumber, setIncidentNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [sign, setSign] = useState<SignInput>(EMPTY_SIGN);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!kitId) return;
    getBox(kitId)
      .then(setDetail)
      .catch((loadError) => setError(errorText(loadError, "Could not load the drug box.")));
  }, [kitId]);
  useEffect(() => {
    getLots()
      .then(setAllLots)
      .catch(() => setAllLots([]));
  }, []);

  const drugsById = useMemo(() => new Map(overview.drugs.map((drug) => [drug.id, drug])), [overview.drugs]);
  const boxLots = (detail?.drugs ?? []).flatMap((drug) => drug.lots.filter((lot) => lot.onHand > 0).map((lot) => ({ ...lot, drug })));
  const lotChoices =
    eventType === "restock"
      ? allLots.filter((lot) => lot.active).map((lot) => ({ value: lot.id, label: `${drugLabel(drugsById.get(lot.drugId))} · Lot ${lot.lotNumber} · Exp ${formatDateKey(lot.expiresOn)}` }))
      : boxLots.map((lot) => ({ value: lot.id, label: `${drugLabel(lot.drug)} · Lot ${lot.lotNumber} · ${lot.onHand} on hand · Exp ${formatDateKey(lot.expiresOn)}` }));
  const updateLine = (key: string, change: Partial<LineDraft>) => setLines(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));

  const submit = async () => {
    setError("");
    const cleanTime = normalizeTime24(time);
    if (!date || !cleanTime) return setError("Enter the date and a 24-hour time, for example 0930 or 1745.");
    const occurredAt = new Date(`${date}T${cleanTime}:00`).toISOString();
    const payloadLines: EventLineInput[] = lines.map((line) =>
      eventType === "receive"
        ? { drugId: line.drugId, lotNumber: line.lotNumber, expiresOn: line.expiresOn, quantity: line.quantity }
        : { lotId: line.lotId, quantity: line.quantity },
    );
    setSaving(true);
    try {
      const saved = await submitEvent({
        eventType,
        kitId,
        toKitId: eventType === "transfer" ? toKitId : undefined,
        occurredAt,
        tag,
        toTag: eventType === "transfer" ? toTag : undefined,
        lines: payloadLines,
        reason,
        incidentNumber,
        notes,
        signers: sign,
      });
      onClose(`${EVENT_TYPE_LABELS[eventType]} ${saved.eventNumber} saved.`);
    } catch (submitError) {
      setError(errorText(submitError, "Could not save the event."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-section controlled-screen">
      <header className="page-header">
        <div>
          <h1>Log a Controlled-Substance Event</h1>
          <p>Every event needs two signers. Mistakes are fixed later with a correction from the Event Log, never by editing.</p>
        </div>
      </header>
      <article className="panel">
        <div className="department-edit-grid">
          <label>
            <span>What Happened</span>
            <select
              value={eventType}
              onChange={(event) => {
                setEventType(event.target.value as MoveType);
                setLines([newLine()]);
              }}
            >
              {MOVE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {EVENT_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{eventType === "transfer" ? "From Box" : "Drug Box"}</span>
            <select
              value={kitId}
              onChange={(event) => {
                setKitId(event.target.value);
                setLines([newLine()]);
              }}
            >
              {overview.boxes.map((box) => (
                <option key={box.id} value={box.id}>
                  {box.name}
                  {box.locationRef ? ` (${box.locationRef})` : ""}
                </option>
              ))}
            </select>
          </label>
          {eventType === "transfer" ? (
            <label>
              <span>
                To Box<span className="required-mark"> *</span>
              </span>
              <select value={toKitId} onChange={(event) => setToKitId(event.target.value)}>
                <option value="">Pick a box</option>
                {overview.boxes
                  .filter((box) => box.id !== kitId)
                  .map((box) => (
                    <option key={box.id} value={box.id}>
                      {box.name}
                      {box.locationRef ? ` (${box.locationRef})` : ""}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}
          <label>
            <span>Date</span>
            <input type="date" value={date} max={todayKey()} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label>
            <span>Time (24-hour)</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="HH:MM"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              onBlur={() => setTime(normalizeTime24(time) || time)}
            />
          </label>
          {eventType === "administer" ? (
            <label>
              <span>Incident or Report Number</span>
              <input type="text" value={incidentNumber} onChange={(event) => setIncidentNumber(event.target.value)} />
            </label>
          ) : null}
        </div>
      </article>

      <article className="panel">
        <h3>Drugs</h3>
        {eventType !== "receive" && eventType !== "restock" && boxLots.length === 0 ? (
          <p className="field-hint">This box has nothing on hand to take out.</p>
        ) : null}
        <div className="controlled-lines">
          {lines.map((line) => (
            <div key={line.key} className="controlled-line">
              {eventType === "receive" ? (
                <>
                  <label>
                    <span>Drug</span>
                    <select value={line.drugId} onChange={(event) => updateLine(line.key, { drugId: event.target.value })}>
                      <option value="">Pick a drug</option>
                      {overview.drugs
                        .filter((drug) => drug.active)
                        .map((drug) => (
                          <option key={drug.id} value={drug.id}>
                            {drugLabel(drug)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    <span>Lot Number</span>
                    <input type="text" value={line.lotNumber} onChange={(event) => updateLine(line.key, { lotNumber: event.target.value })} />
                  </label>
                  <label>
                    <span>Expires</span>
                    <input type="date" value={line.expiresOn} onChange={(event) => updateLine(line.key, { expiresOn: event.target.value })} />
                  </label>
                </>
              ) : (
                <label className="controlled-line-lot">
                  <span>Lot</span>
                  <select value={line.lotId} onChange={(event) => updateLine(line.key, { lotId: event.target.value })}>
                    <option value="">Pick a lot</option>
                    {lotChoices.map((choice) => (
                      <option key={choice.value} value={choice.value}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                <span>Quantity</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={line.quantity}
                  onChange={(event) => updateLine(line.key, { quantity: event.target.value.replace(/[^0-9]/g, "") })}
                />
              </label>
              {lines.length > 1 ? (
                <button type="button" className="secondary-button compact-button" onClick={() => setLines(lines.filter((entry) => entry.key !== line.key))}>
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <button type="button" className="secondary-button compact-button" onClick={() => setLines([...lines, newLine()])}>
          Add Another Drug
        </button>
      </article>

      <article className="panel">
        <SealTagFields
          label={eventType === "transfer" ? "New Seal Tag on the From Box" : "New Seal Tag on the Box"}
          value={tag}
          numberMode={settings.tagNumberMode}
          onChange={setTag}
        />
        {eventType === "transfer" ? (
          <SealTagFields label="New Seal Tag on the To Box" value={toTag} numberMode={settings.tagNumberMode} onChange={setToTag} />
        ) : null}
        {eventType === "waste" || eventType === "dispose" ? (
          <label className="maintenance-textarea-label">
            <span>
              Reason<span className="required-mark"> *</span>
            </span>
            <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
        ) : null}
        <label className="maintenance-textarea-label">
          Notes
          <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <p className="field-hint">Do not enter patient names or other patient details here.</p>
      </article>

      <SignFields value={sign} onChange={setSign} />
      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions controlled-actions">
        <button type="button" className="primary-button" disabled={saving} onClick={() => void submit()}>
          {saving ? "Saving..." : "Sign and Save"}
        </button>
        <button type="button" className="secondary-button" onClick={() => onClose(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function CorrectionScreen({ event, onClose }: { event: ControlledEvent; onClose: (message: string | null) => void }) {
  const [reason, setReason] = useState("");
  const [sign, setSign] = useState<SignInput>(EMPTY_SIGN);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    setError("");
    setSaving(true);
    try {
      const saved = await submitEvent({ eventType: "correction", reversesEventId: event.id, reason, signers: sign });
      onClose(`Correction ${saved.eventNumber} saved. ${event.eventNumber} is reversed.`);
    } catch (submitError) {
      setError(errorText(submitError, "Could not save the correction."));
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="page-section controlled-screen">
      <header className="page-header">
        <div>
          <h1>Correct {event.eventNumber}</h1>
          <p>A correction adds a new entry that reverses every line of the original. The original stays on the record.</p>
        </div>
      </header>
      <EventDetail event={event} />
      <article className="panel">
        <label className="maintenance-textarea-label">
          <span>
            Why Is It Being Corrected<span className="required-mark"> *</span>
          </span>
          <textarea rows={3} value={reason} onChange={(change) => setReason(change.target.value)} />
        </label>
      </article>
      <SignFields value={sign} onChange={setSign} />
      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions controlled-actions">
        <button type="button" className="primary-button" disabled={saving} onClick={() => void submit()}>
          {saving ? "Saving..." : "Sign and Save Correction"}
        </button>
        <button type="button" className="secondary-button" onClick={() => onClose(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}

function EventDetail({ event }: { event: ControlledEvent }) {
  return (
    <article className="panel controlled-event-detail">
      <h3>
        {event.eventNumber} · {EVENT_TYPE_LABELS[event.eventType]}
        {event.flagged ? <span className="tone tone-critical"> Flagged</span> : null}
      </h3>
      <p>
        {formatTimestamp24(event.occurredAt)} · {event.kitName}
        {event.toKitName ? ` to ${event.toKitName}` : ""}
        {event.tagColor || event.tagNumber ? ` · Seal ${tagText({ color: event.tagColor, number: event.tagNumber })}` : ""}
        {event.toTagColor || event.toTagNumber ? ` · To-box seal ${tagText({ color: event.toTagColor, number: event.toTagNumber })}` : ""}
      </p>
      {event.reversesEventNumber ? <p>Reverses {event.reversesEventNumber}.</p> : null}
      {event.reversedByEventNumber ? <p className="tone tone-warning">Reversed by {event.reversedByEventNumber}.</p> : null}
      <table className="controlled-detail-table">
        <thead>
          <tr>
            <th>Box</th>
            <th>Drug</th>
            <th>Lot</th>
            {event.eventType === "count" ? (
              <>
                <th>Expected</th>
                <th>Counted</th>
              </>
            ) : (
              <th>Change</th>
            )}
          </tr>
        </thead>
        <tbody>
          {event.lines.map((line, index) => (
            <tr key={`${line.kitId}-${line.drugId}-${line.lotId ?? ""}-${index}`}>
              <td>{line.kitName}</td>
              <td>{line.drugName}</td>
              <td>{line.lotNumber || "—"}</td>
              {event.eventType === "count" ? (
                <>
                  <td>{line.expected}</td>
                  <td className={line.counted !== line.expected ? "tone-critical" : ""}>{line.counted}</td>
                </>
              ) : (
                <td>{line.quantity > 0 ? `+${line.quantity}` : line.quantity}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {event.problems.length > 0 ? (
        <ul className="controlled-problem-list">
          {event.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      ) : null}
      {event.explanations.map((entry) => (
        <p key={entry.userId}>
          <strong>{entry.signerName}:</strong> {entry.text}
        </p>
      ))}
      {event.incidentNumber ? <p>Incident or report: {event.incidentNumber}</p> : null}
      {event.reason ? <p>Reason: {event.reason}</p> : null}
      {event.notes ? <p>Notes: {event.notes}</p> : null}
      <p className="field-hint">
        Signed by{" "}
        {event.signatures
          .map((signature) => `${signature.signerName}${signature.emsLevel ? ` (${emsLevelLabel(signature.emsLevel) || signature.emsLevel})` : ""} at ${formatTimestamp24(signature.signedAt)}`)
          .join(" and ")}{" "}
        with PIN.
      </p>
    </article>
  );
}

function EventLog({ boxes, canSign, onCorrect }: { boxes: BoxSummary[]; canSign: boolean; onCorrect: (event: ControlledEvent) => void }) {
  const [filters, setFilters] = useState({ from: "", to: "", kitId: "", eventType: "" });
  const [events, setEvents] = useState<ControlledEvent[]>([]);
  const [selected, setSelected] = useState<ControlledEvent | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getEvents(filters)
      .then((rows) => {
        setEvents(rows);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load events.")));
  }, [filters]);
  const columns: ModuleTableColumn<ControlledEvent>[] = [
    { id: "number", label: "Number", width: 120, value: (row) => row.eventNumber, render: (row) => <strong>{row.eventNumber}</strong> },
    { id: "when", label: "Date and Time", width: 150, value: (row) => row.occurredAt, render: (row) => formatTimestamp24(row.occurredAt) },
    { id: "type", label: "Event", width: 140, value: (row) => EVENT_TYPE_LABELS[row.eventType], render: (row) => EVENT_TYPE_LABELS[row.eventType] },
    { id: "box", label: "Box", width: 170, value: (row) => row.kitName, render: (row) => (row.toKitName ? `${row.kitName} to ${row.toKitName}` : row.kitName) },
    {
      id: "drugs",
      label: "Drugs",
      width: 240,
      value: (row) => row.lines.map((line) => line.drugName).join(", "),
      render: (row) => [...new Set(row.lines.map((line) => line.drugName))].join(", "),
    },
    { id: "signers", label: "Signers", width: 200, value: (row) => row.signatures.map((entry) => entry.signerName).join(", "), render: (row) => row.signatures.map((entry) => entry.signerName).join(", ") },
    {
      id: "status",
      label: "Status",
      width: 130,
      value: (row) => (row.flagged ? "Flagged" : row.reversedByEventNumber ? "Reversed" : ""),
      render: (row) =>
        row.flagged ? <span className="tone tone-critical">Flagged</span> : row.reversedByEventNumber ? <span className="tone tone-neutral">Reversed</span> : "—",
    },
  ];
  const exportCsv = () =>
    downloadCsv(
      `controlled-events-${todayKey()}.csv`,
      ["Number", "Date and Time", "Event", "Box", "To Box", "Drug", "Lot", "Change", "Expected", "Counted", "Seal Tag", "Flagged", "Signers", "Reason", "Notes"],
      events.flatMap((event) =>
        (event.lines.length ? event.lines : [null]).map((line) => [
          event.eventNumber,
          formatTimestamp24(event.occurredAt),
          EVENT_TYPE_LABELS[event.eventType],
          line?.kitName ?? event.kitName,
          event.toKitName,
          line?.drugName ?? "",
          line?.lotNumber ?? "",
          line && event.eventType !== "count" ? line.quantity : "",
          line?.expected ?? "",
          line?.counted ?? "",
          tagText({ color: event.tagColor, number: event.tagNumber }),
          event.flagged ? "Yes" : "",
          event.signatures.map((entry) => entry.signerName).join(" / "),
          event.reason,
          event.notes,
        ]),
      ),
    );
  const filterBar = (
    <>
      <label className="controlled-filter">
        From
        <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
      </label>
      <label className="controlled-filter">
        To
        <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
      </label>
      <select aria-label="Box" value={filters.kitId} onChange={(event) => setFilters({ ...filters, kitId: event.target.value })}>
        <option value="">All boxes</option>
        {boxes.map((box) => (
          <option key={box.id} value={box.id}>
            {box.name}
          </option>
        ))}
      </select>
      <select aria-label="Event type" value={filters.eventType} onChange={(event) => setFilters({ ...filters, eventType: event.target.value })}>
        <option value="">All events</option>
        {Object.entries(EVENT_TYPE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={exportCsv}>
        <Download size={14} aria-hidden="true" /> Export CSV
      </button>
    </>
  );
  return (
    <>
      {error ? <p className="field-error">{error}</p> : null}
      <article className="panel">
        <ModuleTable
          tableId="controlled-events"
          toolbarStart={filterBar}
          columns={columns}
          rows={events}
          rowKey={(row) => row.id}
          onRowClick={setSelected}
          emptyText="No events match these filters."
        />
      </article>
      {selected ? (
        <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label={selected.eventNumber}>
          <div className="schedule-notice maintenance-dialog controlled-dialog">
            <EventDetail event={selected} />
            <div className="header-actions">
              {canSign && selected.eventType !== "count" && selected.eventType !== "correction" && !selected.reversedByEventNumber ? (
                <button
                  type="button"
                  className="primary-button compact-button"
                  onClick={() => {
                    onCorrect(selected);
                    setSelected(null);
                  }}
                >
                  Correct This Event
                </button>
              ) : null}
              <button type="button" className="secondary-button compact-button" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Reports() {
  const [rows, setRows] = useState<OnHandRow[]>([]);
  const [warningDays, setWarningDays] = useState(30);
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    getOnHandReport()
      .then((report) => {
        setRows(report.rows);
        setWarningDays(report.warningDays);
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load the report.")));
  }, []);
  const shown = expiringOnly ? rows.filter((row) => row.expiry !== "ok") : rows;
  const expiryText = (row: OnHandRow) => (row.expiry === "expired" ? "Expired" : row.expiry === "soon" ? `Within ${warningDays} days` : "OK");
  const columns: ModuleTableColumn<OnHandRow>[] = [
    { id: "box", label: "Box", width: 170, value: (row) => row.kitName, render: (row) => <strong>{row.kitName}</strong> },
    { id: "location", label: "Location", width: 120, value: (row) => row.locationRef, render: (row) => row.locationRef || "—" },
    { id: "drug", label: "Drug", width: 220, value: (row) => row.drugName, render: (row) => row.drugName },
    { id: "schedule", label: "Schedule", width: 90, value: (row) => row.deaSchedule, render: (row) => row.deaSchedule },
    { id: "lot", label: "Lot", width: 130, value: (row) => row.lotNumber, render: (row) => row.lotNumber },
    { id: "expires", label: "Expires", width: 120, value: (row) => row.expiresOn, render: (row) => formatDateKey(row.expiresOn) },
    { id: "onHand", label: "On Hand", width: 90, value: (row) => row.onHand, render: (row) => row.onHand },
    {
      id: "expiry",
      label: "Expiration",
      width: 140,
      value: (row) => expiryText(row),
      render: (row) => (
        <span className={row.expiry === "expired" ? "tone tone-critical" : row.expiry === "soon" ? "tone tone-warning" : "tone tone-positive"}>{expiryText(row)}</span>
      ),
    },
  ];
  const exportCsv = () =>
    downloadCsv(
      `controlled-on-hand-${todayKey()}.csv`,
      ["Box", "Location", "Drug", "Schedule", "Lot", "Expires", "On Hand", "Expiration"],
      shown.map((row) => [row.kitName, row.locationRef, row.drugName, row.deaSchedule, row.lotNumber, formatDateKey(row.expiresOn), row.onHand, expiryText(row)]),
    );
  return (
    <>
      {error ? <p className="field-error">{error}</p> : null}
      <article className="panel controlled-report">
        <h3>On Hand by Box and Lot</h3>
        <p className="field-hint">Added up from every signed event. Printed {formatTimestamp24(new Date().toISOString())}.</p>
        <ModuleTable
          tableId="controlled-on-hand"
          toolbarStart={
            <>
              <button
                type="button"
                className={`secondary-button compact-button ${expiringOnly ? "department-toggle-active" : ""}`}
                onClick={() => setExpiringOnly(!expiringOnly)}
              >
                Expiring or Expired Only
              </button>
              <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={exportCsv}>
                <Download size={14} aria-hidden="true" /> Export CSV
              </button>
              <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => window.print()}>
                <Printer size={14} aria-hidden="true" /> Print
              </button>
            </>
          }
          columns={columns}
          rows={shown}
          rowKey={(row) => `${row.kitId}-${row.lotId}`}
          emptyText={expiringOnly ? "Nothing is expiring soon." : "No controlled drugs are on hand."}
        />
      </article>
      <p className="field-hint">The full event log by date, box or person is on the Event Log tab, with its own CSV export.</p>
    </>
  );
}

const EMPTY_DRUG: Omit<ControlledDrug, "id"> & { id: string | null } = {
  id: null,
  name: "",
  concentration: "",
  unit: "vial",
  deaSchedule: "II",
  active: true,
  sortOrder: 0,
};

function Setup({ onChanged }: { onChanged: () => void }) {
  const [settings, setSettings] = useState<ControlledSettings | null>(null);
  const [drugs, setDrugs] = useState<ControlledDrug[]>([]);
  const [lots, setLots] = useState<ControlledLot[]>([]);
  const [kits, setKits] = useState<Awaited<ReturnType<typeof getDrugBoxes>>>([]);
  const [drugDraft, setDrugDraft] = useState<typeof EMPTY_DRUG | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dialog = useDialogSave();

  const [reloadKey, setReloadKey] = useState(0);
  const load = () => setReloadKey((key) => key + 1);
  useEffect(() => {
    Promise.all([getSettings(), getDrugs(), getLots(), getDrugBoxes()])
      .then(([nextSettings, nextDrugs, nextLots, nextKits]) => {
        setSettings(nextSettings);
        setDrugs(nextDrugs);
        setLots(nextLots);
        setKits(nextKits);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load setup.")));
  }, [reloadKey]);

  const act = async (work: () => Promise<unknown>, done: string, fallback: string) => {
    setMessage("");
    setError("");
    try {
      await work();
      setMessage(done);
      load();
      onChanged();
    } catch (actError) {
      setError(errorText(actError, fallback));
    }
  };

  const saveDrug = async () => {
    if (!drugDraft) return;
    const { id, ...input } = drugDraft;
    const ok = await dialog.run(async () => {
      if (id) await updateDrug(id, input);
      else await createDrug(input);
    }, "Could not save the drug.");
    if (ok) {
      setDrugDraft(null);
      load();
      onChanged();
    }
  };

  const drugsById = new Map(drugs.map((drug) => [drug.id, drug]));
  const drugColumns: ModuleTableColumn<ControlledDrug>[] = [
    { id: "name", label: "Drug", width: 200, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    { id: "concentration", label: "Concentration", width: 140, value: (row) => row.concentration, render: (row) => row.concentration || "—" },
    { id: "unit", label: "Counted As", width: 110, value: (row) => row.unit, render: (row) => row.unit },
    { id: "schedule", label: "Schedule", width: 90, value: (row) => row.deaSchedule, render: (row) => row.deaSchedule },
    { id: "order", label: "Order", width: 80, value: (row) => row.sortOrder, render: (row) => row.sortOrder },
    {
      id: "status",
      label: "Status",
      width: 100,
      value: (row) => (row.active ? "In use" : "Off"),
      render: (row) => <span className={row.active ? "tone tone-positive" : "tone tone-neutral"}>{row.active ? "In use" : "Off"}</span>,
    },
  ];
  const lotColumns: ModuleTableColumn<ControlledLot>[] = [
    { id: "drug", label: "Drug", width: 220, value: (row) => drugLabel(drugsById.get(row.drugId)), render: (row) => drugLabel(drugsById.get(row.drugId)) },
    { id: "lot", label: "Lot", width: 140, value: (row) => row.lotNumber, render: (row) => <strong>{row.lotNumber}</strong> },
    { id: "expires", label: "Expires", width: 120, value: (row) => row.expiresOn, render: (row) => formatDateKey(row.expiresOn) },
    {
      id: "active",
      label: "In Use",
      width: 110,
      value: (row) => (row.active ? "Yes" : "No"),
      render: (row) => (
        <input
          type="checkbox"
          aria-label={`Lot ${row.lotNumber} in use`}
          checked={row.active}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => void act(() => updateLot(row.id, { active: event.target.checked }), "Lot saved.", "Could not save the lot.")}
        />
      ),
    },
  ];

  return (
    <>
      {message ? <p className="tone tone-positive">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {settings ? (
        <article className="panel">
          <h3>Rules</h3>
          <div className="department-edit-grid">
            <label>
              <span>Count Each Drug Box</span>
              <select value={settings.countFrequency} onChange={(event) => setSettings({ ...settings, countFrequency: event.target.value as ControlledSettings["countFrequency"] })}>
                {COUNT_FREQUENCIES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Seal Tag Number</span>
              <select value={settings.tagNumberMode} onChange={(event) => setSettings({ ...settings, tagNumberMode: event.target.value as ControlledSettings["tagNumberMode"] })}>
                <option value="required">Required</option>
                <option value="off">Not recorded (color only)</option>
              </select>
            </label>
            <label>
              <span>Warn About Expirations (days ahead)</span>
              <input
                type="number"
                min={0}
                max={365}
                value={settings.expirationWarningDays}
                onChange={(event) => setSettings({ ...settings, expirationWarningDays: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
              />
            </label>
          </div>
          <fieldset className="controlled-levels">
            <legend>EMS Levels Allowed to Sign</legend>
            <p className="field-hint">Leave all unticked to let anyone with the Sign controlled-substance counts permission sign. The level comes from each person's personnel record.</p>
            <div className="controlled-level-grid">
              {EMS_LEVELS.map((level) => (
                <label key={level.value} className="checklist-builder-check">
                  <input
                    type="checkbox"
                    checked={settings.signerLevels.includes(level.value)}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        signerLevels: event.target.checked
                          ? [...settings.signerLevels, level.value]
                          : settings.signerLevels.filter((code) => code !== level.value),
                      })
                    }
                  />
                  {level.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="header-actions">
            <button type="button" className="primary-button compact-button" onClick={() => void act(() => saveSettings(settings), "Rules saved.", "Could not save the rules.")}>
              Save Rules
            </button>
          </div>
        </article>
      ) : null}

      <article className="panel">
        <h3>Drug List</h3>
        <ModuleTable
          tableId="controlled-drugs"
          toolbarStart={
            <button
              type="button"
              className="primary-button compact-button maintenance-icon-button"
              onClick={() => {
                dialog.setError("");
                setDrugDraft({ ...EMPTY_DRUG, sortOrder: drugs.length });
              }}
            >
              <PackagePlus size={14} aria-hidden="true" /> Add Drug
            </button>
          }
          columns={drugColumns}
          rows={drugs}
          rowKey={(row) => row.id}
          onRowClick={(row) => {
            dialog.setError("");
            setDrugDraft({ ...row });
          }}
          emptyText="No drugs yet."
        />
        <p className="field-hint">A drug that has been used is turned off, never deleted, so old records still show it.</p>
      </article>

      <article className="panel">
        <h3>Drug Boxes</h3>
        <p className="field-hint">Tick the kits that hold controlled drugs. Add kits on Assets &gt; Kits. A box still holding drugs cannot be unticked.</p>
        <ul className="controlled-box-picks">
          {kits.map((kit) => (
            <li key={kit.id}>
              <label className="checklist-builder-check">
                <input
                  type="checkbox"
                  checked={kit.drugBox}
                  onChange={(event) =>
                    void act(() => setDrugBox(kit.id, event.target.checked), event.target.checked ? `${kit.name} is now a drug box.` : `${kit.name} is no longer a drug box.`, "Could not save the kit.")
                  }
                />
                {kit.name}
                {kit.locationRef ? ` (${kit.locationRef})` : ""}
              </label>
            </li>
          ))}
          {kits.length === 0 ? <li className="field-hint">No kits yet. Add them on Assets &gt; Kits.</li> : null}
        </ul>
      </article>

      <article className="panel">
        <h3>Lots</h3>
        <p className="field-hint">Lots are added when drugs are received. Untick a lot to stop it being restocked.</p>
        <ModuleTable tableId="controlled-lots" columns={lotColumns} rows={lots} rowKey={(row) => row.id} emptyText="No lots yet." />
      </article>

      {drugDraft ? (
        <EditDialog
          title={drugDraft.id ? "Edit Drug" : "Add Drug"}
          error={dialog.error}
          saving={dialog.saving}
          onSave={() => void saveDrug()}
          onCancel={() => setDrugDraft(null)}
        >
          <label>
            <span>
              Drug Name<span className="required-mark"> *</span>
            </span>
            <input type="text" value={drugDraft.name} onChange={(event) => setDrugDraft({ ...drugDraft, name: event.target.value })} />
          </label>
          <label>
            <span>Concentration</span>
            <input
              type="text"
              placeholder="For example 50 mcg/mL"
              value={drugDraft.concentration}
              onChange={(event) => setDrugDraft({ ...drugDraft, concentration: event.target.value })}
            />
          </label>
          <label>
            <span>Counted As</span>
            <input type="text" placeholder="vial, ampule, syringe" value={drugDraft.unit} onChange={(event) => setDrugDraft({ ...drugDraft, unit: event.target.value })} />
          </label>
          <label>
            <span>DEA Schedule</span>
            <select value={drugDraft.deaSchedule} onChange={(event) => setDrugDraft({ ...drugDraft, deaSchedule: event.target.value })}>
              {DEA_SCHEDULES.map((schedule) => (
                <option key={schedule} value={schedule}>
                  {schedule}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Order on the Count Screen</span>
            <input
              type="number"
              min={0}
              value={drugDraft.sortOrder}
              onChange={(event) => setDrugDraft({ ...drugDraft, sortOrder: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
            />
          </label>
          <label className="checklist-builder-check">
            <input type="checkbox" checked={drugDraft.active} onChange={(event) => setDrugDraft({ ...drugDraft, active: event.target.checked })} />
            In use
          </label>
        </EditDialog>
      ) : null}
    </>
  );
}

export function ControlledSubstancesPage() {
  const grants = useMyPermissions();
  const canSign = grants?.["controlled.sign"] === true;
  const visibleTabs = TABS.filter((entry) => grants?.[entry.permission] === true);
  const [tab, setTab] = useState<Tab>("boxes");
  useTabParam(
    visibleTabs.map((entry) => entry.id),
    setTab,
  );
  const [view, setView] = useState<View>({ kind: "list" });
  const [overview, setOverview] = useState<Overview | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((key) => key + 1), []);
  useEffect(() => {
    getOverview()
      .then((next) => {
        setOverview(next);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load controlled substances.")));
  }, [reloadKey]);

  const closeView = (done: string | null) => {
    setView({ kind: "list" });
    if (done) {
      setMessage(done);
      load();
    }
  };

  if (overview && view.kind === "count") return <CountScreen boxId={view.boxId} settings={overview.settings} onClose={closeView} />;
  if (overview && view.kind === "event") return <EventScreen boxId={view.boxId} overview={overview} onClose={closeView} />;
  if (view.kind === "correct") return <CorrectionScreen event={view.event} onClose={closeView} />;

  const drugsById = new Map((overview?.drugs ?? []).map((drug) => [drug.id, drug]));

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Controlled Substances</h1>
          <p>Drug-box counts and every drug movement, each signed by two people with their PINs. Records are never edited; mistakes get a correction.</p>
        </div>
      </header>
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="Controlled substance sections">
        {visibleTabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`secondary-button compact-button ${tab === id ? "department-toggle-active" : ""}`}
            onClick={() => setTab(id)}
          >
            <Icon size={14} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
      {message ? <p className="tone tone-positive controlled-message">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {!overview && !error ? <p className="field-hint">Loading...</p> : null}

      {overview && tab === "boxes" ? (
        <div className="controlled-box-grid">
          {overview.boxes.map((box) => {
            const status = STATUS_TEXT[box.status];
            const held = Object.entries(box.onHand).filter(([, quantity]) => quantity !== 0);
            return (
              <article key={box.id} className="panel controlled-box-card">
                <header>
                  <h3>{box.name}</h3>
                  <span className={status.tone}>{status.label}</span>
                </header>
                <p className="field-hint">
                  {box.locationRef || "No location"} ·{" "}
                  {box.lastCount ? `Last count ${formatTimestamp24(box.lastCount.occurredAt)}` : "No counts yet"}
                  {box.lastCount?.flagged ? " (flagged)" : ""}
                </p>
                <p>
                  Seal: <TagSwatch color={box.tag?.color ?? ""} /> {tagText(box.tag)}
                </p>
                <ul className="controlled-on-hand">
                  {held.map(([drugId, quantity]) => (
                    <li key={drugId}>
                      {drugLabel(drugsById.get(drugId))}: <strong>{quantity}</strong>
                    </li>
                  ))}
                  {held.length === 0 ? <li className="field-hint">Empty</li> : null}
                </ul>
                {box.expiringLots > 0 ? (
                  <p className="tone tone-warning">
                    {box.expiringLots} {box.expiringLots === 1 ? "lot expires" : "lots expire"} within {overview.settings.expirationWarningDays} days
                  </p>
                ) : null}
                {canSign ? (
                  <div className="header-actions">
                    <button type="button" className="primary-button maintenance-icon-button" onClick={() => setView({ kind: "count", boxId: box.id })}>
                      <ClipboardCheck size={15} aria-hidden="true" /> Count
                    </button>
                    <button type="button" className="secondary-button maintenance-icon-button" onClick={() => setView({ kind: "event", boxId: box.id })}>
                      <PackagePlus size={15} aria-hidden="true" /> Log Event
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
          {overview.boxes.length === 0 ? (
            <p className="field-hint">No drug boxes yet. An admin ticks which kits are drug boxes in Setup.</p>
          ) : null}
        </div>
      ) : null}
      {overview && tab === "log" ? (
        <EventLog boxes={overview.boxes} canSign={canSign} onCorrect={(event) => setView({ kind: "correct", event })} />
      ) : null}
      {tab === "reports" ? <Reports /> : null}
      {tab === "setup" ? <Setup onChanged={load} /> : null}
    </section>
  );
}
