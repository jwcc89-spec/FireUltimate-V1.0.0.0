import { useCallback, useEffect, useState } from "react";
import { getCustomFields, type CustomFieldDefinition } from "../../api/customFields";
import {
  emptyNerisFieldLayout,
  getNerisFieldLayout,
  saveNerisFieldLayout,
  type NerisFieldLayout,
} from "../../api/nerisFieldLayout";
import { NERIS_FORM_SECTIONS, type NerisFieldMetadata, type NerisSectionId } from "../../nerisMetadata";
import { allNerisEditFields, findNerisEditField, nerisEditFieldOptions, nerisEditFields } from "../../nerisEditCatalog";
import {
  NerisAddDepartmentFieldDialog,
  NerisEditFieldsList,
  NerisFieldSettingsDialog,
} from "./NerisEditFields";
import { placementsForNerisGroup, type NerisCustomPlacement } from "./nerisCustomPlacements";
import { NerisWorkflowSettings } from "./NerisWorkflowSettings";
import { FieldRulesPanel } from "../../fieldRules/FieldRulesPanel";

/** Same Edit Fields tools as the NERIS report, without opening a report. */
export function NerisEditFieldsAdminPanel() {
  const [layout, setLayout] = useState<NerisFieldLayout | null>(null);
  const [definitions, setDefinitions] = useState<CustomFieldDefinition[]>([]);
  const [sectionId, setSectionId] = useState<NerisSectionId>("core");
  const [editingBuiltIn, setEditingBuiltIn] = useState<NerisFieldMetadata | null>(null);
  const [editingCustom, setEditingCustom] = useState<NerisCustomPlacement | null>(null);
  const [adding, setAdding] = useState(false);
  const [workflowsOpen, setWorkflowsOpen] = useState(false);
  const [error, setError] = useState("");

  const refreshCustom = useCallback(async () => {
    setDefinitions(await getCustomFields());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getNerisFieldLayout()
      .then((next) => {
        if (!cancelled) {
          setLayout({
            ...emptyNerisFieldLayout(),
            ...next,
            workflows: next.workflows ?? [],
            relaxedRequiredFields: next.relaxedRequiredFields ?? [],
            fieldButtons: next.fieldButtons ?? {},
            fieldRules: next.fieldRules ?? [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLayout(emptyNerisFieldLayout());
          setError("Could not load NERIS field settings.");
        }
      });
    void getCustomFields()
      .then((next) => {
        if (!cancelled) setDefinitions(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const saveLayout = useCallback(async (next: NerisFieldLayout) => {
    const saved = await saveNerisFieldLayout(next);
    setLayout(saved);
  }, []);

  const sections = NERIS_FORM_SECTIONS.filter((section) => section.id !== "admin");
  const fields = nerisEditFields(sectionId);
  const customPlacements = placementsForNerisGroup(definitions, sectionId, "", { includeSectionOrphans: true });

  return (
    <div className="ems-settings-panel">
      <div className="neris-settings-toolbar">
        <p className="field-hint">
          Hide, require, or add department fields for every NERIS report. Same settings as Edit Fields on a report.
        </p>
        <button type="button" className="secondary-button compact-button" onClick={() => setWorkflowsOpen(true)} disabled={!layout}>
          Workflows
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {!layout ? (
        <p className="field-hint">Loading…</p>
      ) : (
        <>
          <nav className="neris-settings-section-tabs" aria-label="NERIS report sections">
            {sections.map((section) => (
              <button
                key={section.id}
                type="button"
                className={section.id === sectionId ? "active" : ""}
                onClick={() => setSectionId(section.id)}
              >
                {section.label}
              </button>
            ))}
          </nav>
          <FieldRulesPanel
            kind="neris"
            rules={layout.fieldRules ?? []}
            fieldOptions={allNerisEditFields().map((field) => ({
              value: field.id,
              label: `${field.label} (${field.sectionId})`,
            }))}
            optionsForField={(fieldId) =>
              nerisEditFieldOptions(findNerisEditField(fieldId)).map((option) => ({
                value: option.value,
                label: option.label,
              }))
            }
            onSave={async (fieldRules) => {
              await saveLayout({ ...layout, fieldRules });
            }}
          />
          <NerisEditFieldsList
            fields={fields}
            layout={layout}
            customPlacements={customPlacements}
            onEditBuiltIn={setEditingBuiltIn}
            onEditCustom={setEditingCustom}
            onAdd={() => setAdding(true)}
            canAdd
          />
        </>
      )}
      {editingBuiltIn && layout ? (
        <NerisFieldSettingsDialog
          field={{ id: editingBuiltIn.id, label: editingBuiltIn.label }}
          layout={layout}
          onSaveLayout={saveLayout}
          onCustomChanged={refreshCustom}
          onCancel={() => setEditingBuiltIn(null)}
        />
      ) : null}
      {editingCustom && layout ? (
        <NerisFieldSettingsDialog
          field={{
            id: editingCustom.definition.chartKey,
            label: editingCustom.placement.label || editingCustom.definition.label,
          }}
          layout={layout}
          custom={editingCustom}
          onSaveLayout={saveLayout}
          onCustomChanged={refreshCustom}
          onCancel={() => setEditingCustom(null)}
        />
      ) : null}
      {adding ? (
        <NerisAddDepartmentFieldDialog
          sectionId={sectionId}
          groupId=""
          definitions={definitions}
          onDone={async () => {
            await refreshCustom();
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : null}
      {workflowsOpen && layout ? (
        <NerisWorkflowSettings
          layout={layout}
          onSaveLayout={saveLayout}
          onClose={() => setWorkflowsOpen(false)}
        />
      ) : null}
    </div>
  );
}
