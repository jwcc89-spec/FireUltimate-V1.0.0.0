import { type ReactNode, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { EmsAgencySettings, EmsLists, EmsPayload, EmsRow, EmsValue } from "../../api/ems";
import { NerisFlatMultiOptionSelect, NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import type { ModuleLookups } from "../../moduleLookups";
import {
  CREW_GROUP,
  HOME_MEDS_GROUP,
  ageFromBirthDate,
  asList,
  asText,
  capabilityForUnitType,
  fieldKind,
  fieldLabel,
  fieldMaxLength,
  fieldOptions,
  isStateRequired,
  rowsOf,
  type EmsFieldDef,
} from "../../ems/emsForm";
import type { NemsisOption } from "../../ems/nemsisElements.generated";
import { newRowId } from "./emsRows";

/** Short lists show as buttons, like the NERIS form; long ones as a searchable dropdown. */
const MAX_PILL_OPTIONS = 5;

export interface EmsFieldContext {
  payload: EmsPayload;
  disabled: boolean;
  lookups: ModuleLookups;
  lists: EmsLists;
  settings: EmsAgencySettings | null;
  patch: (changes: EmsPayload) => void;
  /** The whole report, when `payload` is one row (a vital set, medication, procedure or signature). */
  root?: EmsPayload;
}

const pad = (value: number) => String(value).padStart(2, "0");

function nowLocalStamp(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** "1335", "13:35", "133512" or "13:35:12" to "13:35:00" / "13:35:12"; "" when not a 24-hour time. */
function normalizeClock(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length < 3 || digits.length > 6 || digits.length === 5) return "";
  const hasSeconds = digits.length === 6;
  const hourDigits = hasSeconds ? digits.slice(0, 2) : digits.slice(0, digits.length - 2);
  const minuteDigits = hasSeconds ? digits.slice(2, 4) : digits.slice(-2);
  const hours = Number(hourDigits);
  const minutes = Number(minuteDigits);
  const seconds = hasSeconds ? Number(digits.slice(4)) : 0;
  if (hours > 23 || minutes > 59 || seconds > 59) return "";
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}


function ChoiceButtons({
  label,
  options,
  selected,
  disabled,
  onToggle,
}: {
  label: string;
  options: NemsisOption[];
  selected: string[];
  disabled: boolean;
  onToggle: (code: string) => void;
}) {
  return (
    <div className="neris-single-choice-row" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`neris-single-choice-button${selected.includes(option.value) ? " selected" : ""}`}
          disabled={disabled}
          onClick={() => onToggle(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function TimeInput({
  inputId,
  value,
  disabled,
  onChange,
}: {
  inputId: string;
  value: string;
  disabled: boolean;
  onChange: (next: string) => void;
}) {
  const [datePart, timePart] = value ? value.split("T") : ["", ""];
  const [timeText, setTimeText] = useState(timePart ?? "");
  const [timeError, setTimeError] = useState("");

  const commit = (nextDate: string, nextTime: string) => {
    if (!nextDate && !nextTime) {
      onChange("");
      return;
    }
    const clock = normalizeClock(nextTime);
    if (nextTime && !clock) {
      setTimeError("Use 24-hour time, for example 1335 or 13:35:20.");
      return;
    }
    setTimeError("");
    const today = nowLocalStamp().slice(0, 10);
    onChange(`${nextDate || today}T${clock || "00:00:00"}`);
  };

  return (
    <>
      <div className="ems-time-row">
        <input
          id={inputId}
          type="date"
          value={datePart ?? ""}
          disabled={disabled}
          onChange={(event) => commit(event.target.value, timeText)}
        />
        <input
          type="text"
          inputMode="numeric"
          placeholder="HH:MM:SS"
          aria-label="Time (24-hour)"
          value={timeText}
          disabled={disabled}
          onChange={(event) => setTimeText(event.target.value)}
          onBlur={() => commit(datePart ?? "", timeText)}
        />
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={disabled}
          onClick={() => onChange(nowLocalStamp())}
        >
          Now
        </button>
      </div>
      {timeError ? <small className="field-error">{timeError}</small> : null}
    </>
  );
}

const KG_PER_LB = 0.45359237;

function WeightInput({ inputId, value, disabled, onChange }: { inputId: string; value: string; disabled: boolean; onChange: (kg: string) => void }) {
  const kg = Number(value);
  const pounds = value && Number.isFinite(kg) ? String(Math.round(kg / KG_PER_LB)) : "";
  return (
    <div className="ems-weight-row">
      <label className="ems-unit-input">
        <input id={inputId} type="number" inputMode="decimal" min={0} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
        <span>kg</span>
      </label>
      <label className="ems-unit-input">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          aria-label="Weight in pounds"
          value={pounds}
          disabled={disabled}
          onChange={(event) => {
            const next = Number(event.target.value);
            onChange(event.target.value && Number.isFinite(next) ? String(Math.round(next * KG_PER_LB * 10) / 10) : "");
          }}
        />
        <span>lbs</span>
      </label>
    </div>
  );
}

/** One form field. Codes are stored as NEMSIS values; labels only live in the UI. */
export function EmsField({
  field,
  context,
  notApplicable = false,
}: {
  field: EmsFieldDef;
  context: EmsFieldContext;
  notApplicable?: boolean;
}) {
  const { payload, disabled, patch } = context;
  const kind = fieldKind(field);
  const label = fieldLabel(field);
  const inputId = `ems-${field.key.replace(/\./g, "-")}`;
  const value = payload[field.key];
  const text = asText(value);
  const options = fieldOptions(field);
  const maxLength = fieldMaxLength(field.key);
  const set = (next: EmsValue) => patch({ [field.key]: next });
  const className = `ems-field${field.half ? " ems-field-half" : ""}${notApplicable ? " ems-field-na" : ""}`;

  if (notApplicable) {
    return (
      <div className={className}>
        <span className="ems-field-label">{label}</span>
        <div className="ems-na-line" aria-label={`${label}: not applicable`}>
          Not Applicable
        </div>
      </div>
    );
  }

  let control: ReactNode;
  if (kind === "readonly") {
    control = <p className="ems-readonly-value">{text || "—"}</p>;
  } else if (kind === "crew") {
    const crew = rowsOf(context.root ?? payload, CREW_GROUP)
      .map((row) => asText(row["eCrew.01"]))
      .filter(Boolean);
    control = (
      <NerisFlatSingleOptionSelect
        inputId={inputId}
        value={text}
        options={crew.map((name) => ({ value: name, label: name }))}
        usePortal
        allowClear
        disabled={disabled}
        placeholder={crew.length ? "Pick a crew member" : "Add crew on the Incident tab first"}
        onChange={set}
      />
    );
  } else if (kind === "weight") {
    control = <WeightInput inputId={inputId} value={text} disabled={disabled} onChange={set} />;
  } else if (kind === "time") {
    // Keyed by the saved value so the typed time resets when Now or a reload changes it.
    control = <TimeInput key={text} inputId={inputId} value={text} disabled={disabled} onChange={set} />;
  } else if (kind === "date") {
    control = (
      <input
        id={inputId}
        type="date"
        value={text}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          const changes: EmsPayload = { [field.key]: next };
          if (field.key === "ePatient.17") {
            const age = ageFromBirthDate(next);
            if (age) Object.assign(changes, { "ePatient.15": age.age, "ePatient.16": age.units });
          }
          patch(changes);
        }}
      />
    );
  } else if (kind === "number") {
    control = (
      <input
        id={inputId}
        type="number"
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(event) => set(event.target.value)}
      />
    );
  } else if (kind === "textarea") {
    control = (
      <textarea id={inputId} rows={4} value={text} maxLength={maxLength} disabled={disabled} onChange={(event) => set(event.target.value)} />
    );
  } else if (kind === "unit") {
    const unitOptions = context.lookups.apparatus.map((unit) => ({ value: unit.unitId, label: unit.label }));
    control = (
      <NerisFlatSingleOptionSelect
        inputId={inputId}
        value={text}
        options={unitOptions}
        usePortal
        allowClear
        disabled={disabled}
        placeholder="Pick the unit"
        createOption={{ label: "Use this unit", onCreate: (typed) => set(typed.trim()) }}
        onChange={(next) => {
          const changes: EmsPayload = { [field.key]: next };
          const configured = context.settings?.units.find((unit) => unit.unitId === next);
          const apparatus = context.lookups.apparatus.find((unit) => unit.unitId === next);
          if (next && !asText(payload["eResponse.14"])) changes["eResponse.14"] = configured?.callSign || next;
          const capability = configured?.capability || capabilityForUnitType(apparatus?.unitType ?? "");
          if (next && capability && !asText(payload["eResponse.07"])) changes["eResponse.07"] = capability;
          patch(changes);
        }}
      />
    );
  } else if (kind === "destination") {
    const destinations = context.lists.destinations ?? [];
    control = (
      <NerisFlatSingleOptionSelect
        inputId={inputId}
        value={text}
        options={destinations.map((item) => ({ value: item.label, label: item.label }))}
        usePortal
        allowClear
        disabled={disabled}
        placeholder="Pick a hospital or type a name"
        createOption={{ label: "Use this name", onCreate: (typed) => set(typed.trim()) }}
        onChange={(next) => {
          const picked = destinations.find((item) => item.label === next);
          const details = (picked?.details ?? {}) as Record<string, unknown>;
          const changes: EmsPayload = { [field.key]: next };
          if (picked) {
            if (picked.code) changes["eDisposition.02"] = picked.code;
            changes["eDisposition.03"] = String(details.address ?? "");
            changes["eDisposition.04"] = String(details.city ?? "");
            changes["eDisposition.05"] = String(details.state ?? "");
            changes["eDisposition.06"] = String(details.county ?? "");
            changes["eDisposition.07"] = String(details.zip ?? "");
            if (details.type) changes["eDisposition.21"] = String(details.type);
          }
          patch(changes);
        }}
      />
    );
  } else if (kind === "select") {
    const quick = (field.quick ?? []).map((code) => options.find((option) => option.value === code)).filter((option): option is NemsisOption => Boolean(option));
    if (options.length <= MAX_PILL_OPTIONS) {
      control = (
        <ChoiceButtons label={label} options={options} selected={text ? [text] : []} disabled={disabled} onToggle={(code) => set(code === text ? "" : code)} />
      );
    } else if (quick.length > 0) {
      const quickCodes = new Set(quick.map((option) => option.value));
      const others = options.filter((option) => !quickCodes.has(option.value));
      control = (
        <div className="ems-quick-row">
          <ChoiceButtons label={label} options={quick} selected={text ? [text] : []} disabled={disabled} onToggle={(code) => set(code === text ? "" : code)} />
          <div className={`ems-quick-other${text && !quickCodes.has(text) ? " selected" : ""}`}>
            <NerisFlatSingleOptionSelect
              inputId={inputId}
              value={quickCodes.has(text) ? "" : text}
              options={others}
              usePortal
              allowClear
              disabled={disabled}
              placeholder="Other…"
              onChange={set}
            />
          </div>
        </div>
      );
    } else {
      control = (
        <NerisFlatSingleOptionSelect
          inputId={inputId}
          value={text}
          options={options}
          usePortal
          allowClear
          disabled={disabled}
          placeholder={`Select ${label.toLowerCase()}`}
          onChange={set}
        />
      );
    }
  } else if (kind === "multi") {
    const selected = asList(value);
    const known = new Set(options.map((option) => option.value));
    const none = options.find((option) => /^None\b/.test(option.label));
    control =
      options.length <= MAX_PILL_OPTIONS + 1 ? (
        <ChoiceButtons
          label={label}
          options={options}
          selected={selected}
          disabled={disabled}
          onToggle={(code) => set(selected.includes(code) ? selected.filter((entry) => entry !== code) : [...selected, code])}
        />
      ) : (
        <div className="ems-quick-row">
          {none ? (
            <ChoiceButtons
              label={label}
              options={[none]}
              selected={selected}
              disabled={disabled}
              onToggle={(code) => set(selected.includes(code) ? [] : [code])}
            />
          ) : null}
          <div className="ems-quick-other">
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={selected.join(",")}
              options={options}
              usePortal
              disabled={disabled}
              placeholder={`Select ${label.toLowerCase()}`}
              searchPlaceholder="Search..."
              onChange={(next) => set(next.split(",").filter((code) => known.has(code)))}
            />
          </div>
        </div>
      );
  } else {
    control = (
      <input
        id={inputId}
        type="text"
        value={text}
        maxLength={maxLength}
        placeholder={field.placeholder}
        disabled={disabled}
        onChange={(event) => set(event.target.value)}
      />
    );
  }

  const filled = text !== "" && kind !== "readonly";
  return (
    <div className={className}>
      <label htmlFor={inputId} className="ems-field-label">
        {label}
        {isStateRequired(field.key) ? <span className={`ems-required${filled ? " done" : ""}`} aria-label="required" /> : null}
      </label>
      {control}
      {field.hint ? <small className="field-hint">{field.hint}</small> : null}
    </div>
  );
}


/** eCrew: who was on the unit, their level and role. The Primary role fills the list's Provider column. */
export function CrewTable({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const rows = rowsOf(payload, CREW_GROUP);
  const levels = fieldOptions({ key: "eCrew.02" }).filter((option) => !option.value.startsWith("88"));
  const roles = fieldOptions({ key: "eCrew.03" });
  const people = context.lookups.personnel.map((name) => ({ value: name, label: name }));
  const write = (next: EmsRow[]) => patch({ [CREW_GROUP]: next });
  const update = (id: string, changes: Partial<EmsRow>) =>
    write(rows.map((row) => (row.id === id ? ({ ...row, ...changes } as EmsRow) : row)));
  const pickPerson = (id: string, name: string) => {
    const configured = context.settings?.crew.find((member) => member.name === name);
    const row = rows.find((entry) => entry.id === id);
    update(id, {
      "eCrew.01": name,
      ...(configured?.level && !asText(row?.["eCrew.02"]) ? { "eCrew.02": configured.level } : {}),
    });
  };

  return (
    <div className="ems-table-block">
      {rows.length === 0 ? <p className="field-hint">No crew added yet.</p> : null}
      {rows.map((row, index) => (
        <div key={row.id} className="ems-crew-row">
          <div>
            <label htmlFor={`ems-crew-${row.id}`}>Crew Member {index + 1} *</label>
            <NerisFlatSingleOptionSelect
              inputId={`ems-crew-${row.id}`}
              value={asText(row["eCrew.01"])}
              options={people}
              usePortal
              disabled={disabled}
              placeholder="Pick or type a name"
              createOption={{ label: "Use this name", onCreate: (typed) => pickPerson(row.id, typed.trim()) }}
              onChange={(name) => pickPerson(row.id, name)}
            />
          </div>
          <div>
            <label htmlFor={`ems-crew-level-${row.id}`}>Level *</label>
            <NerisFlatSingleOptionSelect
              inputId={`ems-crew-level-${row.id}`}
              value={asText(row["eCrew.02"])}
              options={levels}
              usePortal
              disabled={disabled}
              placeholder="Select level"
              onChange={(code) => update(row.id, { "eCrew.02": code })}
            />
          </div>
          <div>
            <label htmlFor={`ems-crew-role-${row.id}`}>Role *</label>
            <NerisFlatMultiOptionSelect
              inputId={`ems-crew-role-${row.id}`}
              value={asList(row["eCrew.03"]).join(",")}
              options={roles}
              usePortal
              disabled={disabled}
              placeholder="Select role(s)"
              onChange={(next) => update(row.id, { "eCrew.03": next.split(",").filter(Boolean) })}
            />
          </div>
          <button
            type="button"
            className="secondary-button compact-button ems-row-remove"
            aria-label={`Remove crew member ${index + 1}`}
            disabled={disabled}
            onClick={() => write(rows.filter((entry) => entry.id !== row.id))}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled}
        onClick={() => write([...rows, { id: newRowId(), "eCrew.01": "", "eCrew.02": "", "eCrew.03": [] }])}
      >
        <Plus size={14} aria-hidden="true" /> Add Crew Member
      </button>
    </div>
  );
}

/** eHistory current medications. The name is free text until RxNorm lookup is added (eHistory.12 needs a code). */
export function HomeMedsTable({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const rows = rowsOf(payload, HOME_MEDS_GROUP);
  const units = fieldOptions({ key: "eHistory.14" });
  const routes = fieldOptions({ key: "eHistory.15" });
  const write = (next: EmsRow[]) => patch({ [HOME_MEDS_GROUP]: next });
  const update = (id: string, changes: Partial<EmsRow>) =>
    write(rows.map((row) => (row.id === id ? ({ ...row, ...changes } as EmsRow) : row)));

  return (
    <div className="ems-table-block">
      {rows.length === 0 ? <p className="field-hint">No home medications listed.</p> : null}
      {rows.map((row, index) => (
        <div key={row.id} className="ems-med-row">
          <div>
            <label htmlFor={`ems-med-${row.id}`}>Medication {index + 1}</label>
            <input
              id={`ems-med-${row.id}`}
              type="text"
              value={asText(row["custom.medicationName"])}
              disabled={disabled}
              placeholder="Name"
              onChange={(event) => update(row.id, { "custom.medicationName": event.target.value })}
            />
          </div>
          <div>
            <label htmlFor={`ems-med-dose-${row.id}`}>Dose</label>
            <input
              id={`ems-med-dose-${row.id}`}
              type="number"
              value={asText(row["eHistory.13"])}
              disabled={disabled}
              onChange={(event) => update(row.id, { "eHistory.13": event.target.value })}
            />
          </div>
          <div>
            <label htmlFor={`ems-med-unit-${row.id}`}>Unit</label>
            <NerisFlatSingleOptionSelect
              inputId={`ems-med-unit-${row.id}`}
              value={asText(row["eHistory.14"])}
              options={units}
              usePortal
              allowClear
              disabled={disabled}
              placeholder="Unit"
              onChange={(code) => update(row.id, { "eHistory.14": code })}
            />
          </div>
          <div>
            <label htmlFor={`ems-med-route-${row.id}`}>Route</label>
            <NerisFlatSingleOptionSelect
              inputId={`ems-med-route-${row.id}`}
              value={asText(row["eHistory.15"])}
              options={routes}
              usePortal
              allowClear
              disabled={disabled}
              placeholder="Route"
              onChange={(code) => update(row.id, { "eHistory.15": code })}
            />
          </div>
          <button
            type="button"
            className="secondary-button compact-button ems-row-remove"
            aria-label={`Remove medication ${index + 1}`}
            disabled={disabled}
            onClick={() => write(rows.filter((entry) => entry.id !== row.id))}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled}
        onClick={() => write([...rows, { id: newRowId(), "custom.medicationName": "", "eHistory.13": "", "eHistory.14": "", "eHistory.15": "" }])}
      >
        <Plus size={14} aria-hidden="true" /> Add Medication
      </button>
    </div>
  );
}
