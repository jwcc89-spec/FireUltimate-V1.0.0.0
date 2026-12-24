import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { getAllEmsLists, type EmsLists, type EmsWorkflow } from "../../api/ems";
import { EMS_SECTIONS, fieldLabel, fieldOptions, isStateRequired } from "../../ems/emsForm";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";
import { OptionPicker, RequiredWhenEditor } from "./EmsEditFields";

const ALL_FIELDS = EMS_SECTIONS.flatMap((section) =>
  section.groups.flatMap((group) => (group.fields ?? []).map((field) => ({ field, label: `${section.label} › ${group.label} › ${fieldLabel(field)}` }))),
);
const FIELD_OPTIONS = [...new Map(ALL_FIELDS.filter(({ field }) => !isStateRequired(field.key)).map(({ field, label }) => [field.key, { value: field.key, label }])).values()];
const fieldName = (key: string) => FIELD_OPTIONS.find((option) => option.value === key)?.label.split(" › ").pop() ?? key;

function whenText(workflow: EmsWorkflow): string {
  const field = ALL_FIELDS.find((entry) => entry.field.key === workflow.when.key)?.field;
  const answers = field ? fieldOptions(field) : [];
  const values = workflow.when.values.map((value) => answers.find((option) => option.value === value)?.label ?? value);
  return `${field ? fieldLabel(field) : workflow.when.key} is ${values.join(" or ")}`;
}

function WorkflowDialog({
  workflow,
  lists,
  onCancel,
  onSave,
}: {
  workflow: EmsWorkflow | null;
  lists: EmsLists;
  onCancel: () => void;
  onSave: (next: EmsWorkflow) => Promise<void>;
}) {
  const [name, setName] = useState(workflow?.name ?? "");
  const [when, setWhen] = useState(workflow?.when ?? { key: "", values: [] });
  const [fields, setFields] = useState<string[]>(workflow?.fields ?? []);
  const [procedures, setProcedures] = useState<string[]>(workflow?.procedures ?? []);
  const [medications, setMedications] = useState<string[]>(workflow?.medications ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const labelsOf = (key: string) => (lists[key] ?? []).filter((item) => item.enabled).map((item) => ({ value: item.label, label: item.label }));

  const save = async () => {
    if (!name.trim()) return setError("Give the workflow a name.");
    if (!when.key || when.values.length === 0) return setError("Pick the field and at least one answer that starts this workflow.");
    if (fields.length + procedures.length + medications.length === 0) return setError("Pick at least one field, procedure or medication to require.");
    setSaving(true);
    setError("");
    try {
      await onSave({ id: workflow?.id ?? `wf-${Date.now().toString(36)}`, name: name.trim(), when, fields, procedures, medications });
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the workflow."));
      setSaving(false);
    }
  };

  return (
    <EditDialog title={workflow ? `Edit ${workflow.name}` : "Add Workflow"} error={error} saving={saving} onSave={() => void save()} onCancel={onCancel}>
      <label className="property-form-wide">
        Name
        <input type="text" maxLength={120} value={name} placeholder="For example Chest Pain" onChange={(event) => setName(event.target.value)} />
      </label>
      <RequiredWhenEditor sections={EMS_SECTIONS} self="" value={when} onChange={setWhen} label="Starts when" />
      <div className="property-form-wide">
        <span className="ems-edit-label">Required fields ({fields.length})</span>
        <OptionPicker options={FIELD_OPTIONS} chosen={fields} onChange={setFields} />
      </div>
      <div className="property-form-wide">
        <span className="ems-edit-label">Procedures that must be charted ({procedures.length})</span>
        <OptionPicker options={labelsOf("procedures")} chosen={procedures} onChange={setProcedures} />
      </div>
      <div className="property-form-wide">
        <span className="ems-edit-label">Medications that must be charted ({medications.length})</span>
        <OptionPicker options={labelsOf("medications")} chosen={medications} onChange={setMedications} />
      </div>
    </EditDialog>
  );
}

/** ePCR Settings > Workflows (15.6): many required fields, procedures and medications for one call type. Saves right away. */
export function WorkflowSettingsPanel({ workflows, onSave }: { workflows: EmsWorkflow[]; onSave: (next: EmsWorkflow[]) => Promise<void> }) {
  const [lists, setLists] = useState<EmsLists>({});
  const [editing, setEditing] = useState<EmsWorkflow | "new" | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void getAllEmsLists()
      .then(setLists)
      .catch((loadError) => setError(errorText(loadError, "Could not load the pick lists.")));
  }, []);
  const sorted = useMemo(() => [...workflows].sort((a, b) => a.name.localeCompare(b.name)), [workflows]);

  const remove = async (workflow: EmsWorkflow) => {
    if (!window.confirm(`Remove the ${workflow.name} workflow?`)) return;
    setError("");
    try {
      await onSave(workflows.filter((entry) => entry.id !== workflow.id));
    } catch (removeError) {
      setError(errorText(removeError, "Could not remove the workflow."));
    }
  };

  return (
    <div className="ems-settings-panel">
      <div className="ems-settings-toolbar">
        <p className="field-hint">
          A workflow makes several fields, procedures and medications required for one kind of call. Use Edit Fields on the chart for a single field. Missing workflow items
          show on Review and block Lock like any required field.
        </p>
        <button type="button" className="primary-button compact-button maintenance-icon-button" onClick={() => setEditing("new")}>
          <Plus size={14} aria-hidden="true" /> Add Workflow
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {sorted.length === 0 ? <p className="field-hint">No workflows yet.</p> : null}
      {sorted.map((workflow) => (
        <div key={workflow.id} className="ems-workflow-card">
          <div className="ems-settings-toolbar">
            <strong>{workflow.name}</strong>
            <span className="ems-settings-actions">
              <button type="button" className="ems-icon-button" aria-label={`Edit ${workflow.name}`} onClick={() => setEditing(workflow)}>
                <Pencil size={14} aria-hidden="true" />
              </button>
              <button type="button" className="ems-icon-button" aria-label={`Remove ${workflow.name}`} onClick={() => void remove(workflow)}>
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </span>
          </div>
          <span className="field-hint">When {whenText(workflow)}</span>
          {workflow.fields.length ? <span>Fields: {workflow.fields.map(fieldName).join(", ")}</span> : null}
          {workflow.procedures.length ? <span>Procedures: {workflow.procedures.join(", ")}</span> : null}
          {workflow.medications.length ? <span>Medications: {workflow.medications.join(", ")}</span> : null}
        </div>
      ))}
      {editing ? (
        <WorkflowDialog
          key={editing === "new" ? "new" : editing.id}
          workflow={editing === "new" ? null : editing}
          lists={lists}
          onCancel={() => setEditing(null)}
          onSave={async (next) => {
            await onSave(editing === "new" ? [...workflows, next] : workflows.map((entry) => (entry.id === next.id ? next : entry)));
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
