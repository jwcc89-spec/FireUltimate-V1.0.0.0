import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Paperclip, Plus, Search, Trash2, X } from "lucide-react";
import {
  getEmsScheduleCrew,
  lookupEmsAddress,
  type EmsAgencySettings,
  type EmsLists,
  type EmsPayload,
  type EmsRow,
  type EmsScheduleCrew,
  type EmsValue,
} from "../../api/ems";
import { timeWarnings } from "../../ems/emsClinical";
import { NerisFlatMultiOptionSelect, NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import type { ModuleLookups } from "../../moduleLookups";
import {
  ADDRESS_LOOKUP,
  COUNTRY_FOR_STATE,
  CREW_GROUP,
  HOME_MEDS_GROUP,
  HOME_MED_NONE_REPORTED,
  SYMPTOMS_NOT_PRESENT_KEY,
  NON_CREW_GROUP,
  ageFromBirthDate,
  asList,
  asText,
  capabilityForUnitType,
  fieldKind,
  fieldLabel,
  fieldMaxLength,
  fieldOptions,
  isStateRequired,
  nemsisElement,
  optionLabel,
  rowsOf,
  buttonChoices,
  FILE_COMPANIONS,
  MAX_FILE_BYTES,
  type EmsFieldDef,
} from "../../ems/emsForm";
import type { NemsisOption } from "../../ems/nemsisElements.generated";
import { newRowId } from "./emsRows";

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

/** A full date with a 4-digit year from 1900 on; the date box reports "0002-..." while the year is still being typed. */
const COMPLETE_DATE = /^(19|20)\d{2}-\d{2}-\d{2}$/;

/** The date a new time on this chart most likely belongs to: the dispatch (or call received) date, else today. */
function chartDate(root: EmsPayload): string {
  for (const key of ["eTimes.03", "eTimes.01", "eTimes.05", "eTimes.06"]) {
    const match = asText(root[key]).match(/^(\d{4}-\d{2}-\d{2})T/);
    if (match) return match[1];
  }
  return nowLocalStamp().slice(0, 10);
}

/** Time first, then date (ESO order). Leaving the time box fills the date from the chart when it is empty. */
function TimeInput({
  inputId,
  value,
  disabled,
  fallbackDate,
  onChange,
}: {
  inputId: string;
  value: string;
  disabled: boolean;
  fallbackDate: string;
  onChange: (next: string) => void;
}) {
  const [savedDate = "", savedTime = ""] = value ? value.split("T") : [];
  const [timeText, setTimeText] = useState(savedTime);
  const [dateText, setDateText] = useState(savedDate);
  const [timeError, setTimeError] = useState("");
  const [syncedValue, setSyncedValue] = useState(value);
  if (syncedValue !== value) {
    setSyncedValue(value);
    setTimeText(savedTime);
    setDateText(savedDate);
  }

  const commit = (nextDate: string, nextTime: string) => {
    // No clock means the field is blank. Do not keep a date alone as midnight —
    // that made "empty" times reappear and blocked clearing by deleting the time.
    if (!nextTime.trim()) {
      setTimeError("");
      setDateText("");
      if (value) onChange("");
      return;
    }
    const clock = normalizeClock(nextTime);
    if (!clock) {
      setTimeError("Use 24-hour time, for example 1335 or 13:35:20.");
      return;
    }
    setTimeError("");
    const date = COMPLETE_DATE.test(nextDate) ? nextDate : fallbackDate;
    const next = `${date}T${clock}`;
    if (next !== value) onChange(next);
  };

  return (
    <>
      <div className="ems-time-row">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          placeholder="HH:MM:SS"
          aria-label="Time (24-hour)"
          value={timeText}
          disabled={disabled}
          onChange={(event) => setTimeText(event.target.value)}
          onBlur={() => commit(dateText, timeText)}
        />
        <input
          type="date"
          aria-label="Date"
          value={dateText}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            setDateText(next);
            if (COMPLETE_DATE.test(next) && timeText) commit(next, timeText);
          }}
          onBlur={() => {
            if (!dateText || COMPLETE_DATE.test(dateText)) commit(dateText, timeText);
          }}
        />
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={disabled}
          onClick={() => onChange(nowLocalStamp())}
        >
          Now
        </button>
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={disabled || (!value && !timeText && !dateText)}
          onClick={() => {
            setTimeText("");
            setDateText("");
            setTimeError("");
            if (value) onChange("");
          }}
        >
          Clear
        </button>
      </div>
      {timeError ? <small className="field-error">{timeError}</small> : null}
    </>
  );
}

/** Feet and inches on screen; saved as total inches. */
function HeightInput({ inputId, value, disabled, onChange }: { inputId: string; value: string; disabled: boolean; onChange: (inches: string) => void }) {
  const total = Number(value);
  const known = value !== "" && Number.isFinite(total);
  const feet = known ? String(Math.floor(total / 12)) : "";
  const inches = known ? String(Math.round(total % 12)) : "";
  const write = (nextFeet: string, nextInches: string) => {
    if (nextFeet === "" && nextInches === "") return onChange("");
    const sum = (Number(nextFeet) || 0) * 12 + (Number(nextInches) || 0);
    onChange(Number.isFinite(sum) && sum > 0 ? String(sum) : "");
  };
  return (
    <div className="ems-weight-row">
      <label className="ems-unit-input">
        <input id={inputId} type="number" inputMode="numeric" min={0} max={8} value={feet} disabled={disabled} onChange={(event) => write(event.target.value, inches)} />
        <span>ft</span>
      </label>
      <label className="ems-unit-input">
        <input type="number" inputMode="numeric" min={0} max={11} aria-label="Height inches" value={inches} disabled={disabled} onChange={(event) => write(feet || "0", event.target.value)} />
        <span>in</span>
      </label>
    </div>
  );
}

/** Search button beside County: fills city, state, county, ZIP and country from the street and ZIP (US Census). */
function AddressLookupButton({ countyKey, context }: { countyKey: string; context: EmsFieldContext }) {
  const keys = ADDRESS_LOOKUP[countyKey];
  const { payload, disabled, patch } = context;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (!keys) return null;
  const street = asText(payload[keys.street]).trim();
  const zip = asText(payload[keys.zip]).trim();
  const city = asText(payload[keys.city]).trim();
  const ready = street.length >= 3 && (zip.length >= 5 || city.length >= 2);
  const run = async () => {
    setBusy(true);
    setNote("");
    try {
      const found = await lookupEmsAddress({ street, zip, city, state: asText(payload[keys.state]) });
      if (!found.found) {
        setNote("No match. Check the street and ZIP.");
        return;
      }
      patch({
        ...(found.city ? { [keys.city]: found.city } : {}),
        ...(found.state ? { [keys.state]: found.state } : {}),
        ...(found.county ? { [countyKey]: found.county } : {}),
        ...(found.zip ? { [keys.zip]: found.zip } : {}),
        [keys.country]: "US",
      });
    } catch (lookupError) {
      setNote(lookupError instanceof Error ? lookupError.message : "The lookup did not answer. Fill the fields by hand.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className="secondary-button compact-button ems-lookup-button"
        aria-label="Look up city, state and county from the street and ZIP"
        title="Fill city, state, county and country from the street and ZIP"
        disabled={disabled || busy || !ready}
        onClick={() => void run()}
      >
        <Search size={14} aria-hidden="true" />
      </button>
      {note ? <small className="field-hint ems-lookup-note">{note}</small> : null}
    </>
  );
}

/** True when the text fits the NEMSIS pattern for the element (the XSD pattern must match the whole text). */
function matchesPattern(key: string, text: string): boolean {
  const pattern = nemsisElement(key)?.pattern;
  if (!pattern || !text) return true;
  try {
    return new RegExp(`^(?:${pattern})$`).test(text);
  } catch {
    return true;
  }
}

/** A repeating element with no code list: type one value, press Add, and the values show as chips. */
function ListInput({
  inputId,
  values,
  disabled,
  placeholder,
  check,
  elementKey,
  onChange,
}: {
  inputId: string;
  values: string[];
  disabled: boolean;
  placeholder?: string;
  check: boolean;
  elementKey: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const add = () => {
    const entry = draft.trim();
    if (!entry) return;
    if (check && !matchesPattern(elementKey, entry)) {
      setError(`That does not look right.${placeholder ? ` Example: ${placeholder}` : ""}`);
      return;
    }
    setError("");
    if (!values.includes(entry)) onChange([...values, entry]);
    setDraft("");
  };
  return (
    <div className="ems-list-input">
      {values.length > 0 ? (
        <ul className="ems-list-chips">
          {values.map((value) => (
            <li key={value}>
              <span>{value}</span>
              <button type="button" aria-label={`Remove ${value}`} disabled={disabled} onClick={() => onChange(values.filter((entry) => entry !== value))}>
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="ems-list-add">
        <input
          id={inputId}
          type="text"
          value={draft}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value);
            setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="secondary-button compact-button" disabled={disabled || !draft.trim()} onClick={add}>
          Add
        </button>
      </div>
      {error ? <small className="field-error">{error}</small> : null}
    </div>
  );
}

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });

/** A file kept inside the chart (as base64). Small files only: the whole chart is limited to about 1.5 MB. */
function FileInput({
  inputId,
  value,
  disabled,
  onPick,
}: {
  inputId: string;
  value: string;
  disabled: boolean;
  onPick: (file: { data: string; name: string; extension: string } | null) => void;
}) {
  const [error, setError] = useState("");
  const size = value ? Math.round((value.length * 3) / 4 / 1024) : 0;
  return (
    <div className="ems-file-input">
      {value ? (
        <div className="ems-file-chosen">
          <Paperclip size={14} aria-hidden="true" />
          <span>File attached ({size} KB)</span>
          <button type="button" className="secondary-button compact-button" disabled={disabled} onClick={() => onPick(null)}>
            Remove
          </button>
        </div>
      ) : (
        <input
          id={inputId}
          type="file"
          disabled={disabled}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > MAX_FILE_BYTES) {
              setError(`That file is ${Math.round(file.size / 1024)} KB. The limit is ${Math.round(MAX_FILE_BYTES / 1000)} KB.`);
              return;
            }
            try {
              const data = await readAsDataUrl(file);
              setError("");
              onPick({ data, name: file.name, extension: (file.name.split(".").pop() ?? "").toLowerCase() });
            } catch (readError) {
              setError(readError instanceof Error ? readError.message : "The file could not be read.");
            }
          }}
        />
      )}
      {error ? <small className="field-error">{error}</small> : null}
    </div>
  );
}

const KG_PER_LB = 0.45359237;

function WeightInput({ inputId, value, disabled, onChange }: { inputId: string; value: string; disabled: boolean; onChange: (kg: string) => void }) {
  const kg = Number(value);
  const pounds = value && Number.isFinite(kg) ? String(Math.round(kg / KG_PER_LB)) : "";
  return (
    <div className="ems-weight-row">
      <label className="ems-unit-input">
        <input
          id={inputId}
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
      <label className="ems-unit-input">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          aria-label="Weight in kilograms"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        <span>kg</span>
      </label>
    </div>
  );
}

/** One form field. Codes are stored as NEMSIS values; labels only live in the UI. */
export function EmsField({
  field,
  context,
  notApplicable = false,
  agencyRequired = false,
}: {
  field: EmsFieldDef;
  context: EmsFieldContext;
  notApplicable?: boolean;
  /** Agency-required (for example a vital box the department marked required). Shows the same red/green dot. */
  agencyRequired?: boolean;
}) {
  const { payload, disabled, patch } = context;
  const kind = fieldKind(field);
  const label = fieldLabel(field);
  const inputId = `ems-${field.key.replace(/\./g, "-")}`;
  const value = payload[field.key] ?? field.defaultValue;
  const text = asText(value);
  const options = fieldOptions(field);
  const maxLength = fieldMaxLength(field.key);
  const countryKey = COUNTRY_FOR_STATE[field.key];
  const set = (next: EmsValue) =>
    patch({
      [field.key]: next,
      ...(field.key === "ePatient.15" && !asText(payload["ePatient.16"]) ? { "ePatient.16": "2516009" } : {}),
      ...(countryKey && next && !asText(payload[countryKey]) ? { [countryKey]: "US" } : {}),
    });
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
  } else if (kind === "list") {
    control = (
      <ListInput
        inputId={inputId}
        values={asList(value)}
        disabled={disabled}
        placeholder={field.placeholder}
        check={Boolean(field.check)}
        elementKey={field.key}
        onChange={set}
      />
    );
  } else if (kind === "file") {
    const companions = FILE_COMPANIONS[field.key] ?? {};
    control = (
      <FileInput
        inputId={inputId}
        value={text}
        disabled={disabled}
        onPick={(file) =>
          patch({
            [field.key]: file?.data ?? "",
            ...(companions.type ? { [companions.type]: file?.extension ?? "" } : {}),
            ...(companions.name ? { [companions.name]: file?.name ?? "" } : {}),
          })
        }
      />
    );
  } else if (kind === "weight") {
    control = <WeightInput inputId={inputId} value={text} disabled={disabled} onChange={set} />;
  } else if (kind === "height") {
    control = <HeightInput inputId={inputId} value={text} disabled={disabled} onChange={set} />;
  } else if (kind === "time") {
    control = <TimeInput inputId={inputId} value={text} disabled={disabled} fallbackDate={chartDate(context.root ?? payload)} onChange={set} />;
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
  } else if (kind === "agency") {
    const agencies = context.settings?.otherAgencies ?? [];
    control = (
      <NerisFlatSingleOptionSelect
        inputId={inputId}
        value={text}
        options={agencies.map((agency) => ({ value: agency.name, label: agency.name }))}
        usePortal
        allowClear
        disabled={disabled}
        placeholder={agencies.length ? "Pick an agency or type a name" : "Type the agency name"}
        createOption={{ label: "Use this name", onCreate: (typed) => set(typed.trim()) }}
        onChange={(next) => {
          const picked = agencies.find((agency) => agency.name === next);
          patch({
            [field.key]: next,
            ...(picked?.agencyId ? { "eScene.03": picked.agencyId } : {}),
            ...(picked?.serviceType ? { "eScene.04": picked.serviceType } : {}),
          });
        }}
      />
    );
  } else if (kind === "destination") {
    control = <DestinationInput inputId={inputId} fieldKey={field.key} value={text} context={context} />;
  } else if (kind === "select") {
    const choices = buttonChoices(field, options);
    const dropdown = (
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
    control =
      text || !choices ? (
        dropdown
      ) : (
        <div className="ems-quick-row">
          <ChoiceButtons label={label} options={choices.buttons} selected={[]} disabled={disabled} onToggle={set} />
          {choices.rest.length > 0 ? (
            <div className="ems-other-button">
              <NerisFlatSingleOptionSelect inputId={inputId} value="" options={choices.rest} usePortal disabled={disabled} placeholder="Other" onChange={set} />
            </div>
          ) : null}
        </div>
      );
  } else if (kind === "multi") {
    const selected = asList(value);
    const known = new Set(options.map((option) => option.value));
    const choices = buttonChoices(field, options);
    const pick = (next: string) => set(next.split(",").filter((code) => known.has(code)));
    // Multi-select quick buttons stay up so the crew can tap several (e.g. Additional Response Mode).
    const toggleButton = (code: string) => set(selected.includes(code) ? selected.filter((entry) => entry !== code) : [...selected, code]);
    const buttonCodes = new Set(choices?.buttons.map((option) => option.value) ?? []);
    const otherSelected = selected.filter((code) => !buttonCodes.has(code));
    const pickOther = (next: string) => {
      const fromButtons = selected.filter((code) => buttonCodes.has(code));
      const fromOther = next.split(",").filter((code) => known.has(code) && !buttonCodes.has(code));
      set([...fromButtons, ...fromOther]);
    };
    control = !choices ? (
      <NerisFlatMultiOptionSelect
        inputId={inputId}
        value={selected.join(",")}
        options={options}
        usePortal
        disabled={disabled}
        placeholder={`Select ${label.toLowerCase()}`}
        searchPlaceholder="Search..."
        onChange={pick}
      />
    ) : (
      <div className="ems-quick-row">
        <ChoiceButtons label={label} options={choices.buttons} selected={selected} disabled={disabled} onToggle={toggleButton} />
        {choices.rest.length > 0 ? (
          <div className="ems-other-button">
            <NerisFlatMultiOptionSelect
              inputId={inputId}
              value={otherSelected.join(",")}
              options={choices.rest}
              usePortal
              disabled={disabled}
              placeholder="Other"
              searchPlaceholder="Search..."
              onChange={pickOther}
            />
          </div>
        ) : null}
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

  if (ADDRESS_LOOKUP[field.key]) {
    control = (
      <div className="ems-county-row">
        {control}
        <AddressLookupButton countyKey={field.key} context={context} />
      </div>
    );
  }

  const badFormat = Boolean(field.check) && kind === "text" && !matchesPattern(field.key, text);
  const filled =
    kind !== "readonly" &&
    (field.key === "eSituation.10"
      ? asList(value).length > 0 || asList(payload[SYMPTOMS_NOT_PRESENT_KEY]).length > 0
      : asList(value).length > 0 || text.trim() !== "");
  const timeWarning = kind === "time" && !context.root ? timeWarnings(payload).find((warning) => warning.key === field.key) : undefined;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="ems-field-label">
        {label}
        {(agencyRequired || (isStateRequired(field.key) && !field.notRequiredWhen?.(payload))) ? (
          <span className={`ems-required${filled ? " done" : ""}`} aria-label="required" />
        ) : null}
      </label>
      {control}
      {timeWarning ? <small className="field-warning">{timeWarning.message}</small> : null}
      {badFormat ? <small className="field-error">That does not look right.{field.placeholder ? ` Example: ${field.placeholder}` : ""}</small> : null}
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
    const configured =
      context.settings?.crew.find((member) => member.name === name) ??
      context.settings?.memberLevels?.find((member) => member.name === name);
    const row = rows.find((entry) => entry.id === id);
    update(id, {
      "eCrew.01": name,
      ...(configured?.level && !asText(row?.["eCrew.02"]) ? { "eCrew.02": configured.level } : {}),
    });
  };

  const unitId = asText(payload["eResponse.13"]);
  const at = ["eTimes.03", "eTimes.05", "eTimes.01", "eTimes.07"].map((key) => asText(payload[key])).find(Boolean) ?? "";
  const scheduleKey = unitId && at ? `${unitId}|${at.slice(0, 16)}` : "";
  const [offer, setOffer] = useState<{ key: string; crew: EmsScheduleCrew } | null>(null);
  const [scheduleNote, setScheduleNote] = useState("");
  const [checking, setChecking] = useState(false);
  const askedFor = useRef("");

  const checkSchedule = useCallback(
    async (manual: boolean) => {
      if (!scheduleKey) return;
      setChecking(true);
      setScheduleNote("");
      try {
        const crew = await getEmsScheduleCrew(unitId, at.slice(0, 16));
        if (crew.found && crew.people.length > 0) setOffer({ key: scheduleKey, crew });
        else {
          setOffer(null);
          if (manual) setScheduleNote(`The schedule shows nobody on ${unitId} at ${at.slice(0, 16).replace("T", " ")}.`);
        }
      } catch {
        if (manual) setScheduleNote("Could not read the schedule. Add the crew by hand.");
      } finally {
        setChecking(false);
      }
    },
    [scheduleKey, unitId, at],
  );

  // When the unit or dispatch time is set or changes, look once and offer (never fill by itself).
  useEffect(() => {
    if (!scheduleKey || disabled || askedFor.current === scheduleKey) return;
    askedFor.current = scheduleKey;
    void checkSchedule(false);
  }, [scheduleKey, disabled, checkSchedule]);

  const levelFor = (name: string, scheduled: string) => {
    const configured =
      context.settings?.crew.find((member) => member.name === name)?.level ??
      context.settings?.memberLevels?.find((member) => member.name === name)?.level;
    return configured || scheduled;
  };
  const applyOffer = (mode: "replace" | "add") => {
    if (!offer) return;
    const have = new Set(rows.map((row) => asText(row["eCrew.01"]).toLowerCase()));
    const fresh = offer.crew.people
      .filter((person) => mode === "replace" || !have.has(person.name.toLowerCase()))
      .map((person): EmsRow => {
        const kept = mode === "replace" ? rows.find((row) => asText(row["eCrew.01"]).toLowerCase() === person.name.toLowerCase()) : undefined;
        return kept ?? { id: newRowId(), "eCrew.01": person.name, "eCrew.02": levelFor(person.name, person.level), "eCrew.03": [] };
      });
    write(mode === "replace" ? fresh : [...rows, ...fresh]);
    setOffer(null);
  };

  return (
    <div className="ems-table-block">
      {offer && !disabled ? (
        <div className="ems-schedule-offer" role="status">
          <strong>
            Schedule: {offer.crew.shiftType} on {offer.crew.dateKey}, {offer.crew.unitId}
          </strong>
          <ul>
            {offer.crew.people.map((person) => (
              <li key={person.name}>
                {person.name}
                {levelFor(person.name, person.level) ? ` (${optionLabel("eCrew.02", levelFor(person.name, person.level))})` : ""}
              </li>
            ))}
          </ul>
          {rows.length > 0 ? (
            <p className="field-hint">
              {rows.length} crew member{rows.length === 1 ? " is" : "s are"} already listed. Replacing keeps the roles of anyone who stays.
            </p>
          ) : null}
          <div className="ems-schedule-offer-actions">
            {rows.length === 0 ? (
              <button type="button" className="primary-button compact-button" onClick={() => applyOffer("replace")}>
                Use this crew
              </button>
            ) : (
              <>
                <button type="button" className="primary-button compact-button" onClick={() => applyOffer("replace")}>
                  Replace crew with this
                </button>
                <button type="button" className="secondary-button compact-button" onClick={() => applyOffer("add")}>
                  Add only people not listed
                </button>
              </>
            )}
            <button type="button" className="secondary-button compact-button" onClick={() => setOffer(null)}>
              Keep what I have
            </button>
          </div>
        </div>
      ) : null}
      {!disabled ? (
        <div className="ems-schedule-check">
          <button type="button" className="secondary-button compact-button" disabled={!scheduleKey || checking} onClick={() => void checkSchedule(true)}>
            {checking ? "Checking…" : "Fill from Schedule"}
          </button>
          {!scheduleKey ? <small className="field-hint">Pick the unit and enter a dispatch time first.</small> : null}
          {scheduleNote ? <small className="field-hint">{scheduleNote}</small> : null}
        </div>
      ) : null}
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
          <div className="ems-crew-level" title={asText(row["eCrew.02"]) ? optionLabel("eCrew.02", asText(row["eCrew.02"])) : undefined}>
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
      <NonCrewMembers context={context} />
    </div>
  );
}

const NON_CREW_TYPES = ["Student", "Ride-Along", "Observer", "Other"].map((label) => ({ value: label, label }));

/** Students, ride-alongs and observers: shown on the chart and printout only, never sent in the NEMSIS file. */
function NonCrewMembers({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const rows = rowsOf(payload, NON_CREW_GROUP);
  const write = (next: EmsRow[]) => patch({ [NON_CREW_GROUP]: next });
  const update = (id: string, changes: Partial<EmsRow>) => write(rows.map((row) => (row.id === id ? ({ ...row, ...changes } as EmsRow) : row)));
  return (
    <>
      {rows.map((row, index) => (
        <div key={row.id} className="ems-crew-row ems-noncrew-row">
          <div>
            <label htmlFor={`ems-noncrew-${row.id}`}>Non Crew Member {index + 1}</label>
            <input
              id={`ems-noncrew-${row.id}`}
              type="text"
              maxLength={120}
              value={asText(row["custom.nonCrewName"])}
              disabled={disabled}
              placeholder="Name"
              onChange={(event) => update(row.id, { "custom.nonCrewName": event.target.value })}
            />
          </div>
          <div>
            <label htmlFor={`ems-noncrew-type-${row.id}`}>Type</label>
            <NerisFlatSingleOptionSelect
              inputId={`ems-noncrew-type-${row.id}`}
              value={asText(row["custom.nonCrewType"])}
              options={NON_CREW_TYPES}
              usePortal
              allowClear
              disabled={disabled}
              placeholder="Student, ride-along..."
              onChange={(next) => update(row.id, { "custom.nonCrewType": next })}
            />
          </div>
          <p className="field-hint">Chart and printout only. Not sent to the state.</p>
          <button
            type="button"
            className="secondary-button compact-button ems-row-remove"
            aria-label={`Remove non crew member ${index + 1}`}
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
        onClick={() => write([...rows, { id: newRowId(), "custom.nonCrewName": "", "custom.nonCrewType": "" }])}
      >
        <Plus size={14} aria-hidden="true" /> Non Crew Member
      </button>
    </>
  );
}

/** Destination pick list: fills the hospital code and address. Clear must wipe those too, or Illinois still sees Hospital-ED with no code. */
function DestinationInput({
  inputId,
  fieldKey,
  value,
  context,
}: {
  inputId: string;
  fieldKey: string;
  value: string;
  context: EmsFieldContext;
}) {
  const { disabled, lists, payload, patch } = context;
  const destinations = useMemo(() => lists.destinations ?? [], [lists.destinations]);
  const code = asText(payload["eDisposition.02"]);

  const matchDestination = useCallback(
    (label: string) => {
      const needle = label.trim().toLowerCase();
      return destinations.find((item) => item.label.trim().toLowerCase() === needle);
    },
    [destinations],
  );

  const applyDestination = useCallback(
    (next: string) => {
      const picked = matchDestination(next);
      const details = (picked?.details ?? {}) as Record<string, unknown>;
      if (!next) {
        // Clear selection: wipe the hospital code, address and type so the Illinois hospital-code rule stops firing.
        patch({
          [fieldKey]: "",
          "eDisposition.02": "",
          "eDisposition.03": "",
          "eDisposition.04": "",
          "eDisposition.05": "",
          "eDisposition.06": "",
          "eDisposition.07": "",
          "eDisposition.21": "",
        });
        return;
      }
      if (!picked) {
        patch({ [fieldKey]: next, "eDisposition.02": "" });
        return;
      }
      const nextCode = String(picked.code ?? "").trim().replace(/^'+/, "");
      patch({
        [fieldKey]: picked.label,
        "eDisposition.02": nextCode,
        "eDisposition.03": String(details.address ?? ""),
        "eDisposition.04": String(details.city ?? ""),
        "eDisposition.05": String(details.state ?? ""),
        "eDisposition.06": String(details.county ?? ""),
        "eDisposition.07": String(details.zip ?? ""),
        ...(details.type ? { "eDisposition.21": String(details.type) } : {}),
      });
    },
    [matchDestination, fieldKey, patch],
  );

  // If Settings later gains an IDPH code for the hospital already on this chart, pull it in without forcing Clear + re-pick.
  useEffect(() => {
    if (!value || disabled) return;
    const picked = matchDestination(value);
    const nextCode = String(picked?.code ?? "").trim().replace(/^'+/, "");
    if (!nextCode || nextCode === code) return;
    patch({ "eDisposition.02": nextCode });
  }, [value, code, matchDestination, disabled, patch]);

  const hospitalType = asText(payload["eDisposition.21"]);
  const needsCode = hospitalType === "4221003" || hospitalType === "4221005";

  return (
    <div className="ems-destination-input">
      <NerisFlatSingleOptionSelect
        inputId={inputId}
        value={value}
        options={destinations.map((item) => ({
          value: item.label,
          label: item.code ? `${item.label} (${item.code})` : `${item.label} (no IDPH code)`,
        }))}
        usePortal
        allowClear
        disabled={disabled}
        placeholder="Pick a hospital or type a name"
        createOption={{ label: "Use this name", onCreate: (typed) => applyDestination(typed.trim()) }}
        onChange={applyDestination}
      />
      {needsCode && !code ? (
        <small className="field-error">
          Illinois needs an IDPH Destination Code for this Type of Destination. Pick a hospital that shows a code, or add the code in ePCR Settings → Pick Lists → Destinations.
        </small>
      ) : code ? (
        <small className="field-hint">IDPH Destination Code on this chart: {code}</small>
      ) : null}
    </div>
  );
}

/** NEMSIS pertinent negative: Current Medications — None Reported (Illinois requires a value or PN when patient contact is made). */

const emptyHomeMed = (): EmsRow => ({
  id: newRowId(),
  "custom.medicationName": "",
  "eHistory.12": "",
  "eHistory.13": "",
  "eHistory.14": "",
  "eHistory.15": "",
  "eHistory.20": "",
});

/** Patient home medications. Pick from EMS Settings > Pick Lists > Medications (fills RxNorm), or mark None Reported. */
export function HomeMedsTable({ context, required = false }: { context: EmsFieldContext; required?: boolean }) {
  const { payload, disabled, patch, lists } = context;
  const rows = rowsOf(payload, HOME_MEDS_GROUP);
  const catalog = lists.medications ?? [];
  const units = fieldOptions({ key: "eHistory.14" });
  const routes = fieldOptions({ key: "eHistory.15" });
  const frequencies = fieldOptions({ key: "eHistory.20" });
  const write = (next: EmsRow[]) => patch({ [HOME_MEDS_GROUP]: next });
  const update = (id: string, changes: Partial<EmsRow>) =>
    write(rows.map((row) => (row.id === id ? ({ ...row, ...changes } as EmsRow) : row)));
  const noneReported = rows.length === 1 && asText(rows[0]["eHistory.12"]) === HOME_MED_NONE_REPORTED;
  const complete = noneReported || rows.some((row) => /^\d{2,}$/.test(asText(row["eHistory.12"])));

  const setNoneReported = () => {
    if (noneReported) {
      write([]);
      return;
    }
    write([{ ...emptyHomeMed(), "eHistory.12": HOME_MED_NONE_REPORTED, "custom.medicationName": "None Reported" }]);
  };

  const addMedication = () => {
    write(noneReported ? [emptyHomeMed()] : [...rows, emptyHomeMed()]);
  };

  return (
    <div className="ems-table-block">
      <p className="ems-field-label">
        Current Medications
        {required ? <span className={`ems-required${complete ? " done" : ""}`} aria-label="required" /> : null}
      </p>
      {noneReported ? (
        <p className="field-hint">None Reported — the NEMSIS file will say the patient has no current medications.</p>
      ) : rows.length === 0 ? (
        <p className="field-hint">
          Required when patient contact is made. Pick from the department list (ePCR Settings → Pick Lists → Medications), or choose None Reported when the patient takes none.
        </p>
      ) : !complete ? (
        <p className="field-hint">Each listed medication needs an RxNorm code, or choose None Reported.</p>
      ) : null}
      {noneReported
        ? null
        : rows.map((row, index) => (
            <div key={row.id} className="ems-med-row">
              <div>
                <label htmlFor={`ems-med-${row.id}`}>Medication {index + 1}</label>
                <NerisFlatSingleOptionSelect
                  inputId={`ems-med-${row.id}`}
                  value={asText(row["custom.medicationName"])}
                  options={catalog.map((item) => ({
                    value: item.label,
                    label: item.code ? `${item.label} (${item.code})` : item.label,
                  }))}
                  usePortal
                  allowClear
                  disabled={disabled}
                  placeholder={catalog.length ? "Pick from the list or type a name" : "Type the medication name"}
                  createOption={{
                    label: "Use this name",
                    onCreate: (typed) => update(row.id, { "custom.medicationName": typed.trim() }),
                  }}
                  onChange={(next) => {
                    const picked = catalog.find((item) => item.label === next);
                    update(row.id, {
                      "custom.medicationName": next,
                      ...(picked?.code ? { "eHistory.12": picked.code.replace(/[^0-9]/g, "") } : {}),
                    });
                  }}
                />
              </div>
              <div>
                <label htmlFor={`ems-med-rxnorm-${row.id}`}>RxNorm Code</label>
                <input
                  id={`ems-med-rxnorm-${row.id}`}
                  type="text"
                  inputMode="numeric"
                  value={asText(row["eHistory.12"])}
                  disabled={disabled}
                  placeholder="Filled from the list, or type a code"
                  onChange={(event) => update(row.id, { "eHistory.12": event.target.value.replace(/[^0-9]/g, "") })}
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
              <div>
                <label htmlFor={`ems-med-frequency-${row.id}`}>Frequency</label>
                <NerisFlatSingleOptionSelect
                  inputId={`ems-med-frequency-${row.id}`}
                  value={asText(row["eHistory.20"])}
                  options={frequencies}
                  usePortal
                  allowClear
                  disabled={disabled}
                  placeholder="Frequency"
                  onChange={(code) => update(row.id, { "eHistory.20": code })}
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
      <div className="ems-home-med-actions">
        <button
          type="button"
          className={`secondary-button compact-button${noneReported ? " ems-toggle-pill on" : ""}`}
          disabled={disabled}
          aria-pressed={noneReported}
          onClick={setNoneReported}
        >
          None Reported
        </button>
        <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={addMedication}>
          <Plus size={14} aria-hidden="true" /> Add Medication
        </button>
      </div>
    </div>
  );
}
