import { useMemo, useState } from "react";
import type { EmsAgencySettings } from "../../api/ems";
import {
  CUSTOM_FIELD_KINDS,
  CUSTOM_FIELD_KIND_LABELS,
  addCustomFieldDefinition,
  addCustomFieldPlacement,
  customFieldOptions,
  deleteCustomFieldPlacement,
  updateCustomFieldDefinition,
  updateCustomFieldPlacement,
  type CustomFieldDefinition,
  type CustomFieldKind,
  type CustomFieldModule,
} from "../../api/customFields";
import { DEFAULT_REQUIRED_VITALS, VITAL_CATEGORY_LABELS, type VitalCategory } from "../../ems/emsClinical";
import { EMS_SECTIONS, fieldKind, fieldLabel, fieldOptions, isStateRequired, nemsisElement, type EmsFieldDef, type EmsSection } from "../../ems/emsForm";
import type { EmsCustomPlacement } from "../../ems/emsLayout";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";

const MAX_BUTTONS = 4;
const VITAL_CATEGORIES = Object.keys(VITAL_CATEGORY_LABELS) as VitalCategory[];

type Option = { value: string; label: string };

/** Pick-list fields (one answer or several) can show their common answers as buttons. */
function canUseButtons(field: EmsFieldDef): boolean {
  const kind = fieldKind(field);
  return (kind === "select" || kind === "multi") && fieldOptions(field).length > 0;
}

/** Fields whose answers can switch another field (or vital box) to required. */
function triggerFields(sections: EmsSection[], self: string): Option[] {
  return sections
    .flatMap((section) => section.groups.flatMap((group) => group.fields ?? []))
    .filter((field) => field.key !== self && fieldOptions(field).length > 0)
    .map((field) => ({ value: field.key, label: fieldLabel(field) }));
}

function optionsForKey(sections: EmsSection[], key: string): Option[] {
  const field = sections.flatMap((section) => section.groups.flatMap((group) => group.fields ?? [])).find((entry) => entry.key === key);
  return field ? fieldOptions(field).map((option) => ({ value: option.value, label: option.label })) : [];
}

function linesToOptions(textValue: string): Option[] {
  return [...new Set(textValue.split("\n").map((line) => line.trim()).filter(Boolean))].map((line) => ({ value: line, label: line }));
}

/** Checkbox list with a filter box, for long NEMSIS code lists. */
export function OptionPicker({ options, chosen, max, onChange }: { options: Option[]; chosen: string[]; max?: number; onChange: (next: string[]) => void }) {
  const [filter, setFilter] = useState("");
  const shown = options.filter((option) => option.label.toLowerCase().includes(filter.trim().toLowerCase())).slice(0, 80);
  return (
    <div className="ems-edit-options">
      {options.length > 6 ? (
        <input type="search" placeholder="Filter answers" value={filter} aria-label="Filter answers" onChange={(event) => setFilter(event.target.value)} />
      ) : null}
      <div className="ems-edit-options-list">
        {shown.map((option) => {
          const on = chosen.includes(option.value);
          return (
            <label key={option.value} className="ems-edit-option">
              <input
                type="checkbox"
                checked={on}
                disabled={!on && max !== undefined && chosen.length >= max}
                onChange={() => onChange(on ? chosen.filter((value) => value !== option.value) : [...chosen, option.value])}
              />
              <span className="ems-edit-option-text">{option.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function RequiredWhenEditor({
  section,
  sections,
  self,
  value,
  onChange,
  label = "Required only when",
}: {
  section?: EmsSection;
  /** When set, the trigger can be any pick-list on the chart (used for Vitals). */
  sections?: EmsSection[];
  self: string;
  value: { key: string; values: string[] };
  onChange: (next: { key: string; values: string[] }) => void;
  label?: string;
}) {
  const pool = useMemo(() => sections ?? (section ? [section] : []), [section, sections]);
  const triggers = useMemo(() => triggerFields(pool, self), [pool, self]);
  return (
    <div className="property-form-wide">
      <span className="ems-edit-label">{label}</span>
      <NerisFlatSingleOptionSelect
        inputId={`ems-required-when-${self}`}
        value={value.key}
        options={triggers}
        onChange={(key) => onChange({ key, values: [] })}
        placeholder="No condition"
        searchPlaceholder={sections ? "Search fields on any tab" : "Search fields on this tab"}
        usePortal
        allowClear
      />
      {value.key ? (
        <>
          <p className="field-hint">…has one of these answers:</p>
          <OptionPicker options={optionsForKey(pool, value.key)} chosen={value.values} onChange={(values) => onChange({ ...value, values })} />
        </>
      ) : null}
    </div>
  );
}

/** Settings for one field on the chart: hide, required, required when, and dropdown or buttons. */

function moduleLabel(module: string): string {
  const value = module.trim().toLowerCase();
  if (value === "ems") return "ePCR";
  if (value === "neris") return "NERIS";
  return module.toUpperCase();
}

export function FieldSettingsDialog({
  field,
  section,
  settings,
  custom,
  onSaveSettings,
  onCustomChanged,
  onCancel,
}: {
  field: EmsFieldDef;
  section: EmsSection;
  settings: EmsAgencySettings;
  custom?: EmsCustomPlacement;
  onSaveSettings: (next: EmsAgencySettings) => Promise<void>;
  onCustomChanged: () => Promise<void>;
  onCancel: () => void;
}) {
  const stateRequired = isStateRequired(field.key);
  const element = nemsisElement(field.key);
  const usage = element?.illinoisUsage ?? element?.usage ?? "";
  const buttonsAllowed = !custom && canUseButtons(field);
  const current = settings.fieldButtons?.[field.key];
  const [hidden, setHidden] = useState(settings.hiddenFields.includes(field.key));
  const [required, setRequired] = useState(custom ? custom.placement.required : (settings.requiredFields ?? []).includes(field.key));
  const [requiredWhen, setRequiredWhen] = useState<{ key: string; values: string[] }>(() => {
    const rule = custom ? custom.placement.requiredWhen : settings.requiredWhen?.[field.key];
    return { key: rule?.key ?? "", values: rule?.values ?? [] };
  });
  const [layout, setLayout] = useState<"default" | "dropdown" | "buttons">(current?.mode ?? "default");
  const [codes, setCodes] = useState<string[]>(current?.codes ?? field.quick ?? []);
  const [screenLabel, setScreenLabel] = useState(custom?.placement.label ?? "");
  const [name, setName] = useState(custom?.definition.label ?? "");
  const [answers, setAnswers] = useState(custom ? custom.definition.options.map((option) => option.label).join("\n") : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const listKind = custom && (custom.definition.kind === "select" || custom.definition.kind === "multi");
  const otherScreens = custom ? custom.definition.placements.filter((placement) => placement.id !== custom.placement.id) : [];

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const rule = requiredWhen.key && requiredWhen.values.length ? requiredWhen : null;
      if (custom) {
        if (name.trim() !== custom.definition.label || (listKind && answers !== custom.definition.options.map((option) => option.label).join("\n"))) {
          await updateCustomFieldDefinition(custom.definition.id, { label: name.trim(), ...(listKind ? { options: linesToOptions(answers) } : {}) });
        }
        await updateCustomFieldPlacement(custom.placement.id, { label: screenLabel.trim(), required, requiredWhen: rule ?? {} });
        await onCustomChanged();
      } else {
        const hiddenFields = new Set(settings.hiddenFields);
        if (hidden && !stateRequired) hiddenFields.add(field.key);
        else hiddenFields.delete(field.key);
        const requiredFields = new Set(settings.requiredFields ?? []);
        // A hidden field cannot be required.
        if (required && !stateRequired && !hidden) requiredFields.add(field.key);
        else requiredFields.delete(field.key);
        const requiredWhenMap = { ...(settings.requiredWhen ?? {}) };
        if (rule && !stateRequired && !hidden) requiredWhenMap[field.key] = rule;
        else delete requiredWhenMap[field.key];
        const fieldButtons = { ...(settings.fieldButtons ?? {}) };
        if (buttonsAllowed && layout === "dropdown") fieldButtons[field.key] = { mode: "dropdown", codes: [] };
        else if (buttonsAllowed && layout === "buttons" && codes.length) fieldButtons[field.key] = { mode: "buttons", codes: codes.slice(0, MAX_BUTTONS) };
        else delete fieldButtons[field.key];
        await onSaveSettings({
          ...settings,
          hiddenFields: [...hiddenFields],
          requiredFields: [...requiredFields],
          requiredWhen: requiredWhenMap,
          fieldButtons,
        });
      }
      onCancel();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save this field."));
    } finally {
      setSaving(false);
    }
  };

  const removeFromScreen = async () => {
    if (!custom || !window.confirm(`Remove ${screenLabel || custom.definition.label} from this tab? Answers already saved on charts stay in those charts.`)) return;
    setSaving(true);
    try {
      await deleteCustomFieldPlacement(custom.placement.id);
      await onCustomChanged();
      onCancel();
    } catch (removeError) {
      setError(errorText(removeError, "Could not remove the field."));
      setSaving(false);
    }
  };

  return (
    <EditDialog
      title={`Field: ${fieldLabel(field)}`}
      error={error}
      saving={saving}
      onSave={() => void save()}
      onCancel={onCancel}
      onDelete={custom ? () => void removeFromScreen() : undefined}
    >
      {custom ? (
        <>
          <label>
            Field name
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            Label on this tab
            <input value={screenLabel} placeholder={custom.definition.label} onChange={(event) => setScreenLabel(event.target.value)} />
          </label>
          <p className="field-hint property-form-wide">
            {CUSTOM_FIELD_KIND_LABELS[custom.definition.kind]}
            {custom.definition.linkedElement ? `, sent to NEMSIS as ${custom.definition.linkedElement}` : ", kept out of the NEMSIS and NERIS files"}.
            {otherScreens.length
              ? ` Also on: ${otherScreens.map((placement) => `${moduleLabel(placement.module)} ${placement.sectionId}${placement.label ? ` ("${placement.label}")` : ""}`).join(", ")}. A change on one screen shows on the others.`
              : ""}
          </p>
          {listKind ? (
            <label className="property-form-wide">
              Answers (one per line)
              <textarea rows={5} value={answers} onChange={(event) => setAnswers(event.target.value)} />
            </label>
          ) : null}
        </>
      ) : (
        <>
          <p className="field-hint property-form-wide">
            {field.key}
            {usage ? ` · ${usage}` : ""}
            {stateRequired ? " · Required by NEMSIS or Illinois: it always shows and is always required." : ""}
          </p>
          <label className="ems-edit-check">
            <input
              type="checkbox"
              checked={hidden && !stateRequired}
              disabled={stateRequired}
              onChange={(event) => {
                const next = event.target.checked;
                setHidden(next);
                if (next) {
                  setRequired(false);
                  setRequiredWhen({ key: "", values: [] });
                }
              }}
            />
            Hide this field
          </label>
        </>
      )}
      <label className="ems-edit-check">
        <input
          type="checkbox"
          checked={(required || stateRequired) && !hidden}
          disabled={stateRequired || hidden}
          onChange={(event) => setRequired(event.target.checked)}
        />
        Required before Lock
        {hidden && !stateRequired ? <span className="field-hint"> (turn off Hide first)</span> : null}
      </label>
      {!stateRequired && !hidden ? <RequiredWhenEditor section={section} self={field.key} value={requiredWhen} onChange={setRequiredWhen} /> : null}
      {buttonsAllowed ? (
        <div className="property-form-wide">
          <span className="ems-edit-label">Answers shown as</span>
          <div className="ems-edit-radios">
            {(
              [
                ["default", "Standard"],
                ["dropdown", "Dropdown only"],
                ["buttons", `Up to ${MAX_BUTTONS} buttons + Other`],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="ems-edit-check">
                <input type="radio" name={`ems-layout-${field.key}`} checked={layout === value} onChange={() => setLayout(value)} />
                {label}
              </label>
            ))}
          </div>
          {layout === "buttons" ? (
            <>
              <p className="field-hint">Pick the answers crews use most ({codes.length}/{MAX_BUTTONS}). Every other answer stays under Other.</p>
              <OptionPicker
                options={fieldOptions(field).map((option) => ({ value: option.value, label: option.label }))}
                chosen={codes}
                max={MAX_BUTTONS}
                onChange={setCodes}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </EditDialog>
  );
}

/** Adds a department field to a group: a new one, or one already added (for example on the NERIS report). */
export function AddCustomFieldDialog({
  module,
  sectionId,
  groupId,
  definitions,
  allowLink,
  onDone,
  onCancel,
}: {
  module: CustomFieldModule;
  sectionId: string;
  groupId: string;
  definitions: CustomFieldDefinition[];
  /** EMS only: a field can feed a real NEMSIS element. */
  allowLink: boolean;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const reusable = definitions.filter(
    (definition) =>
      !definition.placements.some((placement) => placement.module === module && placement.sectionId === sectionId) &&
      (module === "ems" || !definition.linkedElement),
  );
  const [mode, setMode] = useState<"new" | "reuse">("new");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CustomFieldKind>("text");
  const [answers, setAnswers] = useState("");
  const [linked, setLinked] = useState("");
  const [definitionId, setDefinitionId] = useState("");
  const [screenLabel, setScreenLabel] = useState("");
  const [required, setRequired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      let id = definitionId;
      if (mode === "new") {
        const created = await addCustomFieldDefinition({
          label: name.trim(),
          kind,
          options: kind === "select" || kind === "multi" ? linesToOptions(answers) : [],
          linkedElement: allowLink ? linked.trim() : "",
        });
        id = created.id;
      } else if (!id) {
        throw new Error("Pick a field to add.");
      }
      await addCustomFieldPlacement({ definitionId: id, module, sectionId, groupId, label: screenLabel.trim(), required });
      await onDone();
      onCancel();
    } catch (saveError) {
      setError(errorText(saveError, "Could not add the field."));
    } finally {
      setSaving(false);
    }
  };

  const picked = definitions.find((definition) => definition.id === definitionId);
  return (
    <EditDialog title="Add a department field" error={error} saving={saving} onSave={() => void save()} onCancel={onCancel}>
      <div className="ems-edit-radios property-form-wide">
        <label className="ems-edit-check">
          <input type="radio" name="custom-field-mode" checked={mode === "new"} onChange={() => setMode("new")} /> New field
        </label>
        <label className="ems-edit-check">
          <input type="radio" name="custom-field-mode" checked={mode === "reuse"} disabled={reusable.length === 0} onChange={() => setMode("reuse")} /> Use a field
          already added{reusable.length === 0 ? " (none yet)" : ""}
        </label>
      </div>
      {mode === "new" ? (
        <>
          <label>
            Field name
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="District" />
          </label>
          <label>
            Answer type
            <select value={kind} onChange={(event) => setKind(event.target.value as CustomFieldKind)}>
              {CUSTOM_FIELD_KINDS.map((entry) => (
                <option key={entry} value={entry}>
                  {CUSTOM_FIELD_KIND_LABELS[entry]}
                </option>
              ))}
            </select>
          </label>
          {kind === "select" || kind === "multi" ? (
            <label className="property-form-wide">
              Answers (one per line)
              <textarea rows={4} value={answers} onChange={(event) => setAnswers(event.target.value)} />
            </label>
          ) : null}
          {allowLink ? (
            <label className="property-form-wide">
              Sends to NEMSIS element (optional)
              <input value={linked} onChange={(event) => setLinked(event.target.value)} placeholder="eScene.23" />
              <span className="field-hint">Leave blank to keep the field out of the NEMSIS and NERIS files. A linked field uses that element's answers.</span>
            </label>
          ) : null}
        </>
      ) : (
        <>
          <label className="property-form-wide">
            Field
            <NerisFlatSingleOptionSelect
              inputId="custom-field-reuse"
              value={definitionId}
              options={reusable.map((definition) => ({
                value: definition.id,
                label: `${definition.label} (${definition.placements.map((placement) => moduleLabel(placement.module)).join(", ") || "not placed"})`,
              }))}
              onChange={setDefinitionId}
              placeholder="Pick a field"
              searchPlaceholder="Search fields"
              usePortal
            />
          </label>
          {picked ? (
            <p className="field-hint property-form-wide">
              {CUSTOM_FIELD_KIND_LABELS[picked.kind]}
              {customFieldOptions(picked).length ? `: ${customFieldOptions(picked).map((option) => option.label).join(", ")}` : ""}. Answers are shared: what is
              entered on one screen shows on the others for the same call.
            </p>
          ) : null}
        </>
      )}
      <label>
        Label on this screen (optional)
        <input value={screenLabel} onChange={(event) => setScreenLabel(event.target.value)} placeholder={mode === "new" ? name : (picked?.label ?? "")} />
      </label>
      <label className="ems-edit-check">
        <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} /> Required
      </label>
    </EditDialog>
  );
}

/** Edit Fields on the Vitals tab: always-required boxes plus required-when rules that can use fields from any tab. */
export function VitalsEditFieldsPanel({
  settings,
  onSaveSettings,
}: {
  settings: EmsAgencySettings;
  onSaveSettings: (next: EmsAgencySettings) => Promise<void>;
}) {
  const [required, setRequired] = useState<string[]>(settings.requiredVitals ?? DEFAULT_REQUIRED_VITALS);
  const [whenMap, setWhenMap] = useState<Record<string, { key: string; values: string[] }>>(() => {
    const source = settings.requiredVitalsWhen ?? {};
    const next: Record<string, { key: string; values: string[] }> = {};
    for (const [category, rule] of Object.entries(source)) {
      next[category] = { key: rule.key ?? "", values: rule.values ?? [] };
    }
    return next;
  });
  const [editing, setEditing] = useState<VitalCategory | null>(null);
  const [draftWhen, setDraftWhen] = useState<{ key: string; values: string[] }>({ key: "", values: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const saveList = async (nextRequired: string[], nextWhen: Record<string, { key: string; values: string[] }>) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const requiredVitalsWhen: Record<string, { key: string; values: string[] }> = {};
      for (const [category, rule] of Object.entries(nextWhen)) {
        if (rule.key && rule.values.length) requiredVitalsWhen[category] = rule;
      }
      await onSaveSettings({ ...settings, requiredVitals: nextRequired, requiredVitalsWhen });
      setRequired(nextRequired);
      setWhenMap(nextWhen);
      setMessage("Saved.");
    } catch (saveError) {
      setError(errorText(saveError, "Could not save vital field rules."));
    } finally {
      setSaving(false);
    }
  };

  const toggleAlways = (category: VitalCategory, on: boolean) => {
    const next = on ? [...required.filter((entry) => entry !== category), category] : required.filter((entry) => entry !== category);
    void saveList(next, whenMap);
  };

  const openWhen = (category: VitalCategory) => {
    const rule = whenMap[category] ?? { key: "", values: [] };
    setDraftWhen({ key: rule.key, values: [...rule.values] });
    setEditing(category);
  };

  return (
    <div className="ems-edit-list ems-vitals-edit">
      <p className="field-hint">
        Tick the vital boxes every set must include (or mark Unable to Obtain). Use Required only when for rules such as ECG on chest-pain calls — the trigger can
        be a field on any chart tab (CAD Call Type, Chief Complaint, Primary Impression, and the rest).
      </p>
      {error ? <p className="field-error">{error}</p> : null}
      {message ? <p className="field-hint">{message}</p> : null}
      {VITAL_CATEGORIES.map((category) => {
        const rule = whenMap[category];
        const tags = [
          required.includes(category) ? "Always required" : "",
          rule?.key && rule.values.length ? "Required when…" : "",
        ].filter(Boolean);
        return (
          <div key={category} className="ems-edit-row ems-vitals-edit-row">
            <label className="ems-edit-check">
              <input
                type="checkbox"
                checked={required.includes(category)}
                disabled={saving}
                onChange={(event) => toggleAlways(category, event.target.checked)}
              />
              <span className="ems-edit-row-label">{VITAL_CATEGORY_LABELS[category]}</span>
            </label>
            <span className="ems-edit-row-tags">
              {tags.map((tag) => (
                <span key={tag} className="ems-edit-tag">
                  {tag}
                </span>
              ))}
            </span>
            <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => openWhen(category)}>
              Required when…
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="secondary-button compact-button"
        disabled={saving}
        onClick={() => void saveList([...DEFAULT_REQUIRED_VITALS], whenMap)}
      >
        Use the defaults (Blood Pressure, Pulse, Respiration, GCS, Pain Scale)
      </button>
      {editing ? (
        <EditDialog
          title={`Required when: ${VITAL_CATEGORY_LABELS[editing]}`}
          error=""
          saving={saving}
          onSave={() => {
            const next = { ...whenMap };
            if (draftWhen.key && draftWhen.values.length) next[editing] = draftWhen;
            else delete next[editing];
            void saveList(required, next).then(() => setEditing(null));
          }}
          onCancel={() => setEditing(null)}
        >
          <RequiredWhenEditor sections={EMS_SECTIONS} self={`vital.${editing}`} value={draftWhen} onChange={setDraftWhen} />
        </EditDialog>
      ) : null}
    </div>
  );
}
