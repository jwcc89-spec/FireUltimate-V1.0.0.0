import { useEffect, useState } from "react";
import type { ChecklistTemplate } from "../../api/checklists";
import {
  getInspectionOptions,
  getInspectionTemplates,
  scheduleInspection,
  updateFireInspection,
  type InspectionInput,
  type InspectionOptions,
  type InspectionSummary,
} from "../../api/fireInspections";
import { getProperties, type PropertySummary } from "../../api/prevention";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, normalizeTime24, toOptions, todayKey } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";

function inputOf(existing: InspectionSummary | null, propertyId: string): InspectionInput {
  if (existing) {
    return {
      propertyId: existing.propertyId,
      inspectionType: existing.inspectionType,
      templateId: existing.templateId,
      receivedOn: existing.receivedOn,
      scheduledOn: existing.scheduledOn,
      scheduledTime: existing.scheduledTime,
      leadInspector: existing.leadInspector,
      otherInspectors: existing.otherInspectors,
      reason: existing.reason,
      district: existing.district,
      division: existing.division,
      station: existing.station,
      shift: existing.shift,
      unit: existing.unit,
    };
  }
  return {
    propertyId,
    inspectionType: "",
    templateId: "",
    receivedOn: todayKey(),
    scheduledOn: "",
    scheduledTime: "",
    leadInspector: "",
    otherInspectors: [],
    reason: "",
    district: "",
    division: "",
    station: "",
    shift: "",
    unit: "",
  };
}

function propertyLabel(row: PropertySummary): string {
  const address = [row.address, row.unit].filter(Boolean).join(" ");
  return row.name ? `${address} (${row.name})` : address;
}

/**
 * Schedule Inspection (ESO fields with our dropdowns), or edit one that is scheduled. "New Inspection" uses the
 * same form with startNow, which opens it In Progress for today.
 */
export function ScheduleInspectionDialog({
  existing,
  propertyId = "",
  startNow = false,
  onCancel,
  onSaved,
}: {
  existing: InspectionSummary | null;
  propertyId?: string;
  startNow?: boolean;
  onCancel: () => void;
  onSaved: (saved: InspectionSummary) => void;
}) {
  const [draft, setDraft] = useState<InspectionInput>(() => inputOf(existing, propertyId));
  const [options, setOptions] = useState<InspectionOptions | null>(null);
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [loadError, setLoadError] = useState("");
  const { saving, error, run } = useDialogSave();

  useEffect(() => {
    let active = true;
    void Promise.all([getInspectionOptions(), getInspectionTemplates(), getProperties()])
      .then(([nextOptions, nextTemplates, nextProperties]) => {
        if (!active) return;
        setOptions(nextOptions);
        setTemplates(nextTemplates.filter((template) => template.enabled));
        setProperties(nextProperties);
        if (!existing) {
          setDraft((current) => ({
            ...current,
            leadInspector: current.leadInspector || nextOptions.me,
            templateId: current.templateId || nextTemplates.find((template) => template.enabled)?.id || "",
            ...(startNow ? { scheduledOn: todayKey() } : {}),
          }));
        }
      })
      .catch((failure) => {
        if (active) setLoadError(errorText(failure, "Could not load the form lists."));
      });
    return () => {
      active = false;
    };
  }, [existing, startNow]);

  const set = (patch: Partial<InspectionInput>) => setDraft((current) => ({ ...current, ...patch }));
  const toggleOther = (name: string) =>
    set({
      otherInspectors: draft.otherInspectors.includes(name)
        ? draft.otherInspectors.filter((entry) => entry !== name)
        : [...draft.otherInspectors, name],
    });

  const save = () =>
    void run(async () => {
      const input = { ...draft, scheduledTime: draft.scheduledTime ? normalizeTime24(draft.scheduledTime) || draft.scheduledTime : "" };
      const saved = existing ? await updateFireInspection(existing.id, input) : await scheduleInspection({ ...input, startNow });
      onSaved(saved);
    }, "Could not save the inspection.");

  const select = (inputId: string, value: string, list: string[], onChange: (value: string) => void, placeholder = "Select") => (
    <NerisFlatSingleOptionSelect
      inputId={inputId}
      value={value}
      options={toOptions(list.includes(value) || !value ? list : [value, ...list])}
      usePortal
      allowClear
      placeholder={placeholder}
      onChange={onChange}
    />
  );

  const dateWithToday = (key: "receivedOn" | "scheduledOn", label: string) => (
    <label>
      {label}
      <span className="inspection-date-row">
        <input type="date" value={draft[key]} onChange={(event) => set({ [key]: event.target.value })} />
        <button type="button" className="secondary-button compact-button" onClick={() => set({ [key]: todayKey() })}>
          Today
        </button>
      </span>
    </label>
  );

  const people = options?.people ?? [];
  const otherChoices = [...new Set([...people, ...draft.otherInspectors])].filter((name) => name !== draft.leadInspector);

  return (
    <EditDialog
      title={existing ? `Edit ${existing.inspectionNumber}` : startNow ? "New Inspection" : "Schedule Inspection"}
      error={loadError || error}
      saving={saving}
      onSave={save}
      onCancel={onCancel}
    >
      <label className="property-form-wide">
        Property *
        <NerisFlatSingleOptionSelect
          inputId="inspection-property"
          value={draft.propertyId}
          options={properties.map((row) => ({ value: row.id, label: propertyLabel(row) })).sort((a, b) => a.label.localeCompare(b.label))}
          usePortal
          disabled={Boolean(existing) || Boolean(propertyId)}
          placeholder={properties.length === 0 ? "Loading..." : "Search an address or name"}
          onChange={(value) => set({ propertyId: value })}
        />
      </label>
      <label>
        Inspection Type *
        {select("inspection-type", draft.inspectionType, options?.inspectionTypes ?? [], (value) => set({ inspectionType: value }))}
      </label>
      <label>
        Template
        <NerisFlatSingleOptionSelect
          inputId="inspection-template"
          value={draft.templateId}
          options={templates.map((template) => ({ value: template.id, label: template.name }))}
          usePortal
          allowClear
          placeholder="No checklist"
          onChange={(value) => set({ templateId: value })}
        />
      </label>
      {dateWithToday("receivedOn", "Received Date")}
      {dateWithToday("scheduledOn", "Scheduled Date")}
      <label>
        Scheduled Time (24-hour)
        <input
          type="text"
          inputMode="numeric"
          placeholder="HH:MM"
          value={draft.scheduledTime}
          onChange={(event) => set({ scheduledTime: event.target.value })}
          onBlur={() => set({ scheduledTime: normalizeTime24(draft.scheduledTime) || draft.scheduledTime })}
        />
      </label>
      <label>
        Lead Inspector
        {select("inspection-lead", draft.leadInspector, people, (value) => set({ leadInspector: value }))}
      </label>
      <label className="property-form-wide">
        Complaint or Review Reason
        <textarea rows={2} value={draft.reason} onChange={(event) => set({ reason: event.target.value })} />
      </label>
      <label>
        Inspection District
        {select("inspection-district", draft.district, options?.districts ?? [], (value) => set({ district: value }), "From the map if blank")}
      </label>
      <label>
        Division
        <input type="text" value={draft.division} onChange={(event) => set({ division: event.target.value })} />
      </label>
      <label>
        Station
        {select("inspection-station", draft.station, options?.stations ?? [], (value) => set({ station: value }))}
      </label>
      <label>
        Shift
        {select("inspection-shift", draft.shift, options?.shifts ?? [], (value) => set({ shift: value }))}
      </label>
      <label>
        Unit
        {select("inspection-unit", draft.unit, options?.units ?? [], (value) => set({ unit: value }))}
      </label>
      <fieldset className="property-form-wide inspection-others">
        <legend>Other Inspectors</legend>
        {otherChoices.length === 0 ? <span className="field-hint">No other people in this department yet.</span> : null}
        {otherChoices.map((name) => (
          <label key={name} className="property-import-skip">
            <input type="checkbox" checked={draft.otherInspectors.includes(name)} onChange={() => toggleOther(name)} />
            {name}
          </label>
        ))}
      </fieldset>
      <p className="field-hint property-form-wide">
        District and station fill in from the map areas around the property's pin when left blank.
      </p>
    </EditDialog>
  );
}
