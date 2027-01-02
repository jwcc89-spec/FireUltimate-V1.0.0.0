import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { getAllEmsLists, type EmsLists } from "../api/ems";
import { OptionPicker as EmsOptionPicker } from "../pages/ems/EmsEditFields";
import { OptionPicker as NerisOptionPicker } from "../pages/neris/NerisEditFields";
import { EditDialog } from "../pages/maintenance/MaintenanceSetupTabs";
import { errorText } from "../pages/maintenance/maintenanceUtils";
import { NerisFlatSingleOptionSelect } from "../NerisFlatSelects";
import { cleanFieldRules, type FieldRule, type FieldRuleCondition } from "./evaluate.mjs";
import "./fieldRules.css";

type Option = { value: string; label: string };

export interface FieldRulesPanelProps {
  kind: "ems" | "neris";
  rules: FieldRule[];
  fieldOptions: Option[];
  optionsForField: (fieldId: string) => Option[];
  onSave: (next: FieldRule[]) => Promise<void>;
}

function emptyRule(): FieldRule {
  return {
    id: `rule-${Date.now().toString(36)}`,
    name: "",
    enabled: true,
    when: [{ field: "", anyOf: [] }],
    then: { require: [], hide: [], show: [], requireProcedures: [], requireMedications: [] },
  };
}

function thenSummary(rule: FieldRule): string {
  const parts = [
    rule.then.require?.length ? `require ${rule.then.require.length} field${rule.then.require.length === 1 ? "" : "s"}` : "",
    rule.then.hide?.length ? `hide ${rule.then.hide.join(", ")}` : "",
    rule.then.show?.length ? `show ${rule.then.show.join(", ")}` : "",
    rule.then.requireProcedures?.length ? `procedures ${rule.then.requireProcedures.join(", ")}` : "",
    rule.then.requireMedications?.length ? `medications ${rule.then.requireMedications.join(", ")}` : "",
  ].filter(Boolean);
  return parts.join("; ") || "no action";
}

function whenSummary(rule: FieldRule, fieldOptions: Option[], optionsForField: (fieldId: string) => Option[]): string {
  if (rule.when.length === 0) return "always";
  return rule.when
    .map((condition) => {
      const field = fieldOptions.find((option) => option.value === condition.field)?.label ?? condition.field;
      const answers = optionsForField(condition.field);
      const values = condition.anyOf.map((value) => answers.find((option) => option.value === value)?.label ?? value);
      return `${field} is ${values.join(" or ")}`;
    })
    .join(" and ");
}

function RuleDialog({
  kind,
  rule,
  fieldOptions,
  optionsForField,
  lists,
  onCancel,
  onSave,
}: {
  kind: "ems" | "neris";
  rule: FieldRule;
  fieldOptions: Option[];
  optionsForField: (fieldId: string) => Option[];
  lists: EmsLists;
  onCancel: () => void;
  onSave: (next: FieldRule) => Promise<void>;
}) {
  const Picker = kind === "ems" ? EmsOptionPicker : NerisOptionPicker;
  const [name, setName] = useState(rule.name);
  const [when, setWhen] = useState<FieldRuleCondition[]>(rule.when.length ? rule.when : [{ field: "", anyOf: [] }]);
  const [require, setRequire] = useState<string[]>(rule.then.require ?? []);
  const [hide, setHide] = useState<string[]>(rule.then.hide ?? []);
  const [show, setShow] = useState<string[]>(rule.then.show ?? []);
  const [procedures, setProcedures] = useState<string[]>(rule.then.requireProcedures ?? []);
  const [medications, setMedications] = useState<string[]>(rule.then.requireMedications ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const labelsOf = (key: string) => (lists[key] ?? []).filter((item) => item.enabled).map((item) => ({ value: item.label, label: item.label }));

  const save = async () => {
    if (!name.trim()) return setError("Give the rule a name.");
    const cleanedWhen = when.filter((condition) => condition.field && condition.anyOf.length);
    if (cleanedWhen.length === 0) return setError("Add at least one condition: a field and one or more answers.");
    if (require.length + hide.length + show.length + procedures.length + medications.length === 0) {
      return setError("Pick at least one action: require, hide, show, or a procedure or medication.");
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        id: rule.id,
        name: name.trim(),
        enabled: rule.enabled,
        when: cleanedWhen,
        then: {
          require,
          hide,
          show,
          requireProcedures: kind === "ems" ? procedures : [],
          requireMedications: kind === "ems" ? medications : [],
        },
      });
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the rule."));
      setSaving(false);
    }
  };

  return (
    <EditDialog title={rule.name ? `Edit ${rule.name}` : "Add field rule"} error={error} saving={saving} onSave={() => void save()} onCancel={onCancel}>
      <label className="property-form-wide">
        Name
        <input type="text" maxLength={120} value={name} placeholder="For example Chest Pain needs 12-lead" onChange={(event) => setName(event.target.value)} />
      </label>
      {when.map((condition, index) => (
        <div key={index} className="property-form-wide field-rules-condition">
          <span className="ems-edit-label">{index === 0 ? "When" : "And when"}</span>
          <NerisFlatSingleOptionSelect
            inputId={`field-rule-when-${rule.id}-${index}`}
            value={condition.field}
            options={fieldOptions}
            onChange={(field) => setWhen(when.map((entry, i) => (i === index ? { field, anyOf: [] } : entry)))}
            placeholder="Pick a field"
            searchPlaceholder="Search fields"
            usePortal
            allowClear
          />
          {condition.field ? (
            <>
              <p className="field-hint">…has one of these answers:</p>
              <Picker
                options={optionsForField(condition.field)}
                chosen={condition.anyOf}
                onChange={(anyOf) => setWhen(when.map((entry, i) => (i === index ? { ...entry, anyOf } : entry)))}
              />
            </>
          ) : null}
        </div>
      ))}
      <button type="button" className="secondary-button compact-button" onClick={() => setWhen([...when, { field: "", anyOf: [] }])}>
        Add another condition
      </button>
      <div className="property-form-wide">
        <span className="ems-edit-label">Then require these fields ({require.length})</span>
        <Picker options={fieldOptions} chosen={require} onChange={setRequire} />
      </div>
      <div className="property-form-wide">
        <span className="ems-edit-label">Then hide these fields ({hide.length})</span>
        <Picker options={fieldOptions} chosen={hide} onChange={setHide} />
      </div>
      <div className="property-form-wide">
        <span className="ems-edit-label">Then show these fields ({show.length})</span>
        <Picker options={fieldOptions} chosen={show} onChange={setShow} />
      </div>
      {kind === "ems" ? (
        <>
          <div className="property-form-wide">
            <span className="ems-edit-label">Procedures that must be charted ({procedures.length})</span>
            <Picker options={labelsOf("procedures")} chosen={procedures} onChange={setProcedures} />
          </div>
          <div className="property-form-wide">
            <span className="ems-edit-label">Medications that must be charted ({medications.length})</span>
            <Picker options={labelsOf("medications")} chosen={medications} onChange={setMedications} />
          </div>
        </>
      ) : null}
    </EditDialog>
  );
}

/** Add, edit and turn off field rules on ePCR or NERIS Edit Fields. */
export function FieldRulesPanel({ kind, rules, fieldOptions, optionsForField, onSave }: FieldRulesPanelProps) {
  const [lists, setLists] = useState<EmsLists>({});
  const [editing, setEditing] = useState<FieldRule | "new" | null>(null);
  const [error, setError] = useState("");
  const cleaned = useMemo(() => cleanFieldRules(rules), [rules]);

  useEffect(() => {
    if (kind !== "ems") return;
    void getAllEmsLists()
      .then(setLists)
      .catch((loadError) => setError(errorText(loadError, "Could not load the pick lists.")));
  }, [kind]);

  const saveRules = async (next: FieldRule[]) => {
    setError("");
    await onSave(cleanFieldRules(next));
  };

  return (
    <div className="field-rules-panel">
      <div className="field-rules-toolbar">
        <div>
          <strong>Field rules</strong>
          <p className="field-hint">
            When every condition matches, the rule can require, hide or show fields
            {kind === "ems" ? ", and require procedures or medications" : ""}. Two rules cover an or.
          </p>
        </div>
        <button type="button" className="primary-button compact-button" onClick={() => setEditing("new")}>
          <Plus size={14} aria-hidden="true" /> Add rule
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {cleaned.length === 0 ? <p className="field-hint">No extra field rules yet. The older one-condition settings still work.</p> : null}
      {cleaned.map((rule) => (
        <div key={rule.id} className={`field-rules-card${rule.enabled ? "" : " is-off"}`}>
          <div className="field-rules-toolbar">
            <strong>{rule.name}</strong>
            <span>
              <button
                type="button"
                className="secondary-button compact-button"
                onClick={() => void saveRules(cleaned.map((entry) => (entry.id === rule.id ? { ...entry, enabled: !entry.enabled } : entry)))}
              >
                {rule.enabled ? "Turn off" : "Turn on"}
              </button>{" "}
              <button type="button" className="secondary-button compact-button" aria-label={`Edit ${rule.name}`} onClick={() => setEditing(rule)}>
                <Pencil size={14} aria-hidden="true" />
              </button>{" "}
              <button
                type="button"
                className="secondary-button compact-button"
                aria-label={`Remove ${rule.name}`}
                onClick={() => window.confirm(`Remove the ${rule.name} rule?`) && void saveRules(cleaned.filter((entry) => entry.id !== rule.id))}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </span>
          </div>
          <span className="field-hint">When {whenSummary(rule, fieldOptions, optionsForField)}</span>
          <span>{thenSummary(rule)}</span>
        </div>
      ))}
      {editing ? (
        <RuleDialog
          key={editing === "new" ? "new" : editing.id}
          kind={kind}
          rule={editing === "new" ? emptyRule() : editing}
          fieldOptions={fieldOptions}
          optionsForField={optionsForField}
          lists={lists}
          onCancel={() => setEditing(null)}
          onSave={async (next) => {
            const exists = cleaned.some((entry) => entry.id === next.id);
            await saveRules(exists ? cleaned.map((entry) => (entry.id === next.id ? next : entry)) : [...cleaned, next]);
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
