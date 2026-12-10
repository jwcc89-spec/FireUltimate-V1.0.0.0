import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Paperclip, Plus, Trash2, X } from "lucide-react";
import { getEmsScheduleCrew, type EmsAgencySettings, type EmsLists, type EmsPayload, type EmsRow, type EmsScheduleCrew, type EmsValue } from "../../api/ems";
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
  const value = payload[field.key] ?? field.defaultValue;
  const text = asText(value);
  const options = fieldOptions(field);
  const maxLength = fieldMaxLength(field.key);
  const set = (next: EmsValue) =>
    patch({
      [field.key]: next,
      ...(field.key === "ePatient.15" && !asText(payload["ePatient.16"]) ? { "ePatient.16": "2516009" } : {}),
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
    control =
      selected.length > 0 || !choices ? (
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
          <ChoiceButtons label={label} options={choices.buttons} selected={[]} disabled={disabled} onToggle={(code) => set([code])} />
          {choices.rest.length > 0 ? (
            <div className="ems-other-button">
              <NerisFlatMultiOptionSelect
                inputId={inputId}
                value=""
                options={choices.rest}
                usePortal
                disabled={disabled}
                placeholder="Other"
                searchPlaceholder="Search..."
                onChange={pick}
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

  const badFormat = Boolean(field.check) && kind === "text" && !matchesPattern(field.key, text);
  const filled = text !== "" && kind !== "readonly";
  return (
    <div className={className}>
      <label htmlFor={inputId} className="ems-field-label">
        {label}
        {isStateRequired(field.key) && !field.notRequiredWhen?.(payload) ? <span className={`ems-required${filled ? " done" : ""}`} aria-label="required" /> : null}
      </label>
      {control}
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
  const frequencies = fieldOptions({ key: "eHistory.20" });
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
            <label htmlFor={`ems-med-rxnorm-${row.id}`}>RxNorm Code</label>
            <input
              id={`ems-med-rxnorm-${row.id}`}
              type="text"
              inputMode="numeric"
              value={asText(row["eHistory.12"])}
              disabled={disabled}
              placeholder="Look up at RxNav"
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
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled}
        onClick={() => write([...rows, { id: newRowId(), "custom.medicationName": "", "eHistory.12": "", "eHistory.13": "", "eHistory.14": "", "eHistory.15": "", "eHistory.20": "" }])}
      >
        <Plus size={14} aria-hidden="true" /> Add Medication
      </button>
    </div>
  );
}
