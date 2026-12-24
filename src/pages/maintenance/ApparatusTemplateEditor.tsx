import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  DEFAULT_INSPECTION_HEADER,
  DEFAULT_RIG_CHECK_HEADER,
  INSPECTION_EXTRAS,
  INSPECTION_READING_KEYS,
  LEVEL_OPTIONS,
  createInspectionTemplate,
  deleteInspectionTemplate,
  getInspectionTemplates,
  updateInspectionTemplate,
  type InspectionHeader,
  type InspectionItem,
  type InspectionItemType,
  type InspectionKind,
  type InspectionReadingMode,
  type InspectionSection,
  type InspectionTemplate,
} from "../../api/inspections";
import { useModuleLookups } from "../../moduleLookups";
import { newId } from "../checklists/checklistUtils";
import { errorText } from "./maintenanceUtils";

const EQUIPMENT_SECTION_ID = "special";

const READING_MODES: Array<[InspectionReadingMode, string]> = [
  ["required", "Required"],
  ["optional", "Optional"],
  ["hidden", "Hidden"],
];

function move<T>(list: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function emptySection(): InspectionSection {
  return { id: newId("s"), title: "", items: [{ id: newId("i"), label: "" }] };
}

const ITEM_TYPES: Array<[InspectionItemType, string]> = [
  ["status", "OK / X / O / N/A"],
  ["level", "Level (Full to Empty)"],
  ["select", "Pick from a list"],
];

/** What the editor saves for an item: status items carry no type, as the server stores them. */
function editableItem(item: InspectionItem): InspectionItem {
  if (item.type !== "level" && item.type !== "select") return { id: item.id, label: item.label };
  return { id: item.id, label: item.label, type: item.type, options: item.options ?? [], failOptions: item.failOptions ?? [] };
}

function withType(item: InspectionItem, type: InspectionItemType): InspectionItem {
  if (type === "status") return { id: item.id, label: item.label };
  if (type === "level") return { id: item.id, label: item.label, type, options: LEVEL_OPTIONS, failOptions: ["Empty"] };
  return { id: item.id, label: item.label, type, options: item.type === "select" ? (item.options ?? []) : [], failOptions: [] };
}

/** Choices for level and select items; ticked choices count as Repair Needed and file a work order. */
function ChoiceSettings({ item, onChange }: { item: InspectionItem; onChange: (item: InspectionItem) => void }) {
  const options = item.options ?? [];
  const failOptions = item.failOptions ?? [];
  const [choiceText, setChoiceText] = useState(options.join(", "));
  const toggleFail = (option: string) =>
    onChange({ ...item, failOptions: failOptions.includes(option) ? failOptions.filter((entry) => entry !== option) : [...failOptions, option] });
  return (
    <div className="inspection-choice-settings">
      {item.type === "select" ? (
        <label>
          <span>Choices (separate with commas)</span>
          <input
            type="text"
            placeholder="For example Charged, Charging, Dead"
            value={choiceText}
            onChange={(event) => {
              setChoiceText(event.target.value);
              const next = [...new Set(event.target.value.split(",").map((entry) => entry.trim()).filter(Boolean))];
              onChange({ ...item, options: next, failOptions: failOptions.filter((entry) => next.includes(entry)) });
            }}
          />
        </label>
      ) : null}
      {options.length > 0 ? (
        <span className="inspection-choice-fails">
          <span className="field-hint">Repair Needed when:</span>
          {options.map((option) => (
            <label key={option} className="checklist-builder-check">
              <input type="checkbox" checked={failOptions.includes(option)} onChange={() => toggleFail(option)} />
              {option}
            </label>
          ))}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Build or edit an apparatus inspection template. Saving changed items or readings makes a new version;
 * inspections already done keep the wording they were done with. `copyOf` starts a new template from another.
 */
export function ApparatusTemplateEditor({
  kind,
  template,
  copyOf,
  onClose,
}: {
  kind: InspectionKind;
  template: InspectionTemplate | null;
  copyOf?: InspectionTemplate | null;
  onClose: (changed: boolean) => void;
}) {
  const rigCheck = kind === "rigCheck";
  const noun = rigCheck ? "Rig Check" : "Inspection";
  const source = template ?? copyOf ?? null;
  const [name, setName] = useState(template?.name ?? (copyOf ? `${copyOf.name} (copy)` : ""));
  const [enabled, setEnabled] = useState(template?.enabled ?? true);
  const [header, setHeader] = useState<InspectionHeader>(
    () => source?.header ?? (rigCheck ? DEFAULT_RIG_CHECK_HEADER : DEFAULT_INSPECTION_HEADER),
  );
  const [sections, setSections] = useState<InspectionSection[]>(() =>
    source
      ? source.sections.map((section) => ({ id: section.id, title: section.title, defaultNa: section.defaultNa, items: section.items.map(editableItem) }))
      : [emptySection()],
  );
  const [apparatus, setApparatus] = useState<string[]>(() => template?.apparatus ?? []);
  const [linkedElsewhere, setLinkedElsewhere] = useState<Map<string, string>>(new Map());
  const lookups = useModuleLookups();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getInspectionTemplates(kind)
      .then((rows) => {
        if (!active) return;
        const elsewhere = new Map<string, string>();
        for (const row of rows) {
          if (row.templateId === template?.templateId) continue;
          for (const unitId of row.apparatus) elsewhere.set(unitId, row.name);
        }
        setLinkedElsewhere(elsewhere);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [kind, template?.templateId]);

  const toggleApparatus = (unitId: string) =>
    setApparatus((previous) => (previous.includes(unitId) ? previous.filter((entry) => entry !== unitId) : [...previous, unitId]));

  const updateSection = (index: number, section: InspectionSection) =>
    setSections((previous) => previous.map((entry, at) => (at === index ? section : entry)));

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const input = { kind, name, enabled, apparatus, header, sections };
      if (template) await updateInspectionTemplate(template.templateId, input);
      else await createInspectionTemplate(input);
      onClose(true);
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the template."));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!template || !window.confirm(`Delete "${template.name}"? Checks already done with it are kept.`)) return;
    setSaving(true);
    try {
      await deleteInspectionTemplate(template.templateId);
      onClose(true);
    } catch (deleteError) {
      setError(errorText(deleteError, "Could not delete the template."));
      setSaving(false);
    }
  };

  return (
    <section className="page-section">
      <div className="maintenance-breadcrumb">
        <button type="button" className="edit-display-link" onClick={() => onClose(false)}>
          {noun} Templates
        </button>
        <span>&gt; {template ? template.name : "New Template"}</span>
      </div>
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">{template ? `Edit ${noun} Template` : `New ${noun} Template`}</h1>
          <p>
            {template
              ? `Version ${template.version}. Saving changed items or readings makes version ${template.version + 1}; checks already done keep their wording.`
              : "Pick the readings the crew enters, then add sections and items."}
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void save()}>
            {saving ? "Saving..." : "Save Template"}
          </button>
          {template && !template.isSystem ? (
            <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => void remove()}>
              Delete
            </button>
          ) : null}
          <button type="button" className="secondary-button compact-button" onClick={() => onClose(false)}>
            Cancel
          </button>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}

      <article className="panel">
        <div className="department-edit-grid">
          <label>
            <span>Template Name<span className="required-mark"> *</span></span>
            <input
              type="text"
              placeholder={rigCheck ? "For example Ambulance Rig Check" : "For example Ambulance Inspection"}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="checklist-builder-check">
            <input
              type="checkbox"
              checked={enabled}
              disabled={template?.isSystem}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            {template?.isSystem ? "In use (the default template is always in use)" : "In use (turned-off templates can't be started)"}
          </label>
        </div>
      </article>

      <article className="panel">
        <h3>Apparatus</h3>
        <p className="field-hint">
          {rigCheck
            ? "New Rig Check loads this template when one of these apparatus is picked. Each apparatus has one rig check template; an apparatus with none uses Default Daily Rig Check."
            : "New Inspection loads this template when one of these apparatus is picked. Each apparatus has one template; an apparatus with none uses Default Engine Inspection."}
        </p>
        {lookups.apparatus.length === 0 ? <p className="field-hint">No apparatus in Department Details yet.</p> : null}
        <div className="department-edit-grid">
          {lookups.apparatus.map((unit) => {
            const other = linkedElsewhere.get(unit.unitId);
            const checked = apparatus.includes(unit.unitId);
            return (
              <label key={unit.unitId} className="checklist-builder-check">
                <input type="checkbox" checked={checked} onChange={() => toggleApparatus(unit.unitId)} />
                {unit.label}
                {other ? <span className="field-hint"> {checked ? `(moves here from ${other})` : `(on ${other})`}</span> : null}
              </label>
            );
          })}
        </div>
      </article>

      <article className="panel">
        <h3>Header Readings</h3>
        <p className="field-hint">Officer / OOR, Station and the apparatus are always required. Hidden readings are not shown on the form.</p>
        <table className="ems-settings-table">
          <thead>
            <tr>
              <th>Reading</th>
              {READING_MODES.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {INSPECTION_READING_KEYS.map(([key, label]) => (
              <tr key={key}>
                <td>{label}</td>
                {READING_MODES.map(([mode, modeLabel]) => (
                  <td key={mode}>
                    <input
                      type="radio"
                      name={`reading-${key}`}
                      aria-label={`${label} ${modeLabel}`}
                      checked={header.readings[key] === mode}
                      onChange={() => setHeader((previous) => ({ ...previous, readings: { ...previous.readings, [key]: mode } }))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </article>

      <article className="panel">
        <h3>Rows Added From the Apparatus</h3>
        <p className="field-hint">The form adds these rows for the apparatus picked, after the sections below.</p>
        {INSPECTION_EXTRAS.map(([key, label]) => (
          <label key={key} className="checklist-builder-check">
            <input
              type="checkbox"
              checked={header.extras[key]}
              onChange={(event) => setHeader((previous) => ({ ...previous, extras: { ...previous.extras, [key]: event.target.checked } }))}
            />
            {label}
          </label>
        ))}
        {header.extras.kits ? (
          <p className="field-hint">Kit contents are set on Assets &gt; Kits. A kit with no contents listed is left off the form.</p>
        ) : null}
      </article>

      {sections.map((section, sectionIndex) => (
        <article key={section.id} className="panel checklist-builder-section">
          <div className="checklist-builder-section-head">
            <input
              type="text"
              aria-label="Section title"
              placeholder={`Section ${sectionIndex + 1} title, for example Cab`}
              value={section.title}
              onChange={(event) => updateSection(sectionIndex, { ...section, title: event.target.value })}
            />
            <label className="checklist-builder-check">
              <input
                type="checkbox"
                checked={section.defaultNa === true}
                onChange={(event) => updateSection(sectionIndex, { ...section, defaultNa: event.target.checked })}
              />
              Start as N/A
            </label>
            <span className="checklist-builder-actions">
              <button
                type="button"
                className="secondary-button compact-button"
                aria-label="Move section up"
                disabled={sectionIndex === 0}
                onClick={() => setSections((previous) => move(previous, sectionIndex, -1))}
              >
                <ArrowUp size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="secondary-button compact-button"
                aria-label="Move section down"
                disabled={sectionIndex === sections.length - 1}
                onClick={() => setSections((previous) => move(previous, sectionIndex, 1))}
              >
                <ArrowDown size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="secondary-button compact-button"
                aria-label="Remove section"
                disabled={sections.length === 1}
                onClick={() => setSections((previous) => previous.filter((_, at) => at !== sectionIndex))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </span>
          </div>
          {section.id === EQUIPMENT_SECTION_ID ? (
            <p className="field-hint">The unit's Equipment List items are added to this section on the form.</p>
          ) : null}
          {section.items.map((item, itemIndex) => {
            const setItem = (next: InspectionItem) =>
              updateSection(sectionIndex, { ...section, items: section.items.map((entry, at) => (at === itemIndex ? next : entry)) });
            return (
            <div key={item.id} className="checklist-builder-item inspection-builder-item">
              <input
                type="text"
                aria-label="Item label"
                placeholder="Item, for example Seat belts"
                value={item.label}
                onChange={(event) => setItem({ ...item, label: event.target.value })}
              />
              <select
                aria-label="Answer type"
                value={item.type ?? "status"}
                onChange={(event) => setItem(withType(item, event.target.value as InspectionItemType))}
              >
                {ITEM_TYPES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <span className="checklist-builder-actions">
                <button
                  type="button"
                  className="secondary-button compact-button"
                  aria-label="Move item up"
                  disabled={itemIndex === 0}
                  onClick={() => updateSection(sectionIndex, { ...section, items: move(section.items, itemIndex, -1) })}
                >
                  <ArrowUp size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  aria-label="Move item down"
                  disabled={itemIndex === section.items.length - 1}
                  onClick={() => updateSection(sectionIndex, { ...section, items: move(section.items, itemIndex, 1) })}
                >
                  <ArrowDown size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="secondary-button compact-button"
                  aria-label="Remove item"
                  onClick={() => updateSection(sectionIndex, { ...section, items: section.items.filter((_, at) => at !== itemIndex) })}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </span>
              {item.type === "level" || item.type === "select" ? <ChoiceSettings key={item.type} item={item} onChange={setItem} /> : null}
            </div>
            );
          })}
          <button
            type="button"
            className="secondary-button compact-button maintenance-icon-button"
            onClick={() => updateSection(sectionIndex, { ...section, items: [...section.items, { id: newId("i"), label: "" }] })}
          >
            <Plus size={14} aria-hidden="true" /> Add Item
          </button>
        </article>
      ))}
      <div className="header-actions">
        <button
          type="button"
          className="secondary-button compact-button maintenance-icon-button"
          onClick={() => setSections((previous) => [...previous, emptySection()])}
        >
          <Plus size={14} aria-hidden="true" /> Add Section
        </button>
        <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving..." : "Save Template"}
        </button>
      </div>
    </section>
  );
}
