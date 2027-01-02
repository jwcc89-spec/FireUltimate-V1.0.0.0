import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ClipboardCheck, Plus, Trash2 } from "lucide-react";
import {
  DEFAULT_INSPECTION_HEADER,
  DEFAULT_RIG_CHECK_HEADER,
  INSPECTION_ISSUE_RESULTS,
  INSPECTION_READING_KEYS,
  INSPECTION_RESULTS,
  createInspection,
  getInspection,
  getInspectionTemplate,
  getInspectionTemplates,
  getInspections,
  getOpenDeficiencies,
  getUnitEquipment,
  getUnitInventory,
  getUnitKits,
  isScoredItem,
  updateInspection,
  type InspectionDetail,
  type InspectionDetails,
  type InspectionItem,
  type InspectionItemResult,
  type InspectionKind,
  type InspectionReadingKey,
  type InspectionResult,
  type InspectionSection,
  type InspectionSummary,
  type InspectionTemplate,
  type OpenDeficiency,
  type RepairMadeOrder,
  type RepairNeededOrder,
} from "../../api/inspections";
import {
  MAINTENANCE_LABOR_TYPES,
  MAINTENANCE_PRIORITIES,
  getApparatusStatus,
  getMaintenanceRecords,
  getMaintenanceTypes,
  getParts,
  getPmSchedules,
  getVendors,
  type MaintenanceAttachment,
  type MaintenanceCostLine,
  type MaintenanceReadings,
  type MaintenanceRecordSummary,
  type MaintenanceType,
  type Part,
  type PmSchedule,
  type Vendor,
} from "../../api/maintenance";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { fullNameForUsername, useModuleLookups } from "../../moduleLookups";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { useMyPermissions } from "../../useMyPermissions";
import { errorText, formatDateKey, formatMoney, formatReading, formatTimestamp24, isOilChangeType, partLabel, readFileAsDataUrl, toOptions, todayKey } from "./maintenanceUtils";
import { TAG_COLORS } from "../../api/controlled";
import { AccessGate } from "../../access/AccessGate";
import { ApparatusTemplateEditor } from "./ApparatusTemplateEditor";

type ReadingNumbers = Partial<Record<InspectionReadingKey, number | null>>;

/** Words that change between Apparatus Inspections and Daily Rig Checks. */
const KIND_TEXT: Record<
  InspectionKind,
  { page: string; noun: string; plural: string; date: string; number: string; tableId: string; intro: string }
> = {
  inspection: {
    page: "Apparatus Inspections",
    noun: "Inspection",
    plural: "Inspections",
    date: "Inspection Date",
    number: "Inspection #",
    tableId: "apparatus-inspections",
    intro:
      "Completed inspections, newest first. Use Save on the bay iPad to finish later on a computer. Repair Needed and Repair Made results file a work order for the unit when the inspection is submitted.",
  },
  rigCheck: {
    page: "Daily Rig Checks",
    noun: "Rig Check",
    plural: "Rig Checks",
    date: "Check Date",
    number: "Check #",
    tableId: "daily-rig-checks",
    intro:
      "Daily rig checks, newest first, separate from apparatus inspections. A failing level or choice, a short kit count, or an expired kit item files a work order for the unit when the check is submitted.",
  },
};

const MAINTENANCE_PATH = "/maintenance/logs";
const EQUIPMENT_MAINTENANCE_PATH = "/maintenance/equipment";
const EQUIPMENT_SECTION_ID = "special";

function recordLink(recordId: string, equipment: boolean): string {
  return `${equipment ? EQUIPMENT_MAINTENANCE_PATH : MAINTENANCE_PATH}?record=${encodeURIComponent(recordId)}`;
}

/** Adds the unit's Equipment List items to the Special Equipment section, as the server does on save. */
function withEquipment(sections: InspectionSection[], equipment: InspectionItem[]): InspectionSection[] {
  if (equipment.length === 0) return sections;
  if (!sections.some((section) => section.id === EQUIPMENT_SECTION_ID)) {
    return [...sections, { id: EQUIPMENT_SECTION_ID, title: "Special Equipment", items: equipment }];
  }
  return sections.map((section) =>
    section.id === EQUIPMENT_SECTION_ID ? { ...section, items: [...section.items, ...equipment] } : section,
  );
}

type View =
  | { kind: "list" }
  | { kind: "new" }
  | { kind: "edit"; id: string }
  | { kind: "report"; id: string }
  | { kind: "templates" }
  | { kind: "template"; template: InspectionTemplate | null; copyOf: InspectionTemplate | null };

function readView(): View {
  const params = new URLSearchParams(window.location.search);
  if (params.get("templates") === "1") return { kind: "templates" };
  const report = params.get("report");
  if (report) return { kind: "report", id: report };
  const edit = params.get("edit");
  if (edit) return { kind: "edit", id: edit };
  if (params.get("new") === "1") return { kind: "new" };
  return { kind: "list" };
}

function emptyDetails(): InspectionDetails {
  return {
    officer: "",
    station: "",
    vehicleMake: "",
    readings: { mileage: null, engineHours: null, pumpHours: null, generatorHours: null, aerialHours: null },
    lastServiceMileage: null,
    lastServiceEngineHours: null,
    comments: "",
  };
}

/**
 * The result for a choice or kit item, as the server scores it: a failing choice, a count under par, or an
 * expiration before the check date is Repair Needed (X). Returns null when nothing is answered yet.
 */
function scoreEntry(item: InspectionItem, entry: Partial<InspectionItemResult>, completedOn: string): InspectionItemResult | null {
  const base = { note: entry.note ?? "", recordId: entry.recordId ?? "", ...(entry.workOrder ? { workOrder: entry.workOrder } : {}) };
  if (item.type === "kitSeal") {
    const seal = { note: entry.note ?? "", recordId: "", noWorkOrder: true };
    if (entry.sealMissing) return { result: "X", sealMissing: true, sealColor: "", sealNumber: "", flags: ["Seal missing or broken"], ...seal };
    const sealColor = entry.sealColor ?? "";
    const sealNumber = item.numberMode === "off" ? "" : (entry.sealNumber ?? "").trim();
    if (!sealColor || (item.numberMode !== "off" && !sealNumber)) return null;
    return { result: "OK", sealMissing: false, sealColor, sealNumber, flags: [], ...seal };
  }
  if (entry.result === "NA") return { result: "NA", ...base };
  if (item.type === "level" || item.type === "select") {
    const value = entry.value && (item.options ?? []).includes(entry.value) ? entry.value : "";
    if (!value) return null;
    const failed = (item.failOptions ?? []).includes(value);
    return { result: failed ? "X" : "OK", value, flags: failed ? [value] : [], ...base };
  }
  const quantity = entry.quantity ?? null;
  const expiration = item.expires ? (entry.expiration ?? "") : "";
  if (quantity === null && !expiration) return null;
  const flags: string[] = [];
  if (quantity !== null && typeof item.par === "number" && quantity < item.par) flags.push(`Short ${quantity} of ${item.par}`);
  if (expiration && completedOn && expiration < completedOn) flags.push(`Expired ${expiration}`);
  return { result: flags.length > 0 ? "X" : "OK", quantity, expiration, flags, ...base };
}

function defaultResults(sections: InspectionSection[]): Record<string, InspectionItemResult> {
  const results: Record<string, InspectionItemResult> = {};
  for (const section of sections) {
    if (!section.defaultNa) continue;
    for (const item of section.items) results[item.id] = { result: "NA", note: "", recordId: "" };
  }
  return results;
}

const RESULT_TONE: Record<InspectionResult, string> = { OK: "positive", X: "critical", O: "warning", NA: "neutral" };

function numberOrNull(raw: string): number | null {
  if (raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

const OIL_WORD = /\boil\b/i;

/**
 * Last oil change for a unit: the newest completed "Oil and Filter Change" ticket (older tickets that only
 * mention oil in the category or description count when there is none), then the last service reading
 * of an oil change PM task for whichever meter is still missing.
 */
function lastOilService(unitId: string, records: MaintenanceRecordSummary[], schedules: PmSchedule[], types: MaintenanceType[]) {
  const result: { mileage: number | null; engineHours: number | null; source: string } = { mileage: null, engineHours: null, source: "" };
  const newestFirst = (a: MaintenanceRecordSummary, b: MaintenanceRecordSummary) =>
    (b.completedAt || b.completedDate).localeCompare(a.completedAt || a.completedDate);
  const completedForUnit = records.filter(
    (entry) => entry.status === "Completed" && (entry.assetRef === unitId || entry.assets.some((asset) => asset.ref === unitId)),
  );
  const record =
    completedForUnit.filter((entry) => isOilChangeType(entry.typeName)).sort(newestFirst)[0] ??
    completedForUnit.filter((entry) => OIL_WORD.test(entry.typeName) || OIL_WORD.test(entry.description)).sort(newestFirst)[0];
  const oilTypeIds = new Set(types.filter((type) => isOilChangeType(type.name)).map((type) => type.id));
  if (record) {
    result.mileage = record.readings.mileage;
    result.engineHours = record.readings.engineHours;
    result.source = `${record.recordNumber}${record.completedDate ? ` on ${formatDateKey(record.completedDate)}` : ""}`;
  }
  for (const schedule of schedules) {
    const isOilTask = oilTypeIds.has(schedule.typeId) || OIL_WORD.test(schedule.name);
    if (schedule.assetRef !== unitId || !isOilTask || schedule.lastServiceReading === null) continue;
    if (schedule.trackingBasis === "mileage" && result.mileage === null) result.mileage = schedule.lastServiceReading;
    if (schedule.trackingBasis === "engineHours" && result.engineHours === null) result.engineHours = schedule.lastServiceReading;
    if (!result.source && (result.mileage !== null || result.engineHours !== null)) result.source = `PM task "${schedule.name}"`;
  }
  return result;
}

function InspectionSectionPanel({
  section,
  summary,
  collapsed,
  onToggle,
  children,
}: {
  section: InspectionSection;
  summary: string;
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <article className="panel inspection-section">
      <button type="button" className="inspection-section-toggle" aria-expanded={!collapsed} onClick={onToggle}>
        {collapsed ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
        <h3>{section.title}</h3>
        <span className="field-hint">{summary}</span>
      </button>
      {collapsed ? null : children}
    </article>
  );
}

function sectionSummary(section: InspectionSection, results: Record<string, InspectionItemResult>, showProgress: boolean): string {
  const entries = section.items.map((item) => results[item.id]);
  const repairs = entries.filter((entry) => entry?.result === "X").length;
  const parts = [];
  if (showProgress) parts.push(`${entries.filter(Boolean).length} of ${section.items.length} answered`);
  const made = entries.filter((entry) => entry?.result === "O").length;
  if (repairs > 0) parts.push(`${repairs} repair needed`);
  else if (!showProgress) parts.push("No repairs needed");
  if (made > 0) parts.push(`${made} repair made`);
  return parts.join(" · ");
}

function SectionToggleAll({ ids, sections }: { ids: string[]; sections: ReturnType<typeof useCollapsedSections> }) {
  const allCollapsed = ids.length > 0 && ids.every((id) => sections.collapsed.has(id));
  return (
    <button type="button" className="secondary-button compact-button" onClick={() => sections.setAll(ids, !allCollapsed)}>
      {allCollapsed ? "Expand All" : "Collapse All"}
    </button>
  );
}

/** Sections start collapsed; only the ones opened are tracked. */
function useCollapsedSections() {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const collapsed = { has: (id: string) => !expanded.has(id) };
  const toggle = (id: string) =>
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setAll = (ids: string[], collapse: boolean) => setExpanded(collapse ? new Set() : new Set(ids));
  return { collapsed, toggle, setAll };
}

/** E-Checks > Apparatus Inspections or Daily Rig Checks: completed checks, newest first, plus the form and report. */
export function InspectionsPage({ username, kind = "inspection" }: { username: string; kind?: InspectionKind }) {
  const words = KIND_TEXT[kind];
  const [view, setView] = useState<View>(readView);
  const lookups = useModuleLookups();
  const grants = useMyPermissions();
  const canSubmit = grants ? grants["maintenance.submit"] !== false : false;
  const canManage = grants ? grants["maintenance.manage"] !== false : false;
  const [inspections, setInspections] = useState<InspectionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const unitLabel = useCallback(
    (ref: string) => lookups.apparatus.find((unit) => unit.unitId === ref)?.label ?? ref,
    [lookups.apparatus],
  );

  const load = useCallback(
    () =>
      getInspections(kind)
        .then((rows) => {
          setInspections(rows);
          setError("");
        })
        .catch((loadError) => setError(errorText(loadError, `Could not load ${words.plural.toLowerCase()}.`)))
        .finally(() => setLoading(false)),
    [kind, words.plural],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const go = (next: View) => {
    const params =
      next.kind === "new"
        ? "?new=1"
        : next.kind === "edit"
          ? `?edit=${encodeURIComponent(next.id)}`
          : next.kind === "report"
            ? `?report=${encodeURIComponent(next.id)}`
            : next.kind === "templates" || next.kind === "template"
              ? "?templates=1"
              : "";
    window.history.replaceState(null, "", `${window.location.pathname}${params}`);
    setView(next);
  };

  if (view.kind === "templates") {
    return (
      <InspectionTemplatesList
        kind={kind}
        canManage={canManage}
        onBack={() => go({ kind: "list" })}
        onOpen={(template, copyOf) => go({ kind: "template", template, copyOf })}
      />
    );
  }
  if (view.kind === "template") {
    return (
      <ApparatusTemplateEditor
        key={view.template?.templateId ?? `copy-${view.copyOf?.templateId ?? "new"}`}
        kind={kind}
        template={view.template}
        copyOf={view.copyOf}
        onClose={() => go({ kind: "templates" })}
      />
    );
  }

  if (view.kind === "new" || view.kind === "edit") {
    return (
      <InspectionForm
        kind={kind}
        username={username}
        unitLabel={unitLabel}
        draftId={view.kind === "edit" ? view.id : null}
        onClose={(result) => {
          void load();
          if (result?.kind === "submitted") go({ kind: "report", id: result.id });
          else if (result?.kind === "draft") go({ kind: "list" });
          else go({ kind: "list" });
        }}
      />
    );
  }
  if (view.kind === "report") {
    return <InspectionReport kind={kind} id={view.id} unitLabel={unitLabel} onBack={() => go({ kind: "list" })} />;
  }

  const columns: ModuleTableColumn<InspectionSummary>[] = [
    {
      id: "number",
      label: words.number,
      width: 110,
      value: (row) => row.createdAt,
      render: (row) => <span className="call-number-text">{row.submissionNumber}</span>,
    },
    { id: "apparatus", label: "Apparatus", width: 120, value: (row) => unitLabel(row.subjectRef), render: (row) => <strong>{unitLabel(row.subjectRef)}</strong> },
    { id: "date", label: "Date", width: 100, value: (row) => row.completedOn, render: (row) => formatDateKey(row.completedOn) },
    { id: "by", label: "Firefighter / Driver", width: 160, value: (row) => row.completedByName, render: (row) => row.completedByName || "—" },
    {
      id: "status",
      label: "Status",
      width: 110,
      value: (row) => row.status,
      render: (row) => (
        <span className={row.status === "Draft" ? "tone tone-warning" : "tone tone-positive"}>{row.status === "Draft" ? "Draft" : "Submitted"}</span>
      ),
    },
    {
      id: "repairs",
      label: "Repair Issues",
      width: 110,
      value: (row) => row.repairCount,
      render: (row) =>
        row.repairCount > 0 ? <span className="tone tone-critical">{row.repairCount}</span> : <span className="tone tone-positive">0</span>,
    },
    { id: "mileage", label: "Mileage", width: 100, value: (row) => row.readings.mileage ?? -1, render: (row) => formatReading(row.readings.mileage) || "—" },
    {
      id: "engineHours",
      label: "Engine Hours",
      width: 110,
      value: (row) => row.readings.engineHours ?? -1,
      render: (row) => formatReading(row.readings.engineHours) || "—",
    },
    {
      id: "open",
      label: "",
      width: 120,
      render: (row) => (
        <button
          type="button"
          className="secondary-button compact-button"
          onClick={() => go(row.status === "Draft" ? { kind: "edit", id: row.id } : { kind: "report", id: row.id })}
        >
          {row.status === "Draft" ? "Continue" : "Open Report"}
        </button>
      ),
    },
  ];

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{words.page}</h1>
          <p>{words.intro}</p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button compact-button" onClick={() => go({ kind: "templates" })}>
            Templates
          </button>
          <AccessGate permission="maintenance.submit" label={`New ${words.noun}`}>
          {canSubmit ? (
            <button type="button" className="primary-button maintenance-icon-button" onClick={() => go({ kind: "new" })}>
              <Plus size={15} aria-hidden="true" /> New {words.noun}
            </button>
          ) : null}
          </AccessGate>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}
      {loading ? <p className="field-hint">Loading...</p> : null}
      <article className="panel">
        <ModuleTable
          tableId={words.tableId}
          columns={columns}
          rows={inspections}
          rowKey={(row) => row.id}
          onRowClick={(row) => go(row.status === "Draft" ? { kind: "edit", id: row.id } : { kind: "report", id: row.id })}
          emptyText={`No ${words.plural.toLowerCase()} yet. Click New ${words.noun} to start one.`}
          defaultSort={{ id: "date", direction: "desc" }}
        />
      </article>
    </section>
  );
}

/** OK check box, plus a dropdown for Repair Needed, Repair Made or N/A. Picking one clears the other. */
function ResultControl({
  itemId,
  label,
  value,
  onChange,
}: {
  itemId: string;
  label: string;
  value: InspectionResult | "";
  onChange: (result: InspectionResult | "") => void;
}) {
  const issue = value && value !== "OK" ? value : "";
  return (
    <span className="inspection-result-control">
      <label className={`inspection-ok-box ${value === "OK" ? "inspection-ok-checked" : ""}`}>
        <input
          type="checkbox"
          aria-label={`${label} OK`}
          checked={value === "OK"}
          onChange={(event) => onChange(event.target.checked ? "OK" : "")}
        />
        OK
      </label>
      <select
        id={`inspection-issue-${itemId}`}
        aria-label={`${label} issue`}
        className={`inspection-issue-select ${issue ? `tone-${RESULT_TONE[issue]}` : ""}`}
        value={issue}
        onChange={(event) => onChange(event.target.value as InspectionResult | "")}
      >
        <option value="">—</option>
        {INSPECTION_ISSUE_RESULTS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.title}
          </option>
        ))}
      </select>
    </span>
  );
}

/** Level and pick-from-list items: pick a choice or N/A. Choices set to fail show as Repair Needed. */
function ChoiceControl({
  item,
  entry,
  onChange,
}: {
  item: InspectionItem;
  entry: InspectionItemResult | undefined;
  onChange: (entry: Partial<InspectionItemResult> | null) => void;
}) {
  const value = entry?.result === "NA" ? "__na" : (entry?.value ?? "");
  return (
    <span className="inspection-result-control">
      <select
        aria-label={item.label}
        className={`inspection-issue-select ${entry?.result === "X" ? "tone-critical" : entry?.result === "OK" ? "tone-positive" : ""}`}
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          if (!next) onChange(null);
          else if (next === "__na") onChange({ result: "NA" });
          else onChange({ value: next });
        }}
      >
        <option value="">—</option>
        {(item.options ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
            {(item.failOptions ?? []).includes(option) ? " (Repair Needed)" : ""}
          </option>
        ))}
        <option value="__na">N/A</option>
      </select>
    </span>
  );
}

/** Kit content rows: the count found (against what the kit should hold) and, when asked, the earliest expiration. */
function KitControl({
  item,
  entry,
  onChange,
}: {
  item: InspectionItem;
  entry: InspectionItemResult | undefined;
  onChange: (entry: Partial<InspectionItemResult> | null) => void;
}) {
  const na = entry?.result === "NA";
  return (
    <span className="inspection-result-control inspection-kit-control">
      <label>
        <span className="field-hint">Count</span>
        <input
          type="number"
          min={0}
          step={1}
          aria-label={`${item.label} count`}
          disabled={na}
          value={entry?.quantity ?? ""}
          onChange={(event) => {
            const raw = event.target.value;
            const quantity = raw === "" ? null : Math.max(0, Math.round(Number(raw) || 0));
            onChange({ quantity, expiration: entry?.expiration ?? "" });
          }}
        />
        <span className="field-hint">of {item.par ?? 0}</span>
      </label>
      {item.expires ? (
        <label>
          <span className="field-hint">Expires</span>
          <input
            type="date"
            aria-label={`${item.label} expiration`}
            disabled={na}
            value={entry?.expiration ?? ""}
            onChange={(event) => onChange({ quantity: entry?.quantity ?? null, expiration: event.target.value })}
          />
        </label>
      ) : null}
      <label className="checklist-builder-check">
        <input type="checkbox" checked={na} onChange={(event) => onChange(event.target.checked ? { result: "NA" } : null)} />
        N/A
      </label>
    </span>
  );
}

/**
 * Sealed kit row: the crew types the seal they see without opening the kit. The app compares it with the last
 * seal applied when the check is submitted, so the expected seal is never shown here.
 */
function KitSealControl({
  item,
  entry,
  onChange,
}: {
  item: InspectionItem;
  entry: InspectionItemResult | undefined;
  onChange: (entry: Partial<InspectionItemResult> | null) => void;
}) {
  const [typed, setTyped] = useState({ color: entry?.sealColor ?? "", number: entry?.sealNumber ?? "" });
  const missing = entry?.sealMissing === true;
  const update = (next: { color: string; number: string }) => {
    setTyped(next);
    onChange({ sealColor: next.color, sealNumber: next.number });
  };
  return (
    <span className="inspection-result-control inspection-seal-control">
      <span className="inspection-seal-colors" role="radiogroup" aria-label={`${item.kitName ?? item.label} seal color`}>
        {TAG_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={!missing && typed.color === color}
            disabled={missing}
            className={`controlled-tag-color controlled-tag-${color} ${!missing && typed.color === color ? "is-selected" : ""}`}
            onClick={() => update({ ...typed, color })}
          >
            {color[0].toUpperCase() + color.slice(1)}
          </button>
        ))}
      </span>
      {item.numberMode === "off" ? null : (
        <label>
          <span className="field-hint">Seal number</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={`${item.kitName ?? item.label} seal number`}
            disabled={missing}
            value={typed.number}
            onChange={(event) => update({ ...typed, number: event.target.value })}
          />
        </label>
      )}
      <label className="checklist-builder-check">
        <input
          type="checkbox"
          checked={missing}
          onChange={(event) => (event.target.checked ? onChange({ sealMissing: true }) : onChange({ sealColor: typed.color, sealNumber: typed.number }))}
        />
        Seal missing or broken
      </label>
      <span className="field-hint">
        {item.sealedAt ? `Last sealed ${formatTimestamp24(item.sealedAt)}` : "No seal on record yet"}
      </span>
      {item.expiring && item.expiring.length > 0 ? (
        <span className="tone tone-warning inspection-seal-expiring">
          {item.expiring.map((row) => `${row.label} ${row.status === "expired" ? "expired" : "expires"} ${formatDateKey(row.expiresOn)}`).join(" · ")}
        </span>
      ) : null}
      {item.kitId ? (
        <a className="edit-display-link" href={`/e-checks/kit-seals?kit=${encodeURIComponent(item.kitId)}`}>
          Reseal in E-Checks
        </a>
      ) : null}
    </span>
  );
}

function InspectionLegend() {
  return (
    <span className="field-hint inspection-legend">
      Check <strong>OK</strong>, or pick <strong>Repair Needed</strong> (opens a work order for maintenance),{" "}
      <strong>Repair Made</strong> (document the fix) or <strong>N/A</strong>.
    </span>
  );
}

/** Items grouped under their compartment subheaders, in order. Items with no subheader come first. */
function groupedItems(items: InspectionItem[]): { group: string; items: InspectionItem[] }[] {
  const groups: { group: string; items: InspectionItem[] }[] = [];
  for (const item of items) {
    const group = item.group ?? "";
    const last = groups[groups.length - 1];
    if (last && last.group === group) last.items.push(item);
    else groups.push({ group, items: [item] });
  }
  return groups;
}

type WorkOrderPrompt = {
  itemId: string;
  label: string;
  result: "X" | "O";
  equipment: boolean;
  /** Result to go back to when the dialog is cancelled. */
  previous: InspectionItemResult | undefined;
};

function isRepairMadeOrder(order: InspectionItemResult["workOrder"]): order is RepairMadeOrder {
  return Boolean(order && "repair" in order);
}

/** Scored items (choices and kit counts) get their work order filled in by the server. */
function workOrderComplete(entry: InspectionItemResult | undefined, item?: InspectionItem): boolean {
  if (!entry || entry.recordId || entry.noWorkOrder) return true;
  if (item && isScoredItem(item) && entry.result === "X") return true;
  const order = entry.workOrder;
  if (entry.result === "X") return Boolean(order && !isRepairMadeOrder(order) && order.description.trim());
  if (entry.result === "O") {
    return Boolean(
      isRepairMadeOrder(order) && order.problem.trim() && order.repair.trim() && order.performedBy.trim() && (order.laborHours ?? 0) > 0,
    );
  }
  return true;
}

const MAX_ATTACHMENT_BYTES = 1_500_000;

/**
 * Short work order for one inspection item. Repair Needed asks only what maintenance needs to start.
 * Repair Made asks the crew to document the fix. Costs, parts and attachments are optional here; without
 * all three the filed work order stays Draft. Who, when and the readings are stamped on submit.
 */
function InspectionWorkOrderDialog({
  prompt,
  initial,
  unitName,
  personnelOptions,
  defaultPerformer,
  parts,
  vendors,
  onSave,
  onCancel,
}: {
  prompt: WorkOrderPrompt;
  initial: InspectionItemResult["workOrder"];
  unitName: string;
  personnelOptions: { value: string; label: string }[];
  defaultPerformer: string;
  parts: Part[];
  vendors: Vendor[];
  onSave: (order: RepairNeededOrder | RepairMadeOrder) => void;
  onCancel: () => void;
}) {
  const repairMade = prompt.result === "O";
  const [needed, setNeeded] = useState<RepairNeededOrder>(() =>
    initial && !isRepairMadeOrder(initial) ? initial : { description: "", priority: "Medium", outOfService: false },
  );
  const [made, setMade] = useState<RepairMadeOrder>(() =>
    isRepairMadeOrder(initial)
      ? { ...initial, laborType: initial.laborType || "On Shift" }
      : { problem: "", repair: "", performedBy: defaultPerformer, laborHours: null, laborType: "On Shift" },
  );
  const [costs, setCosts] = useState<MaintenanceCostLine[]>(() =>
    isRepairMadeOrder(initial) ? (initial.costs ?? []).map((cost) => ({ ...cost, vendorId: cost.vendorId ?? "" })) : [],
  );
  const [partLines, setPartLines] = useState<{ partId: string; quantity: number }[]>(() =>
    isRepairMadeOrder(initial) ? (initial.parts ?? []).map((line) => ({ partId: line.partId, quantity: line.quantity || 1 })) : [],
  );
  const [attachments, setAttachments] = useState<MaintenanceAttachment[]>(() =>
    isRepairMadeOrder(initial) ? (initial.attachments ?? []) : [],
  );
  const [error, setError] = useState("");
  const vendorOptions = vendors.map((vendor) => ({ value: vendor.id, label: vendor.name }));
  const laborTypeOptions = toOptions(MAINTENANCE_LABOR_TYPES);
  const costTotal = costs.reduce((sum, cost) => sum + (Number(cost.amount) || 0), 0);

  const addFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const added: MaintenanceAttachment[] = [];
    for (const file of files) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setError(`${file.name} is larger than 1.5 MB. Larger files will work once file storage is added.`);
        continue;
      }
      added.push({ name: file.name, type: file.type, size: file.size, dataUrl: await readFileAsDataUrl(file) });
    }
    if (added.length > 0) setAttachments((previous) => [...previous, ...added]);
  };

  const save = () => {
    if (repairMade) {
      const missing = [
        !made.problem.trim() && "Problem Found",
        !made.repair.trim() && "Repair Made",
        !made.performedBy.trim() && "Performed By",
        !((made.laborHours ?? 0) > 0) && "Labor Hours",
      ].filter(Boolean);
      if (missing.length > 0) return setError(`Fill in: ${missing.join(", ")}.`);
      onSave({
        ...made,
        problem: made.problem.trim(),
        repair: made.repair.trim(),
        costs: costs.map((cost) => ({ description: cost.description, amount: Number(cost.amount) || 0, vendorId: cost.vendorId })),
        parts: partLines.filter((line) => line.partId).map((line) => ({ partId: line.partId, quantity: Math.max(1, Math.round(line.quantity) || 1) })),
        attachments,
      });
      return;
    }
    if (!needed.description.trim()) return setError("Describe what needs to be repaired.");
    onSave({ ...needed, description: needed.description.trim() });
  };

  return (
    <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label={repairMade ? "Repair Made" : "Repair Needed"}>
      <div className="schedule-notice maintenance-dialog inspection-work-order">
        <h3>{repairMade ? "Repair Made" : "Repair Needed"}</h3>
        <p className="field-hint">
          {unitName ? `${unitName} · ` : ""}
          {prompt.label}
        </p>
        {repairMade ? (
          <div className="department-edit-grid">
            <label className="maintenance-textarea-label inspection-work-order-wide">
              <span>
                Problem Found<span className="required-mark"> *</span>
              </span>
              <textarea rows={2} value={made.problem} onChange={(event) => setMade({ ...made, problem: event.target.value })} />
            </label>
            <label className="maintenance-textarea-label inspection-work-order-wide">
              <span>
                Repair Made<span className="required-mark"> *</span>
              </span>
              <textarea rows={3} value={made.repair} onChange={(event) => setMade({ ...made, repair: event.target.value })} />
            </label>
            <label>
              <span>
                Performed By<span className="required-mark"> *</span>
              </span>
              <NerisFlatSingleOptionSelect
                inputId="inspection-repair-performed-by"
                usePortal
                value={made.performedBy}
                options={
                  made.performedBy && !personnelOptions.some((option) => option.value === made.performedBy)
                    ? [{ value: made.performedBy, label: made.performedBy }, ...personnelOptions]
                    : personnelOptions
                }
                placeholder="Select personnel..."
                onChange={(value) => setMade({ ...made, performedBy: value })}
              />
            </label>
            <label>
              <span>
                Labor Hours<span className="required-mark"> *</span>
              </span>
              <input
                type="number"
                min={0}
                step={0.25}
                value={made.laborHours ?? ""}
                onChange={(event) => setMade({ ...made, laborHours: numberOrNull(event.target.value) })}
              />
            </label>
            <label>
              Pay Type
              <NerisFlatSingleOptionSelect
                inputId="inspection-repair-pay-type"
                usePortal
                value={made.laborType || "On Shift"}
                options={laborTypeOptions}
                placeholder="Pay type"
                onChange={(value) => setMade({ ...made, laborType: value || "On Shift" })}
              />
            </label>
          </div>
        ) : (
          <div className="department-edit-grid">
            <label className="maintenance-textarea-label inspection-work-order-wide">
              <span>
                What Needs Repair<span className="required-mark"> *</span>
              </span>
              <textarea rows={3} value={needed.description} onChange={(event) => setNeeded({ ...needed, description: event.target.value })} />
            </label>
            <label>
              Priority
              <select value={needed.priority} onChange={(event) => setNeeded({ ...needed, priority: event.target.value })}>
                {MAINTENANCE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label className="maintenance-checkbox-label">
              Out of Service
              <span className="maintenance-checkbox-row">
                <input
                  type="checkbox"
                  checked={needed.outOfService}
                  onChange={(event) => setNeeded({ ...needed, outOfService: event.target.checked })}
                />
                {prompt.equipment ? "Take this equipment out of service" : "Take this unit out of service"}
              </span>
            </label>
          </div>
        )}
        {repairMade ? (
          <div className="inspection-repair-support">
            <article className="panel">
              <div className="panel-header">
                <h3>Costs</h3>
                <strong>Total {formatMoney(costTotal)}</strong>
              </div>
              {costs.length === 0 ? <p className="field-hint">No cost lines yet.</p> : null}
              <div className="maintenance-cost-list">
                {costs.map((cost, index) => (
                  <div key={index} className="maintenance-cost-row">
                    <input
                      type="text"
                      placeholder="Description (parts, labor...)"
                      value={cost.description}
                      onChange={(event) =>
                        setCosts(costs.map((entry, entryIndex) => (entryIndex === index ? { ...entry, description: event.target.value } : entry)))
                      }
                    />
                    <NerisFlatSingleOptionSelect
                      inputId={`inspection-repair-cost-vendor-${index}`}
                      usePortal
                      value={cost.vendorId}
                      options={vendorOptions}
                      placeholder="Vendor (optional)"
                      searchPlaceholder="Search vendors..."
                      allowClear
                      onChange={(value) =>
                        setCosts(costs.map((entry, entryIndex) => (entryIndex === index ? { ...entry, vendorId: value } : entry)))
                      }
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="0.00"
                      value={Number.isFinite(cost.amount) ? String(cost.amount) : ""}
                      onChange={(event) =>
                        setCosts(costs.map((entry, entryIndex) => (entryIndex === index ? { ...entry, amount: Number(event.target.value) } : entry)))
                      }
                    />
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Remove cost line"
                      onClick={() => setCosts(costs.filter((_, entryIndex) => entryIndex !== index))}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="secondary-button compact-button maintenance-icon-button"
                onClick={() => setCosts([...costs, { description: "", amount: 0, vendorId: "" }])}
              >
                <Plus size={14} aria-hidden="true" /> Add Cost Line
              </button>
            </article>
            <article className="panel">
              <div className="panel-header">
                <h3>Parts Used</h3>
              </div>
              {partLines.length === 0 ? <p className="field-hint">No parts on this ticket yet.</p> : null}
              <div className="maintenance-cost-list">
                {partLines.map((line, index) => {
                  const part = parts.find((entry) => entry.id === line.partId);
                  const options = parts.map((entry) => ({ value: entry.id, label: `${partLabel(entry)} (${entry.onHand} on hand)` }));
                  return (
                    <div key={`${line.partId}-${index}`} className="maintenance-cost-row maintenance-part-row">
                      <NerisFlatSingleOptionSelect
                        inputId={`inspection-repair-part-${index}`}
                        usePortal
                        value={line.partId}
                        options={options}
                        placeholder="Search part number or description..."
                        searchPlaceholder="Search parts..."
                        onChange={(value) =>
                          setPartLines(partLines.map((entry, entryIndex) => (entryIndex === index ? { ...entry, partId: value } : entry)))
                        }
                      />
                      <label className="maintenance-inline-field">
                        Qty
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={line.quantity || ""}
                          onChange={(event) =>
                            setPartLines(
                              partLines.map((entry, entryIndex) =>
                                entryIndex === index ? { ...entry, quantity: Math.max(0, Math.round(Number(event.target.value) || 0)) } : entry,
                              ),
                            )
                          }
                        />
                      </label>
                      <span className="field-hint">{part ? `${formatMoney(part.unitCost * line.quantity)} · ${part.onHand} on hand` : ""}</span>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Remove part"
                        onClick={() => setPartLines(partLines.filter((_, entryIndex) => entryIndex !== index))}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="secondary-button compact-button maintenance-icon-button"
                onClick={() => setPartLines([...partLines, { partId: "", quantity: 1 }])}
              >
                Add Part Used
              </button>
            </article>
            <article className="panel">
              <h3>Attachments</h3>
              {attachments.length === 0 ? <p className="field-hint">No attachments yet.</p> : null}
              <ul className="list-card">
                {attachments.map((attachment, index) => (
                  <li key={`${attachment.name}-${index}`}>
                    <div>
                      <span>{attachment.name}</span>
                      <p>{Math.max(1, Math.round(attachment.size / 1024))} KB</p>
                    </div>
                    <button
                      type="button"
                      className="secondary-button compact-button"
                      onClick={() => setAttachments(attachments.filter((_, entryIndex) => entryIndex !== index))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
              <label className="maintenance-textarea-label">
                Add files (up to 1.5 MB each for now)
                <input type="file" multiple onChange={(event) => void addFiles(event)} />
              </label>
            </article>
          </div>
        ) : null}
        <p className="field-hint">
          {repairMade
            ? "Costs, parts and an attachment are optional on the inspection. Without all three, the work order is saved as Draft when the inspection is submitted. Your name, the time and this inspection's readings are stamped either way."
            : "Sent to maintenance when the inspection is submitted, with your name, the time and this inspection's readings."}
        </p>
        {error ? <p className="field-error">{error}</p> : null}
        <div className="header-actions">
          <button type="button" className="primary-button compact-button" onClick={save}>
            Save Work Order
          </button>
          <button type="button" className="secondary-button compact-button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function InspectionForm({
  kind,
  username,
  unitLabel,
  draftId,
  onClose,
}: {
  kind: InspectionKind;
  username: string;
  unitLabel: (ref: string) => string;
  draftId: string | null;
  onClose: (result: { kind: "draft" | "submitted"; id: string } | null) => void;
}) {
  const lookups = useModuleLookups();
  const [template, setTemplate] = useState<InspectionTemplate | null>(null);
  const [draftOrigin, setDraftOrigin] = useState<{ subjectRef: string; templateId: string } | null>(null);
  const [types, setTypes] = useState<MaintenanceType[]>([]);
  const [schedules, setSchedules] = useState<PmSchedule[]>([]);
  const [readingsByUnit, setReadingsByUnit] = useState<Map<string, MaintenanceReadings & { generatorHours?: number | null }>>(new Map());
  const [records, setRecords] = useState<MaintenanceRecordSummary[]>([]);
  const [lastServiceSource, setLastServiceSource] = useState("");
  const [subjectRef, setSubjectRef] = useState("");
  const [savedDraftId, setSavedDraftId] = useState<string | null>(draftId);
  const [draftReady, setDraftReady] = useState(!draftId);
  const sections = useCollapsedSections();
  const [completedOn, setCompletedOn] = useState(todayKey());
  const [chosenDriver, setCompletedByName] = useState<string | null>(null);
  const completedByName = chosenDriver ?? fullNameForUsername(lookups, username);
  const [details, setDetails] = useState<InspectionDetails>(emptyDetails);
  const [results, setResults] = useState<Record<string, InspectionItemResult>>({});
  const [openForUnit, setOpenForUnit] = useState<{
    unit: string;
    byItem: Record<string, OpenDeficiency>;
    deficiencies: OpenDeficiency[];
  } | null>(null);
  const openByItem = openForUnit && openForUnit.unit === subjectRef ? openForUnit.byItem : {};
  const openDeficiencies = openForUnit && openForUnit.unit === subjectRef ? openForUnit.deficiencies : [];
  const [equipmentForUnit, setEquipmentForUnit] = useState<{ unit: string; items: InspectionItem[] } | null>(null);
  const unitItems = equipmentForUnit && equipmentForUnit.unit === subjectRef ? equipmentForUnit.items : [];
  const [inventoryForUnit, setInventoryForUnit] = useState<{ unit: string; sections: InspectionSection[] } | null>(null);
  const compartmentSections = inventoryForUnit && inventoryForUnit.unit === subjectRef ? inventoryForUnit.sections : [];
  const [kitsForUnit, setKitsForUnit] = useState<{ unit: string; sections: InspectionSection[] } | null>(null);
  const kitSections = kitsForUnit && kitsForUnit.unit === subjectRef ? kitsForUnit.sections : [];
  const words = KIND_TEXT[kind];
  const [workOrderFor, setWorkOrderFor] = useState<WorkOrderPrompt | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getParts(), getVendors()])
      .then(([nextParts, nextVendors]) => {
        if (!active) return;
        setParts(nextParts);
        setVendors(nextVendors);
      })
      .catch(() => {
        if (active) setError("Could not load parts and vendors for Repair Made.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      draftId ? getInspection(draftId) : Promise.resolve(null),
      getMaintenanceTypes(),
      getPmSchedules(),
      getApparatusStatus(),
      getMaintenanceRecords("apparatus"),
    ])
      .then(async ([draft, nextTypes, nextSchedules, statuses, nextRecords]) => {
        const nextTemplate = await getInspectionTemplate(kind, draft?.templateId ? { templateId: draft.templateId } : {});
        if (!active) return;
        if (draft) setDraftOrigin({ subjectRef: draft.subjectRef, templateId: nextTemplate.templateId });
        setTemplate(nextTemplate);
        setTypes(nextTypes);
        setSchedules(nextSchedules);
        setReadingsByUnit(new Map(statuses.map((unit) => [unit.unitId, unit.readings])));
        setRecords(nextRecords);
        if (draft) {
          if (draft.status !== "Draft") {
            setError(`That ${words.noun.toLowerCase()} was already submitted.`);
            setDraftReady(false);
            return;
          }
          setSubjectRef(draft.subjectRef);
          setCompletedOn(draft.completedOn || todayKey());
          setCompletedByName(draft.completedByName || null);
          setDetails(draft.details);
          setResults({ ...defaultResults(nextTemplate.sections), ...draft.results });
          setSavedDraftId(draft.id);
          setDraftReady(true);
        } else {
          setResults(defaultResults(nextTemplate.sections));
          setDraftReady(true);
        }
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load the checklist."));
      });
    return () => {
      active = false;
    };
  }, [draftId, kind, words.noun]);

  useEffect(() => {
    if (!subjectRef) return;
    let active = true;
    getOpenDeficiencies(kind, subjectRef)
      .then((data) => {
        if (active) setOpenForUnit({ unit: subjectRef, ...data });
      })
      .catch(() => undefined);
    getUnitEquipment(subjectRef)
      .then((items) => {
        if (active) setEquipmentForUnit({ unit: subjectRef, items });
      })
      .catch(() => undefined);
    getUnitInventory(subjectRef)
      .then((nextSections) => {
        if (active) setInventoryForUnit({ unit: subjectRef, sections: nextSections });
      })
      .catch(() => undefined);
    getUnitKits(subjectRef)
      .then((nextSections) => {
        if (active) setKitsForUnit({ unit: subjectRef, sections: nextSections });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [kind, subjectRef]);

  const apparatusOptions = useMemo(
    () => lookups.apparatus.map((unit) => ({ value: unit.unitId, label: unit.label })),
    [lookups.apparatus],
  );
  const personnelOptions = useMemo(() => toOptions(lookups.personnel), [lookups.personnel]);
  const stationOptions = useMemo(() => toOptions(lookups.stations), [lookups.stations]);
  const header = template?.header ?? (kind === "rigCheck" ? DEFAULT_RIG_CHECK_HEADER : DEFAULT_INSPECTION_HEADER);
  const extras = header.extras ?? DEFAULT_INSPECTION_HEADER.extras;
  const shownSections = template
    ? [
        ...withEquipment(template.sections, extras.equipment ? unitItems : []),
        ...(extras.inventory ? compartmentSections : []),
        ...(extras.kits ? kitSections : []),
      ]
    : [];
  const allItems = shownSections.flatMap((section) => section.items);
  const unanswered = allItems.filter((item) => !results[item.id]).length;
  const latest: ReadingNumbers | undefined = subjectRef ? readingsByUnit.get(subjectRef) : undefined;
  const shownReadings = INSPECTION_READING_KEYS.filter(([key]) => header.readings[key] !== "hidden");

  /** The apparatus decides the checklist: its linked template, else the default. A draft keeps its own for its unit. */
  const loadTemplateFor = (ref: string) => {
    const keep = draftOrigin && draftOrigin.subjectRef === ref;
    getInspectionTemplate(kind, keep ? { templateId: draftOrigin.templateId } : { subjectRef: ref })
      .then((next) => {
        setTemplate(next);
        setResults((current) => ({ ...defaultResults(next.sections), ...current }));
      })
      .catch((loadError) => setError(errorText(loadError, `Could not load the ${words.noun.toLowerCase()} for that apparatus.`)));
  };
  const linkedDeficiencyIds = new Set(Object.values(openByItem).map((entry) => entry.recordId));
  const looseDeficiencies = openDeficiencies.filter((entry) => !linkedDeficiencyIds.has(entry.recordId));
  const itemPath = (item: InspectionItem) => {
    const section = shownSections.find((entry) => entry.items.some((candidate) => candidate.id === item.id));
    return [section?.title, item.group, item.label].filter(Boolean).join(" > ");
  };

  const openWorkOrder = (item: InspectionItem, result: "X" | "O", previous: InspectionItemResult | undefined) =>
    setWorkOrderFor({ itemId: item.id, label: itemPath(item), result, equipment: Boolean(item.equipmentId), previous });

  const setResult = (item: InspectionItem, result: InspectionResult | "") => {
    const itemId = item.id;
    const previous = results[itemId];
    if (!result) {
      setResults((current) => {
        const next = { ...current };
        delete next[itemId];
        return next;
      });
      return;
    }
    const open = openByItem[itemId];
    const keepOrder = previous?.result === result ? previous.workOrder : undefined;
    const recordId = result === "X" && open && !keepOrder ? open.recordId : "";
    setResults((current) => ({
      ...current,
      [itemId]: { result, note: current[itemId]?.note ?? "", recordId, ...(keepOrder ? { workOrder: keepOrder } : {}) },
    }));
    if ((result === "X" && !recordId) || result === "O") {
      if (!subjectRef) {
        setError("Pick the apparatus first so the work order can be logged against it.");
        return;
      }
      if (!keepOrder) openWorkOrder(item, result, previous);
    }
  };

  /** Choice and kit answers: the result follows the answer. A failing answer links to the item's still-open work order. */
  const setScored = (item: InspectionItem, change: Partial<InspectionItemResult> | null) => {
    setResults((current) => {
      const next = { ...current };
      const scored = change ? scoreEntry(item, { ...change, note: current[item.id]?.note ?? "" }, completedOn) : null;
      if (!scored) {
        delete next[item.id];
        return next;
      }
      const open = openByItem[item.id];
      next[item.id] = { ...scored, recordId: scored.result === "X" && open ? open.recordId : "" };
      return next;
    });
  };

  const saveWorkOrder = (order: RepairNeededOrder | RepairMadeOrder) => {
    if (!workOrderFor) return;
    const { itemId, result } = workOrderFor;
    setResults((current) => ({
      ...current,
      [itemId]: { ...current[itemId], result, note: current[itemId]?.note ?? "", recordId: "", workOrder: order },
    }));
    setWorkOrderFor(null);
  };

  const cancelWorkOrder = () => {
    if (!workOrderFor) return;
    const { itemId, previous } = workOrderFor;
    const cancelledItem = allItems.find((item) => item.id === itemId);
    if (!workOrderComplete(results[itemId], cancelledItem)) {
      setResults((current) => {
        const next = { ...current };
        if (previous && workOrderComplete(previous)) next[itemId] = previous;
        else delete next[itemId];
        return next;
      });
    }
    setWorkOrderFor(null);
  };

  const selectApparatus = (ref: string) => {
    setSubjectRef(ref);
    if (ref) loadTemplateFor(ref);
    const unit = lookups.apparatus.find((entry) => entry.unitId === ref);
    const oil = ref ? lastOilService(ref, records, schedules, types) : { mileage: null, engineHours: null, source: "" };
    setLastServiceSource(oil.source);
    setDetails((previous) => ({
      ...previous,
      vehicleMake: unit ? [unit.year, unit.make, unit.model].filter(Boolean).join(" ") : "",
      station: unit?.station && lookups.stations.includes(unit.station) ? unit.station : previous.station,
      lastServiceMileage: oil.mileage,
      lastServiceEngineHours: oil.engineHours,
    }));
  };

  const setNote = (itemId: string, note: string) =>
    setResults((previous) => (previous[itemId] ? { ...previous, [itemId]: { ...previous[itemId], note } } : previous));

  const markUncheckedOk = () =>
    setResults((previous) => {
      const next = { ...previous };
      for (const item of allItems) if (!next[item.id] && !isScoredItem(item)) next[item.id] = { result: "OK", note: "", recordId: "" };
      return next;
    });

  const setReading = (key: InspectionReadingKey, raw: string) =>
    setDetails((previous) => ({ ...previous, readings: { ...previous.readings, [key]: numberOrNull(raw) } }));

  const payload = (draft: boolean) => {
    const shownIds = new Set(allItems.map((item) => item.id));
    const shownResults = Object.fromEntries(Object.entries(results).filter(([itemId]) => shownIds.has(itemId)));
    return { kind, subjectRef, completedOn, completedByName, results: shownResults, details, draft };
  };

  const saveDraft = async () => {
    setError("");
    if (!subjectRef) return setError("Pick the apparatus first so the draft can be saved against it.");
    setSaving(true);
    try {
      const saved = savedDraftId
        ? await updateInspection(savedDraftId, payload(true))
        : await createInspection(payload(true));
      setSavedDraftId(saved.id);
      onClose({ kind: "draft", id: saved.id });
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the draft."));
      setSaving(false);
    }
  };

  const submit = async () => {
    setError("");
    const missing = [
      !subjectRef && "Apparatus",
      !completedOn && words.date,
      !completedByName.trim() && "Firefighter / Driver",
      !details.officer && "Officer / OOR",
      !details.station && "Station",
      ...shownReadings.filter(([key]) => header.readings[key] === "required" && details.readings[key] == null).map(([, label]) => label),
    ].filter(Boolean);
    if (missing.length > 0) return setError(`Fill in the required fields: ${missing.join(", ")}.`);
    const lower = shownReadings.filter(
      ([key]) => details.readings[key] != null && latest?.[key] != null && (details.readings[key] ?? 0) < (latest[key] ?? 0),
    ).map(([key, label]) => `${label} (last ${formatReading(latest?.[key] ?? null)})`);
    if (lower.length > 0) return setError(`These readings are lower than the last recorded: ${lower.join(", ")}.`);
    if (unanswered > 0) {
      return setError(`${unanswered} items have no result yet. Mark Unchecked as OK fills OK items; levels, choices, kit counts and kit seals need an answer.`);
    }
    const noExpiration = allItems
      .filter((item) => item.type === "kitContent" && item.expires && results[item.id] && results[item.id].result !== "NA" && !results[item.id].expiration)
      .map((item) => item.label);
    if (noExpiration.length > 0) return setError(`Enter the expiration date for: ${noExpiration.join(", ")}.`);
    const unfinished = allItems.filter((item) => !workOrderComplete(results[item.id], item)).map((item) => item.label);
    if (unfinished.length > 0) return setError(`Finish the work order for: ${unfinished.join(", ")}.`);
    setSaving(true);
    try {
      const saved = savedDraftId
        ? await updateInspection(savedDraftId, payload(false))
        : await createInspection(payload(false));
      if (saved.status === "Draft") {
        setSavedDraftId(saved.id);
        setResults((current) => ({ ...current, ...saved.results }));
        setError(saved.warning || `The ${words.noun.toLowerCase()} was kept as a draft. Submit again to finish.`);
        setSaving(false);
        return;
      }
      onClose({ kind: "submitted", id: saved.id });
    } catch (saveError) {
      setError(errorText(saveError, `Could not save the ${words.noun.toLowerCase()}.`));
      setSaving(false);
    }
  };

  if (!template || !draftReady) {
    return error ? <p className="field-error">{error}</p> : <p className="field-hint">Loading checklist...</p>;
  }

  const readingField = (key: InspectionReadingKey, label: string, required: boolean) => (
    <label key={key}>
      <span>
        {label}
        {required ? <span className="required-mark"> *</span> : null}
      </span>
      <input
        type="number"
        min={0}
        step="0.1"
        placeholder={latest?.[key] != null ? `Last ${formatReading(latest[key] ?? null)}` : ""}
        value={details.readings[key] ?? ""}
        onChange={(event) => setReading(key, event.target.value)}
      />
    </label>
  );

  return (
    <section className="page-section">
      <div className="maintenance-breadcrumb">
        <button type="button" className="edit-display-link" onClick={() => onClose(null)}>
          {words.plural}
        </button>
        <span>&gt; {savedDraftId ? "Continue Draft" : "New"}</span>
      </div>
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">{kind === "rigCheck" ? "Daily Rig Check" : "Apparatus Inspection"}</h1>
          <InspectionLegend />
          <p className="field-hint">Save keeps a draft for finishing later. Submit when every required field and item is done.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => void saveDraft()}>
            {saving ? "Saving..." : "Save"}
          </button>
          <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void submit()}>
            {saving ? "Saving..." : `Submit ${words.noun}`}
          </button>
          <button type="button" className="secondary-button compact-button" onClick={() => onClose(null)}>
            Cancel
          </button>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}

      <article className="panel">
        <h3>{words.noun} Information</h3>
        <div className="department-edit-grid inspection-info-grid">
          <label>
            <span>Apparatus<span className="required-mark"> *</span></span>
            <NerisFlatSingleOptionSelect
              inputId="inspection-apparatus"
              usePortal
              value={subjectRef}
              options={apparatusOptions}
              placeholder={apparatusOptions.length ? "Select apparatus..." : "No apparatus in Department Details"}
              onChange={selectApparatus}
            />
          </label>
          <label>
            <span>{words.date}<span className="required-mark"> *</span></span>
            <input type="date" value={completedOn} onChange={(event) => setCompletedOn(event.target.value)} />
          </label>
          <label>
            <span>Firefighter / Driver<span className="required-mark"> *</span></span>
            <NerisFlatSingleOptionSelect
              inputId="inspection-driver"
              usePortal
              value={completedByName}
              options={completedByName && !lookups.personnel.includes(completedByName) ? [{ value: completedByName, label: completedByName }, ...personnelOptions] : personnelOptions}
              placeholder="Select personnel..."
              onChange={setCompletedByName}
            />
          </label>
          <label>
            <span>Officer / OOR<span className="required-mark"> *</span></span>
            <NerisFlatSingleOptionSelect
              inputId="inspection-officer"
              usePortal
              allowClear
              value={details.officer}
              options={personnelOptions}
              placeholder="Select personnel..."
              onChange={(value) => setDetails({ ...details, officer: value })}
            />
          </label>
          <label>
            <span>Station<span className="required-mark"> *</span></span>
            <NerisFlatSingleOptionSelect
              inputId="inspection-station"
              usePortal
              allowClear
              value={details.station}
              options={stationOptions}
              placeholder="Select station..."
              onChange={(value) => setDetails({ ...details, station: value })}
            />
          </label>
          <label>
            Vehicle (Year / Make / Model)
            <input
              type="text"
              placeholder={subjectRef ? "Not set in Admin Functions > Apparatus" : ""} value={details.vehicleMake} onChange={(event) => setDetails({ ...details, vehicleMake: event.target.value })} />
          </label>
          {shownReadings.map(([key, label]) => readingField(key, label, header.readings[key] === "required"))}
          <label>
            Last Service Mileage
            <input
              type="number"
              min={0}
              value={details.lastServiceMileage ?? ""}
              onChange={(event) => setDetails({ ...details, lastServiceMileage: numberOrNull(event.target.value) })}
            />
          </label>
          <label>
            Last Service Engine Hours
            <input
              type="number"
              min={0}
              step="0.1"
              value={details.lastServiceEngineHours ?? ""}
              onChange={(event) => setDetails({ ...details, lastServiceEngineHours: numberOrNull(event.target.value) })}
            />
          </label>
        </div>
        {subjectRef ? (
          <p className="field-hint">
            {lastServiceSource
              ? `Last Service is the last oil change, filled from ${lastServiceSource}.`
              : "No oil change logged for this apparatus yet. Last Service fills in from a completed Oil and Filter Change ticket or an oil change PM task."}
          </p>
        ) : null}
      </article>

      {looseDeficiencies.length > 0 ? (
        <article className="panel">
          <h3>Open Deficiencies on {unitLabel(subjectRef)}</h3>
          <ul className="list-card">
            {looseDeficiencies.map((entry) => (
              <li key={entry.recordId}>
                <a className="edit-display-link" href={recordLink(entry.recordId, entry.assetKind === "equipment")} target="_blank" rel="noreferrer">
                  {entry.recordNumber}
                </a>
                <span>{entry.description}</span>
              </li>
            ))}
          </ul>
        </article>
      ) : null}

      <div className="department-editor-toolbar">
        <p className="field-hint">
          {unanswered === 0 ? "Every item has a result." : `${unanswered} of ${allItems.length} items still need a result.`}
        </p>
        <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={markUncheckedOk}>
          <ClipboardCheck size={14} aria-hidden="true" /> Mark Unchecked as OK
        </button>
        <SectionToggleAll ids={shownSections.map((section) => section.id)} sections={sections} />
      </div>

      {shownSections.map((section) => (
        <InspectionSectionPanel
          key={section.id}
          section={section}
          summary={sectionSummary(section, results, true)}
          collapsed={sections.collapsed.has(section.id)}
          onToggle={() => sections.toggle(section.id)}
        >
          <div className="inspection-items">
            {groupedItems(section.items).map(({ group, items }) => (
              <div key={`${section.id}-${group}`} className="inspection-item-group">
                {group ? <h4 className="inspection-subheader">{group}</h4> : null}
                {items.map((item) => {
                  const entry = results[item.id];
                  const open = openByItem[item.id];
                  const scored = isScoredItem(item);
                  const pendingOrder = entry && (entry.result === "X" || entry.result === "O") && !entry.recordId && !entry.noWorkOrder;
                  return (
                    <div key={item.id} className={`inspection-item ${entry?.result === "X" ? "inspection-item-repair" : ""}`}>
                      <span className="inspection-item-label">
                        {item.label}
                        {item.equipmentId ? <span className="tone tone-neutral inspection-equipment-tag">Equipment List</span> : null}
                      </span>
                      {item.type === "kitSeal" ? (
                        <KitSealControl item={item} entry={entry} onChange={(change) => setScored(item, change)} />
                      ) : item.type === "kitContent" ? (
                        <KitControl item={item} entry={entry} onChange={(change) => setScored(item, change)} />
                      ) : scored ? (
                        <ChoiceControl item={item} entry={entry} onChange={(change) => setScored(item, change)} />
                      ) : (
                        <ResultControl
                          itemId={item.id}
                          label={item.label}
                          value={entry?.result ?? ""}
                          onChange={(result) => setResult(item, result)}
                        />
                      )}
                      <span className="inspection-item-note">
                        {open ? (
                          <span className="tone tone-critical inspection-open-note" title={open.description}>
                            Not corrected: {open.recordNumber} {open.description}
                          </span>
                        ) : null}
                        {entry?.result === "X" && entry.recordId ? (
                          <span className="field-hint">Linked to the open work order</span>
                        ) : null}
                        {scored && entry?.flags?.length ? <span className="tone tone-critical">{entry.flags.join(" · ")}</span> : null}
                        {pendingOrder ? (
                          <button
                            type="button"
                            className={`edit-display-link ${workOrderComplete(entry, item) ? "" : "inspection-order-missing"}`}
                            onClick={() => openWorkOrder(item, entry.result as "X" | "O", entry)}
                          >
                            {scored && !entry.workOrder
                              ? "Work order filed on submit · Add details"
                              : workOrderComplete(entry, item)
                                ? `${entry.result === "O" ? "Repair documented" : "Work order ready"} · Edit`
                                : "Fill in work order"}
                          </button>
                        ) : null}
                        {entry ? (
                          <input
                            type="text"
                            placeholder="Note (optional)"
                            value={entry.note}
                            onChange={(event) => setNote(item.id, event.target.value)}
                          />
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </InspectionSectionPanel>
      ))}

      <article className="panel">
        <label className="maintenance-textarea-label">
          Additional Comments
          <textarea rows={4} value={details.comments} onChange={(event) => setDetails({ ...details, comments: event.target.value })} />
        </label>
      </article>

      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions">
        <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => void saveDraft()}>
          {saving ? "Saving..." : "Save"}
        </button>
        <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void submit()}>
          {saving ? "Saving..." : `Submit ${words.noun}`}
        </button>
        <button type="button" className="secondary-button compact-button" onClick={() => onClose(null)}>
          Cancel
        </button>
      </div>

      {workOrderFor ? (
        <InspectionWorkOrderDialog
          key={workOrderFor.itemId}
          prompt={workOrderFor}
          initial={results[workOrderFor.itemId]?.result === workOrderFor.result ? results[workOrderFor.itemId]?.workOrder : undefined}
          unitName={unitLabel(subjectRef)}
          personnelOptions={personnelOptions}
          defaultPerformer={completedByName}
          parts={parts}
          vendors={vendors}
          onSave={saveWorkOrder}
          onCancel={cancelWorkOrder}
        />
      ) : null}
    </section>
  );
}

function InspectionReport({
  kind,
  id,
  unitLabel,
  onBack,
}: {
  kind: InspectionKind;
  id: string;
  unitLabel: (ref: string) => string;
  onBack: () => void;
}) {
  const words = KIND_TEXT[kind];
  const [inspection, setInspection] = useState<InspectionDetail | null>(null);
  const [error, setError] = useState("");
  const sections = useCollapsedSections();

  useEffect(() => {
    let active = true;
    getInspection(id)
      .then((data) => {
        if (active) setInspection(data);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, `Could not load the ${words.noun.toLowerCase()}.`));
      });
    return () => {
      active = false;
    };
  }, [id, words.noun]);

  if (error) {
    return (
      <section className="page-section">
        <p className="field-error">{error}</p>
        <button type="button" className="secondary-button compact-button" onClick={onBack}>
          Back to {words.plural}
        </button>
      </section>
    );
  }
  if (!inspection) return <p className="field-hint">Loading {words.noun.toLowerCase()}...</p>;

  const { details } = inspection;
  const reportHeader = inspection.header ?? DEFAULT_INSPECTION_HEADER;
  const readings: ReadingNumbers = details.readings;
  const info: [string, string][] = [
    ["Apparatus", unitLabel(inspection.subjectRef)],
    [words.date, formatDateKey(inspection.completedOn)],
    ["Firefighter / Driver", inspection.completedByName],
    ["Officer / OOR", details.officer],
    ["Station", details.station],
    ["Vehicle", details.vehicleMake],
    ...INSPECTION_READING_KEYS.filter(([key]) => reportHeader.readings[key] !== "hidden" || readings[key] != null).map(
      ([key, label]): [string, string] => [label, formatReading(readings[key] ?? null)],
    ),
    ["Last Service Mileage", formatReading(details.lastServiceMileage)],
    ["Last Service Engine Hours", formatReading(details.lastServiceEngineHours)],
  ];

  return (
    <section className="page-section">
      <div className="maintenance-breadcrumb">
        <button type="button" className="edit-display-link" onClick={onBack}>
          {words.plural}
        </button>
        <span>&gt; {inspection.submissionNumber}</span>
      </div>
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">
            {inspection.submissionNumber} · {unitLabel(inspection.subjectRef)}
          </h1>
          <p>
            {inspection.repairCount > 0 ? `${inspection.repairCount} repair issues found` : "No repair issues found"} ·{" "}
            <InspectionLegend />
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button compact-button" onClick={() => window.print()}>
            Print
          </button>
          <button type="button" className="secondary-button compact-button" onClick={onBack}>
            Back
          </button>
        </div>
      </header>
      <article className="panel">
        <h3>{words.noun} Information</h3>
        <dl className="inspection-info-list">
          {info.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </article>
      <div className="department-editor-toolbar">
        <SectionToggleAll ids={(inspection.sections ?? []).map((section) => section.id)} sections={sections} />
      </div>
      {(inspection.sections ?? []).map((section) => (
        <InspectionSectionPanel
          key={section.id}
          section={section}
          summary={sectionSummary(section, inspection.results, false)}
          collapsed={sections.collapsed.has(section.id)}
          onToggle={() => sections.toggle(section.id)}
        >
          <div className="inspection-items">
            {groupedItems(section.items).map(({ group, items }) => (
              <div key={`${section.id}-${group}`} className="inspection-item-group">
                {group ? <h4 className="inspection-subheader">{group}</h4> : null}
                {items.map((item) => {
                  const entry = inspection.results[item.id];
                  const option = INSPECTION_RESULTS.find((result) => result.value === entry?.result);
                  return (
                    <div key={item.id} className={`inspection-item ${entry?.result === "X" ? "inspection-item-repair" : ""}`}>
                      <span className="inspection-item-label">{item.label}</span>
                      <span>
                        {option ? (
                          <span className={`tone tone-${RESULT_TONE[option.value]}`} title={option.title}>
                            {entry?.value ?? (option.value === "OK" || option.value === "NA" ? option.label : option.title)}
                          </span>
                        ) : (
                          "—"
                        )}
                        {item.type === "kitSeal" && entry ? (
                          <span className="field-hint">
                            {" "}
                            Found {entry.sealMissing ? "missing or broken" : [entry.sealColor ? entry.sealColor[0].toUpperCase() + entry.sealColor.slice(1) : "", entry.sealNumber].filter(Boolean).join(" ")}
                            {entry.expectedSeal ? ` · last applied ${entry.expectedSeal}` : ""}
                          </span>
                        ) : null}
                        {item.type === "kitContent" && entry && entry.result !== "NA" ? (
                          <span className="field-hint">
                            {" "}
                            {entry.quantity ?? "—"} of {item.par ?? 0}
                            {entry.expiration ? ` · expires ${formatDateKey(entry.expiration)}` : ""}
                          </span>
                        ) : null}
                      </span>
                      <span className="inspection-item-note">
                        {entry?.recordId ? (
                          <a className="edit-display-link" href={recordLink(entry.recordId, Boolean(item.equipmentId))}>
                            View work order
                          </a>
                        ) : null}
                        {entry?.flags?.length ? <span className="tone tone-critical">{entry.flags.join(" · ")}</span> : null}
                        {entry?.note ? <span className="field-hint">{entry.note}</span> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </InspectionSectionPanel>
      ))}
      <article className="panel">
        <h3>Additional Comments</h3>
        <p>{details.comments || "None"}</p>
      </article>
    </section>
  );
}

function InspectionTemplatesList({
  kind,
  canManage,
  onBack,
  onOpen,
}: {
  kind: InspectionKind;
  canManage: boolean;
  onBack: () => void;
  onOpen: (template: InspectionTemplate | null, copyOf: InspectionTemplate | null) => void;
}) {
  const [templates, setTemplates] = useState<InspectionTemplate[] | null>(null);
  const [error, setError] = useState("");
  const lookups = useModuleLookups();
  const unitLabel = (unitId: string) => lookups.apparatus.find((unit) => unit.unitId === unitId)?.label ?? unitId;
  const words = KIND_TEXT[kind];

  useEffect(() => {
    let active = true;
    getInspectionTemplates(kind)
      .then((rows) => {
        if (!active) return;
        setTemplates(rows);
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load the templates."));
      });
    return () => {
      active = false;
    };
  }, [kind]);

  const readingSummary = (template: InspectionTemplate) =>
    INSPECTION_READING_KEYS.filter(([key]) => template.header.readings[key] !== "hidden")
      .map(([key, label]) => (template.header.readings[key] === "required" ? `${label} *` : label))
      .join(", ");

  return (
    <section className="page-section">
      <div className="maintenance-breadcrumb">
        <button type="button" className="edit-display-link" onClick={onBack}>
          {words.plural}
        </button>
        <span>&gt; Templates</span>
      </div>
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">{words.noun} Templates</h1>
          <p>
            Link each template to its apparatus. New {words.noun} loads the template linked to the apparatus picked; an apparatus with no
            template uses {kind === "rigCheck" ? "Default Daily Rig Check" : "Default Engine Inspection"}. Editing makes a new version;
            checks already done keep their wording.
          </p>
        </div>
        <AccessGate permission="maintenance.manage" label="New Template">
          {canManage ? (
            <button type="button" className="primary-button maintenance-icon-button" onClick={() => onOpen(null, null)}>
              <Plus size={15} aria-hidden="true" /> New Template
            </button>
          ) : null}
        </AccessGate>
      </header>
      {error ? <p className="field-error">{error}</p> : null}
      {!templates && !error ? <p className="field-hint">Loading...</p> : null}
      {templates ? (
        <article className="panel">
          <table className="ems-settings-table">
            <thead>
              <tr>
                <th>Template</th>
                <th>Apparatus</th>
                <th>Version</th>
                <th>Items</th>
                <th>Readings (* required)</th>
                <th>Status</th>
                {canManage ? <th /> : null}
              </tr>
            </thead>
            <tbody>
              {templates.map((template) => (
                <tr key={template.templateId} className={template.enabled ? "" : "off"}>
                  <td>
                    <strong>{template.name}</strong>
                    {template.isSystem ? <span className="field-hint"> (default)</span> : null}
                  </td>
                  <td>
                    {template.apparatus.length > 0
                      ? template.apparatus.map(unitLabel).join(", ")
                      : template.isSystem
                        ? "Every apparatus without its own template"
                        : "None yet"}
                  </td>
                  <td>{template.version}</td>
                  <td>{template.sections.reduce((total, section) => total + section.items.length, 0)}</td>
                  <td>{readingSummary(template)}</td>
                  <td>{template.enabled ? "In use" : "Off"}</td>
                  {canManage ? (
                    <td>
                      <span className="header-actions">
                        <button type="button" className="secondary-button compact-button" onClick={() => onOpen(template, null)}>
                          Edit
                        </button>
                        <button type="button" className="secondary-button compact-button" onClick={() => onOpen(null, template)}>
                          Duplicate
                        </button>
                      </span>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ) : null}
    </section>
  );
}
