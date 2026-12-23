import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  DEFAULT_INSPECTION_HEADER,
  INSPECTION_READING_KEYS,
  createInspectionTemplate,
  deleteInspectionTemplate,
  getInspectionTemplates,
  updateInspectionTemplate,
  type InspectionHeader,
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

/**
 * Build or edit an apparatus inspection template. Saving changed items or readings makes a new version;
 * inspections already done keep the wording they were done with. `copyOf` starts a new template from another.
 */
export function ApparatusTemplateEditor({
  template,
  copyOf,
  onClose,
}: {
  template: InspectionTemplate | null;
  copyOf?: InspectionTemplate | null;
  onClose: (changed: boolean) => void;
}) {
  const source = template ?? copyOf ?? null;
  const [name, setName] = useState(template?.name ?? (copyOf ? `${copyOf.name} (copy)` : ""));
  const [enabled, setEnabled] = useState(template?.enabled ?? true);
  const [header, setHeader] = useState<InspectionHeader>(() => source?.header ?? DEFAULT_INSPECTION_HEADER);
  const [sections, setSections] = useState<InspectionSection[]>(() =>
    source ? source.sections.map((section) => ({ id: section.id, title: section.title, defaultNa: section.defaultNa, items: section.items.map((item) => ({ id: item.id, label: item.label })) })) : [emptySection()],
  );
  const [apparatus, setApparatus] = useState<string[]>(() => template?.apparatus ?? []);
  const [linkedElsewhere, setLinkedElsewhere] = useState<Map<string, string>>(new Map());
  const lookups = useModuleLookups();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getInspectionTemplates()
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
  }, [template?.templateId]);

  const toggleApparatus = (unitId: string) =>
    setApparatus((previous) => (previous.includes(unitId) ? previous.filter((entry) => entry !== unitId) : [...previous, unitId]));

  const updateSection = (index: number, section: InspectionSection) =>
    setSections((previous) => previous.map((entry, at) => (at === index ? section : entry)));

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const input = { name, enabled, apparatus, header, sections };
      if (template) await updateInspectionTemplate(template.templateId, input);
      else await createInspectionTemplate(input);
      onClose(true);
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the template."));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!template || !window.confirm(`Delete "${template.name}"? Inspections already done with it are kept.`)) return;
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
          Inspection Templates
        </button>
        <span>&gt; {template ? template.name : "New Template"}</span>
      </div>
      <header className="page-header">
        <div>
          <h1 className="page-title-keep">{template ? "Edit Inspection Template" : "New Inspection Template"}</h1>
          <p>
            {template
              ? `Version ${template.version}. Saving changed items or readings makes version ${template.version + 1}; inspections already done keep their wording.`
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
            <input type="text" placeholder="For example Ambulance Inspection" value={name} onChange={(event) => setName(event.target.value)} />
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
          New Inspection loads this template when one of these apparatus is picked. Each apparatus has one template; an apparatus with none
          uses Default Engine Inspection.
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
                      onChange={() => setHeader((previous) => ({ readings: { ...previous.readings, [key]: mode } }))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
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
          {section.items.map((item, itemIndex) => (
            <div key={item.id} className="checklist-builder-item">
              <input
                type="text"
                aria-label="Item label"
                placeholder="Item, for example Seat belts"
                value={item.label}
                onChange={(event) =>
                  updateSection(sectionIndex, {
                    ...section,
                    items: section.items.map((entry, at) => (at === itemIndex ? { ...entry, label: event.target.value } : entry)),
                  })
                }
              />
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
            </div>
          ))}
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
