import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, LayoutTemplate, List, Plus, Settings } from "lucide-react";
import type { ChecklistTemplate } from "../../api/checklists";
import {
  createInspectionTemplate,
  deleteInspectionTemplate,
  getFireInspections,
  getInspectionOptions,
  getInspectionTemplates,
  statusTone,
  updateInspectionTemplate,
  type InspectionOptions,
  type InspectionSummary,
} from "../../api/fireInspections";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useTabParam } from "../../useTabParam";
import { useMyPermissions } from "../../useMyPermissions";
import { ChecklistTemplateBuilder, type TemplateApi } from "../checklists/ChecklistTemplateBuilder";
import { errorText, formatDateKey, formatTimestamp24, todayKey } from "../maintenance/maintenanceUtils";
import { InspectionScreen } from "./InspectionScreen";
import { scheduledText } from "./preventionUtils";
import { ScheduleInspectionDialog } from "./ScheduleInspectionDialog";
import { AccessGate } from "../../access/AccessGate";

type Tab = "inspections" | "templates" | "schedules" | "settings";
type Chip = "week" | "mine" | "all" | "Scheduled" | "In Progress" | "Passed" | "Failed" | "Pending Reinspection" | "Cancelled";

const TABS: { id: Tab; label: string; Icon: typeof List; manageOnly?: boolean }[] = [
  { id: "inspections", label: "Inspections", Icon: ClipboardList },
  { id: "templates", label: "Templates", Icon: LayoutTemplate, manageOnly: true },
  { id: "schedules", label: "Schedules", Icon: CalendarDays },
  { id: "settings", label: "Settings", Icon: Settings },
];

const CHIPS: { id: Chip; label: string }[] = [
  { id: "week", label: "This Week" },
  { id: "mine", label: "My Inspections" },
  { id: "all", label: "All" },
  { id: "Scheduled", label: "Scheduled" },
  { id: "In Progress", label: "In Progress" },
  { id: "Passed", label: "Passed" },
  { id: "Failed", label: "Failed" },
  { id: "Pending Reinspection", label: "Pending Reinspection" },
  { id: "Cancelled", label: "Cancelled" },
];

const TEMPLATE_API: TemplateApi = {
  create: createInspectionTemplate,
  update: updateInspectionTemplate,
  remove: deleteInspectionTemplate,
  deleteNote: "Inspections already done with it keep their results.",
};

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function addDays(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function mondayOf(key: string): string {
  const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
}

const isOpenStatus = (status: string) => status === "Scheduled" || status === "In Progress";

function byScheduled(a: InspectionSummary, b: InspectionSummary): number {
  return `${a.scheduledOn} ${a.scheduledTime}`.localeCompare(`${b.scheduledOn} ${b.scheduledTime}`);
}

function assignment(row: InspectionSummary): string {
  return [row.station, row.shift, row.unit].filter(Boolean).join(" / ");
}

function WeekCalendar({ rows, onOpen }: { rows: InspectionSummary[]; onOpen: (id: string) => void }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(todayKey()));
  const days = DAY_NAMES.map((name, index) => ({ name, key: addDays(weekStart, index) }));
  const today = todayKey();
  return (
    <div className="inspection-calendar">
      <div className="inspection-calendar-nav">
        <button type="button" className="secondary-button compact-button" aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))}>
          <ChevronLeft size={14} aria-hidden="true" />
        </button>
        <strong>
          {formatDateKey(days[0].key)} – {formatDateKey(days[6].key)}
        </strong>
        <button type="button" className="secondary-button compact-button" aria-label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))}>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
        <button type="button" className="secondary-button compact-button" onClick={() => setWeekStart(mondayOf(today))}>
          This Week
        </button>
      </div>
      <div className="inspection-calendar-grid">
        {days.map((day) => {
          const items = rows.filter((row) => row.scheduledOn === day.key).sort(byScheduled);
          return (
            <div key={day.key} className={day.key === today ? "inspection-calendar-day inspection-calendar-today" : "inspection-calendar-day"}>
              <div className="inspection-calendar-head">
                {day.name} {formatDateKey(day.key).slice(0, 5)}
              </div>
              {items.map((row) => (
                <button key={row.id} type="button" className="inspection-calendar-item" onClick={() => onOpen(row.id)}>
                  <span>
                    {row.scheduledTime || "—"} {row.inspectionType}
                  </span>
                  <span className="field-hint">{row.propertyName || row.propertyAddress}</span>
                  <span className={`tone ${statusTone(row.status)}`}>{row.status}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Fire Prevention > Inspections: list or week calendar, the schedule, inspection templates and fixed lists. */
export function InspectionsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const openId = params.get("inspection") ?? "";
  const grants = useMyPermissions();
  const canManage = grants?.["prevention.manage"] === true;
  const [tab, setTab] = useState<Tab>("inspections");
  useTabParam(
    TABS.filter((entry) => canManage || !entry.manageOnly).map((entry) => entry.id),
    setTab,
  );
  const [chip, setChip] = useState<Chip>("all");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<InspectionSummary[]>([]);
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [options, setOptions] = useState<InspectionOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"" | "schedule" | "new">("");
  const [builder, setBuilder] = useState<{ template: ChecklistTemplate | null } | null>(null);

  const load = useCallback(
    () =>
      Promise.all([getFireInspections(), getInspectionOptions(), getInspectionTemplates()])
        .then(([nextRows, nextOptions, nextTemplates]) => {
          setRows(nextRows);
          setOptions(nextOptions);
          setTemplates(nextTemplates);
          setError("");
        })
        .catch((failure) => setError(errorText(failure, "Could not load inspections.")))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const openInspection = (id: string) => setParams({ inspection: id });
  const closeInspection = () => setParams({});

  const today = todayKey();
  const weekStart = mondayOf(today);
  const weekEnd = addDays(weekStart, 6);
  const me = options?.me ?? "";

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (chip === "week" && !(row.scheduledOn >= weekStart && row.scheduledOn <= weekEnd)) return false;
      if (chip === "mine" && !(me && (row.leadInspector === me || row.otherInspectors.includes(me)))) return false;
      if (chip !== "week" && chip !== "mine" && chip !== "all" && row.status !== chip) return false;
      if (!term) return true;
      return [row.inspectionNumber, row.propertyName, row.propertyAddress, row.inspectionType, row.leadInspector].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [rows, chip, search, me, weekStart, weekEnd]);

  if (openId) {
    return (
      <InspectionScreen
        key={openId}
        inspectionId={openId}
        canManage={canManage}
        onBack={closeInspection}
        onOpen={openInspection}
        onChanged={() => void load()}
      />
    );
  }

  if (builder) {
    return (
      <ChecklistTemplateBuilder
        template={builder.template}
        api={TEMPLATE_API}
        onClose={(changed) => {
          setBuilder(null);
          if (changed) void load();
        }}
      />
    );
  }

  const columns: ModuleTableColumn<InspectionSummary>[] = [
    {
      id: "scheduled",
      label: "Scheduled",
      width: 160,
      value: (row) => `${row.scheduledOn} ${row.scheduledTime}`,
      render: (row) => scheduledText(row),
    },
    { id: "number", label: "Inspection #", width: 120, value: (row) => row.inspectionNumber, render: (row) => <strong>{row.inspectionNumber}</strong> },
    {
      id: "status",
      label: "Status",
      width: 150,
      value: (row) => row.status,
      render: (row) => <span className={`tone ${statusTone(row.status)}`}>{row.status}</span>,
    },
    {
      id: "property",
      label: "Property",
      width: 240,
      value: (row) => row.propertyAddress,
      render: (row) => (
        <span className="property-list-address">
          <strong>{row.propertyName || row.propertyAddress}</strong>
          {row.propertyName ? <span className="field-hint">{row.propertyAddress}</span> : null}
        </span>
      ),
    },
    { id: "lead", label: "Lead Inspector", width: 150, value: (row) => row.leadInspector, render: (row) => row.leadInspector || "—" },
    { id: "assignment", label: "Station / Shift / Unit", width: 170, value: (row) => assignment(row), render: (row) => assignment(row) || "—" },
    {
      id: "type",
      label: "Type",
      width: 190,
      value: (row) => row.inspectionType,
      render: (row) => (
        <span className="property-tags">
          {row.inspectionType}
          {row.isReinspection ? <span className="tone tone-warning">REINSPECTION</span> : null}
        </span>
      ),
    },
  ];

  const templateColumns: ModuleTableColumn<ChecklistTemplate>[] = [
    { id: "name", label: "Template", width: 260, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    {
      id: "items",
      label: "Items",
      width: 90,
      value: (row) => String(row.sections.reduce((sum, section) => sum + section.items.length, 0)),
      render: (row) => row.sections.reduce((sum, section) => sum + section.items.length, 0),
    },
    { id: "version", label: "Version", width: 90, value: (row) => String(row.version), render: (row) => `v${row.version}` },
    {
      id: "enabled",
      label: "In Use",
      width: 90,
      value: (row) => (row.enabled ? "Yes" : "No"),
      render: (row) => <span className={`tone ${row.enabled ? "tone-positive" : "tone-neutral"}`}>{row.enabled ? "Yes" : "No"}</span>,
    },
    { id: "updated", label: "Updated", width: 160, value: (row) => row.updatedAt, render: (row) => formatTimestamp24(row.updatedAt) },
  ];

  const upcoming = rows.filter((row) => isOpenStatus(row.status) && (!row.scheduledOn || row.scheduledOn >= today)).sort(byScheduled);
  const overdue = rows.filter((row) => isOpenStatus(row.status) && row.scheduledOn && row.scheduledOn < today).sort(byScheduled);
  const groups = new Map<string, InspectionSummary[]>();
  for (const row of upcoming) groups.set(row.scheduledOn, [...(groups.get(row.scheduledOn) ?? []), row]);

  const scheduleRow = (row: InspectionSummary) => (
    <li key={row.id}>
      <button type="button" className="edit-display-link" onClick={() => openInspection(row.id)}>
        {row.scheduledTime || "—"} · {row.propertyAddress}
        {row.propertyName ? ` (${row.propertyName})` : ""} · {row.inspectionNumber} · {row.inspectionType}
      </button>
      {row.isReinspection ? <span className="tone tone-warning">REINSPECTION</span> : null}
      <span className={`tone ${statusTone(row.status)}`}>{row.status}</span>
      {row.leadInspector ? <span className="field-hint">{row.leadInspector}</span> : null}
    </li>
  );

  const toolbar = (
    <>
      <input
        type="search"
        className="maintenance-search"
        value={search}
        placeholder="Search number, property or inspector"
        aria-label="Search inspections"
        onChange={(event) => setSearch(event.target.value)}
      />
      {CHIPS.map((entry) => (
        <button
          key={entry.id}
          type="button"
          className={`secondary-button compact-button ${chip === entry.id ? "department-toggle-active" : ""}`}
          onClick={() => setChip(entry.id)}
        >
          {entry.label}
        </button>
      ))}
    </>
  );

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>Inspections</h1>
          <p>Schedule, complete and follow up on fire inspections. Anyone in the department can complete one.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setTab("schedules")}>
            <CalendarDays size={14} aria-hidden="true" /> View Schedule
          </button>
          <AccessGate permission="prevention.manage" label="Schedule Inspection">
          {canManage ? (
            <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setDialog("schedule")}>
              <CalendarDays size={14} aria-hidden="true" /> Schedule Inspection
            </button>
          ) : null}
          </AccessGate>
          <AccessGate permission="prevention.manage" label="New Inspection">
          {canManage ? (
            <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setDialog("new")}>
              <Plus size={14} aria-hidden="true" /> New Inspection
            </button>
          ) : null}
          </AccessGate>
          <AccessGate permission="prevention.manage" label="New Template">
          {tab === "templates" && canManage ? (
            <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setBuilder({ template: null })}>
              <Plus size={14} aria-hidden="true" /> New Template
            </button>
          ) : null}
          </AccessGate>
        </div>
      </header>
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="Inspection sections">
        {TABS.filter((entry) => canManage || !entry.manageOnly).map(({ id, label, Icon }) => (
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
      {error ? <p className="field-error">{error}</p> : null}

      {dialog ? (
        <ScheduleInspectionDialog
          existing={null}
          startNow={dialog === "new"}
          onCancel={() => setDialog("")}
          onSaved={(saved) => {
            setDialog("");
            void load();
            if (dialog === "new") navigate(`/fire-prevention/inspections?inspection=${encodeURIComponent(saved.id)}`);
          }}
        />
      ) : null}

      {loading ? (
        <article className="panel">
          <p className="field-hint">Loading...</p>
        </article>
      ) : null}

      {!loading && tab === "inspections" ? (
        <article className="panel">
          <div className="properties-view-toggle">
            <button
              type="button"
              className={`secondary-button compact-button maintenance-icon-button ${view === "list" ? "department-toggle-active" : ""}`}
              onClick={() => setView("list")}
            >
              <List size={14} aria-hidden="true" /> List
            </button>
            <button
              type="button"
              className={`secondary-button compact-button maintenance-icon-button ${view === "calendar" ? "department-toggle-active" : ""}`}
              onClick={() => setView("calendar")}
            >
              <CalendarDays size={14} aria-hidden="true" /> Calendar
            </button>
          </div>
          {view === "list" ? (
            <ModuleTable
              tableId="prevention-inspections"
              toolbarStart={toolbar}
              columns={columns}
              rows={filtered}
              rowKey={(row) => row.id}
              onRowClick={(row) => openInspection(row.id)}
              emptyText={rows.length === 0 ? "No inspections yet." : "No inspections match this filter."}
              defaultSort={{ id: "scheduled", direction: "desc" }}
            />
          ) : (
            <WeekCalendar rows={rows.filter((row) => row.status !== "Cancelled")} onOpen={openInspection} />
          )}
        </article>
      ) : null}

      {!loading && tab === "templates" && canManage ? (
        <article className="panel">
          <ModuleTable
            tableId="prevention-inspection-templates"
            columns={templateColumns}
            rows={templates}
            rowKey={(row) => row.id}
            onRowClick={(row) => setBuilder({ template: row })}
            emptyText="No templates yet. Click New Template to build one."
            defaultSort={{ id: "name", direction: "asc" }}
          />
        </article>
      ) : null}

      {!loading && tab === "schedules" ? (
        <article className="panel">
          {overdue.length > 0 ? (
            <div className="inspection-schedule-group">
              <h3>Past Due</h3>
              <ul className="property-preplan-list">{overdue.map(scheduleRow)}</ul>
            </div>
          ) : null}
          {upcoming.length === 0 && overdue.length === 0 ? <p className="field-hint">Nothing is scheduled.</p> : null}
          {[...groups.entries()].map(([day, items]) => (
            <div key={day || "none"} className="inspection-schedule-group">
              <h3>{day ? `${formatDateKey(day)}${day === today ? " (Today)" : ""}` : "No date yet"}</h3>
              <ul className="property-preplan-list">{items.map(scheduleRow)}</ul>
            </div>
          ))}
        </article>
      ) : null}

      {!loading && tab === "settings" ? (
        <article className="panel">
          <p className="field-hint">These lists are fixed for now. They become editable in Department Settings in the next build stage (W8).</p>
          <div className="inspection-settings-lists">
            <div>
              <h3>Inspection Types</h3>
              <ul>
                {(options?.inspectionTypes ?? []).map((value) => (
                  <li key={value}>{value}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Statuses</h3>
              <ul>
                {(options?.statuses ?? []).map((value) => (
                  <li key={value}>
                    <span className={`tone ${statusTone(value)}`}>{value}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Inspection Districts</h3>
              <ul>
                {(options?.districts ?? []).length === 0 ? <li className="field-hint">None yet. Draw District areas in Maps.</li> : null}
                {(options?.districts ?? []).map((value) => (
                  <li key={value}>{value}</li>
                ))}
              </ul>
            </div>
          </div>
        </article>
      ) : null}
    </section>
  );
}
