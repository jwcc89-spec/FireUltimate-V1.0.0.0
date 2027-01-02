import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { NerisFieldLayout, NerisWorkflow } from "../../api/nerisFieldLayout";
import { NERIS_FORM_SECTIONS } from "../../nerisMetadata";
import {
  allNerisEditFields,
  findNerisEditField,
  nerisEditFieldOptions,
} from "../../nerisEditCatalog";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";
import { OptionPicker, RequiredWhenEditor } from "./NerisEditFields";
import "./nerisWorkflows.css";

function workflowKeepIds(layout: NerisFieldLayout): string[] {
  return (layout.workflows ?? []).flatMap((workflow) => [workflow.when.key, ...workflow.fields]);
}

function workflowFieldOptions(layout: NerisFieldLayout): Array<{ value: string; label: string }> {
  const sectionLabel = Object.fromEntries(NERIS_FORM_SECTIONS.map((section) => [section.id, section.label]));
  return allNerisEditFields(workflowKeepIds(layout))
    .filter((field) => !field.hideOnly)
    .map((field) => ({
      value: field.id,
      label: `${sectionLabel[field.sectionId] ?? field.sectionId} › ${field.label}`,
    }));
}

function fieldName(fieldId: string): string {
  return findNerisEditField(fieldId)?.label ?? fieldId;
}

function whenText(workflow: NerisWorkflow): string {
  const field = findNerisEditField(workflow.when.key);
  const answers = nerisEditFieldOptions(field);
  const values = workflow.when.values.map(
    (value) => answers.find((option) => option.value === value)?.label ?? value,
  );
  return `${field?.label ?? workflow.when.key} is ${values.join(" or ")}`;
}

function WorkflowDialog({
  workflow,
  fieldOptions,
  onCancel,
  onSave,
}: {
  workflow: NerisWorkflow | null;
  fieldOptions: Array<{ value: string; label: string }>;
  onCancel: () => void;
  onSave: (next: NerisWorkflow) => Promise<void>;
}) {
  const [name, setName] = useState(workflow?.name ?? "");
  const [when, setWhen] = useState(workflow?.when ?? { key: "", values: [] });
  const [fields, setFields] = useState<string[]>(workflow?.fields ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!name.trim()) return setError("Give the workflow a name.");
    if (!when.key || when.values.length === 0) {
      return setError("Pick the field and at least one answer that starts this workflow.");
    }
    if (fields.length === 0) return setError("Pick at least one field to require.");
    setSaving(true);
    setError("");
    try {
      await onSave({
        id: workflow?.id ?? `wf-${Date.now().toString(36)}`,
        name: name.trim(),
        when,
        fields,
      });
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the workflow."));
      setSaving(false);
    }
  };

  return (
    <EditDialog
      title={workflow ? `Edit ${workflow.name}` : "Add Workflow"}
      error={error}
      saving={saving}
      onSave={() => void save()}
      onCancel={onCancel}
    >
      <label className="property-form-wide">
        Name
        <input
          type="text"
          maxLength={120}
          value={name}
          placeholder="For example Automatic alarm"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <RequiredWhenEditor
        self=""
        value={when}
        onChange={setWhen}
        label="Starts when"
        keepIds={workflow ? [workflow.when.key, ...workflow.fields] : []}
      />
      <div className="property-form-wide">
        <span className="ems-edit-label">Required fields ({fields.length})</span>
        <OptionPicker options={fieldOptions} chosen={fields} onChange={setFields} />
      </div>
    </EditDialog>
  );
}

/** NERIS workflows: one condition can require several fields. Saves with the field layout. */
export function NerisWorkflowSettings({
  layout,
  onSaveLayout,
  onClose,
}: {
  layout: NerisFieldLayout;
  onSaveLayout: (next: NerisFieldLayout) => Promise<void>;
  onClose: () => void;
}) {
  const workflows = useMemo(() => layout.workflows ?? [], [layout.workflows]);
  const fieldOptions = useMemo(() => workflowFieldOptions(layout), [layout]);
  const [editing, setEditing] = useState<NerisWorkflow | "new" | null>(null);
  const [error, setError] = useState("");
  const sorted = useMemo(() => [...workflows].sort((a, b) => a.name.localeCompare(b.name)), [workflows]);

  const saveWorkflows = async (next: NerisWorkflow[]) => {
    setError("");
    await onSaveLayout({ ...layout, workflows: next });
  };

  const remove = async (workflow: NerisWorkflow) => {
    if (!window.confirm(`Remove the ${workflow.name} workflow?`)) return;
    try {
      await saveWorkflows(workflows.filter((entry) => entry.id !== workflow.id));
    } catch (removeError) {
      setError(errorText(removeError, "Could not remove the workflow."));
    }
  };

  return (
    <div className="validation-modal-backdrop" role="dialog" aria-modal="true">
      <div className="validation-modal panel neris-workflow-modal">
        <h2>Workflows</h2>
        <p className="field-hint">
          A workflow makes several fields required when one answer matches, such as Automatic alarm = Yes.
          Use Edit Fields for a single field. Hidden fields stay out of the workflow.
        </p>
        <div className="neris-workflow-toolbar">
          <button type="button" className="primary-button compact-button" onClick={() => setEditing("new")}>
            <Plus size={14} aria-hidden="true" /> Add Workflow
          </button>
        </div>
        {error ? <p className="field-error">{error}</p> : null}
        {sorted.length === 0 ? <p className="field-hint">No workflows yet.</p> : null}
        {sorted.map((workflow) => (
          <div key={workflow.id} className="neris-workflow-card">
            <div className="neris-workflow-toolbar">
              <strong>{workflow.name}</strong>
              <span>
                <button type="button" className="secondary-button compact-button" aria-label={`Edit ${workflow.name}`} onClick={() => setEditing(workflow)}>
                  <Pencil size={14} aria-hidden="true" />
                </button>{" "}
                <button type="button" className="secondary-button compact-button" aria-label={`Remove ${workflow.name}`} onClick={() => void remove(workflow)}>
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </span>
            </div>
            <span className="field-hint">When {whenText(workflow)}</span>
            <span>Fields: {workflow.fields.map(fieldName).join(", ")}</span>
          </div>
        ))}
        <div className="validation-modal-actions">
          <button type="button" className="secondary-button compact-button" onClick={onClose}>
            Close
          </button>
        </div>
        {editing ? (
          <WorkflowDialog
            key={editing === "new" ? "new" : editing.id}
            workflow={editing === "new" ? null : editing}
            fieldOptions={fieldOptions}
            onCancel={() => setEditing(null)}
            onSave={async (next) => {
              await saveWorkflows(
                editing === "new" ? [...workflows, next] : workflows.map((entry) => (entry.id === next.id ? next : entry)),
              );
              setEditing(null);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
