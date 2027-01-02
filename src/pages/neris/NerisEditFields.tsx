import { useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import {
  deleteCustomFieldPlacement,
  updateCustomFieldDefinition,
  updateCustomFieldPlacement,
  type CustomFieldDefinition,
} from "../../api/customFields";
import type { NerisFieldLayout, NerisRequiredWhen } from "../../api/nerisFieldLayout";
import {
  type NerisFieldMetadata,
  type NerisSectionId,
} from "../../nerisMetadata";
import {
  NERIS_MAX_BUTTONS,
  allNerisEditFields,
  canUseNerisButtons,
  findNerisEditField,
  nerisEditFieldOptions,
  nerisEditPolicy,
  type NerisEditField,
} from "../../nerisEditCatalog";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { AddCustomFieldDialog } from "../ems/EmsEditFields";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText } from "../maintenance/maintenanceUtils";
import type { NerisCustomPlacement } from "./nerisCustomPlacements";

type Option = { value: string; label: string };

export function OptionPicker({
  options,
  chosen,
  max,
  onChange,
}: {
  options: Option[];
  chosen: string[];
  max?: number;
  onChange: (next: string[]) => void;
}) {
  const [filter, setFilter] = useState("");
  const shown = options
    .filter((option) => option.label.toLowerCase().includes(filter.trim().toLowerCase()))
    .slice(0, 80);
  return (
    <div className="ems-edit-options">
      {options.length > 6 ? (
        <input
          type="search"
          placeholder="Filter answers"
          value={filter}
          aria-label="Filter answers"
          onChange={(event) => setFilter(event.target.value)}
        />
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
                onChange={() =>
                  onChange(on ? chosen.filter((value) => value !== option.value) : [...chosen, option.value])
                }
              />
              <span className="ems-edit-option-text">{option.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function triggerFieldOptions(self: string, keepIds: string[]): Option[] {
  return allNerisEditFields(keepIds)
    .filter((field) => field.id !== self && nerisEditFieldOptions(field).length > 0)
    .map((field) => ({ value: field.id, label: `${field.label} (${field.sectionId})` }));
}

function optionsForFieldId(fieldId: string): Option[] {
  return nerisEditFieldOptions(findNerisEditField(fieldId));
}

export function RequiredWhenEditor({
  self,
  value,
  onChange,
  label = "Required only when",
  keepIds = [],
}: {
  self: string;
  value: NerisRequiredWhen;
  onChange: (next: NerisRequiredWhen) => void;
  label?: string;
  keepIds?: string[];
}) {
  const triggers = useMemo(() => triggerFieldOptions(self, keepIds), [self, keepIds]);
  return (
    <div className="property-form-wide">
      <span className="ems-edit-label">{label}</span>
      <NerisFlatSingleOptionSelect
        inputId={`neris-required-when-${self}`}
        value={value.key}
        options={triggers}
        onChange={(key) => onChange({ key, values: [] })}
        placeholder="No condition"
        searchPlaceholder="Search NERIS fields"
        usePortal
        allowClear
      />
      {value.key ? (
        <>
          <p className="field-hint">…has one of these answers:</p>
          <OptionPicker
            options={optionsForFieldId(value.key)}
            chosen={value.values}
            onChange={(values) => onChange({ ...value, values })}
          />
        </>
      ) : null}
    </div>
  );
}

/** Settings for one built-in NERIS field or one department custom field on this tab. */
export function NerisFieldSettingsDialog({
  field,
  layout,
  custom,
  onSaveLayout,
  onCustomChanged,
  onCancel,
}: {
  field: { id: string; label: string };
  layout: NerisFieldLayout;
  custom?: NerisCustomPlacement;
  onSaveLayout: (next: NerisFieldLayout) => Promise<void>;
  onCustomChanged: () => Promise<void>;
  onCancel: () => void;
}) {
  const builtIn = !custom ? findNerisEditField(field.id) : undefined;
  const policy = builtIn ? nerisEditPolicy(builtIn) : null;
  const nerisLocked = Boolean(policy?.locked);
  const nerisConditional = Boolean(policy?.conditional);
  const recommended = Boolean(policy?.recommended);
  const canRequire = custom ? true : Boolean(policy?.canRequire);
  const relaxed = (layout.relaxedRequiredFields ?? []).includes(field.id);
  const [hidden, setHidden] = useState(layout.hiddenFields.includes(field.id));
  const [required, setRequired] = useState(
    custom
      ? custom.placement.required
      : layout.requiredFields.includes(field.id) ||
          nerisLocked ||
          (nerisConditional && layout.requiredFields.includes(field.id)) ||
          (recommended && !relaxed && Boolean(builtIn?.required || builtIn?.requiredIf)),
  );
  const [requiredWhen, setRequiredWhen] = useState<NerisRequiredWhen>(() => {
    if (custom) {
      return {
        key: custom.placement.requiredWhen?.key ?? "",
        values: custom.placement.requiredWhen?.values ?? [],
      };
    }
    const rule = layout.requiredWhen[field.id];
    return { key: rule?.key ?? "", values: rule?.values ?? [] };
  });
  const [screenLabel, setScreenLabel] = useState(custom?.placement.label ?? "");
  const [name, setName] = useState(custom?.definition.label ?? "");
  const [answers, setAnswers] = useState(
    custom ? custom.definition.options.map((option) => option.label).join("\n") : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const buttonsAllowed = Boolean(builtIn && canUseNerisButtons(builtIn));
  const currentButtons = layout.fieldButtons?.[field.id];
  const [answerLayout, setAnswerLayout] = useState<"default" | "dropdown" | "buttons">(currentButtons?.mode ?? "default");
  const [buttonCodes, setButtonCodes] = useState<string[]>(currentButtons?.codes ?? []);
  const listKind = custom && (custom.definition.kind === "select" || custom.definition.kind === "multi");
  const savedConditionKey = layout.requiredWhen[field.id]?.key ?? "";

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const rule =
        requiredWhen.key && requiredWhen.values.length
          ? { key: requiredWhen.key, values: requiredWhen.values }
          : null;
      if (custom) {
        if (
          name.trim() !== custom.definition.label ||
          (listKind && answers !== custom.definition.options.map((option) => option.label).join("\n"))
        ) {
          await updateCustomFieldDefinition(custom.definition.id, {
            label: name.trim(),
            ...(listKind
              ? {
                  options: [
                    ...new Set(
                      answers
                        .split("\n")
                        .map((line) => line.trim())
                        .filter(Boolean),
                    ),
                  ].map((line) => ({ value: line, label: line })),
                }
              : {}),
          });
        }
        await updateCustomFieldPlacement(custom.placement.id, {
          label: screenLabel.trim(),
          required,
          requiredWhen: rule ?? {},
        });
        await onCustomChanged();
      } else {
        const hiddenFields = new Set(layout.hiddenFields);
        if (hidden && !nerisLocked) hiddenFields.add(field.id);
        else hiddenFields.delete(field.id);
        const requiredFields = new Set(layout.requiredFields);
        const relaxedRequiredFields = new Set(layout.relaxedRequiredFields ?? []);
        if (nerisConditional) {
          if (canRequire && required && !hidden) requiredFields.add(field.id);
          else requiredFields.delete(field.id);
          relaxedRequiredFields.delete(field.id);
        } else if (canRequire && required && !nerisLocked && !hidden && (!recommended || layout.requiredFields.includes(field.id))) {
          requiredFields.add(field.id);
        } else requiredFields.delete(field.id);
        if (!nerisConditional && canRequire && recommended && (!required || hidden)) relaxedRequiredFields.add(field.id);
        else if (canRequire && !nerisConditional) relaxedRequiredFields.delete(field.id);
        const requiredWhenMap = { ...layout.requiredWhen };
        if (canRequire && rule && !nerisLocked && !hidden) requiredWhenMap[field.id] = rule;
        else if (canRequire) delete requiredWhenMap[field.id];
        if (buttonsAllowed && answerLayout === "buttons" && buttonCodes.length === 0) {
          setError("Pick at least one answer for the buttons.");
          setSaving(false);
          return;
        }
        const fieldButtons = { ...(layout.fieldButtons ?? {}) };
        if (buttonsAllowed && answerLayout === "dropdown") fieldButtons[field.id] = { mode: "dropdown", codes: [] };
        else if (buttonsAllowed && answerLayout === "buttons") {
          fieldButtons[field.id] = { mode: "buttons", codes: buttonCodes.slice(0, NERIS_MAX_BUTTONS) };
        } else delete fieldButtons[field.id];
        await onSaveLayout({
          ...layout,
          hiddenFields: [...hiddenFields],
          requiredFields: [...requiredFields],
          requiredWhen: requiredWhenMap,
          relaxedRequiredFields: [...relaxedRequiredFields],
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
    if (
      !custom ||
      !window.confirm(
        `Remove ${screenLabel || custom.definition.label} from this NERIS tab? Saved answers stay with the incident.`,
      )
    ) {
      return;
    }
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
      title={`Field: ${field.label}`}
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
            <input
              value={screenLabel}
              placeholder={custom.definition.label}
              onChange={(event) => setScreenLabel(event.target.value)}
            />
          </label>
          <p className="field-hint property-form-wide">
            Department field. Kept out of the NERIS export. ePCRs on this call can share the same answer.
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
            {field.id}
            {policy?.locked ? " · Required by NERIS: it always shows and stays required." : ""}
            {policy?.conditional
              ? " · NERIS requires this for some incident types. On those it always shows and stays required, even if hidden here."
              : ""}
            {recommended ? " · Recommended by NERIS. Untick Required to make it optional." : ""}
          </p>
          <label className="ems-edit-check">
            <input
              type="checkbox"
              checked={hidden && !nerisLocked}
              disabled={nerisLocked}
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
      {canRequire ? (
        <label className="ems-edit-check">
          <input
            type="checkbox"
            checked={(required || nerisLocked) && !hidden}
            disabled={nerisLocked || hidden}
            onChange={(event) => setRequired(event.target.checked)}
          />
          {nerisConditional ? "Required on every incident type" : "Required"}
          {hidden && !nerisLocked ? <span className="field-hint"> (turn off Hide first)</span> : null}
        </label>
      ) : null}
      {canRequire && !nerisLocked && !hidden ? (
        <RequiredWhenEditor
          self={field.id}
          value={requiredWhen}
          onChange={setRequiredWhen}
          keepIds={savedConditionKey ? [savedConditionKey] : []}
        />
      ) : null}
      {!custom && buttonsAllowed ? (
        <div className="property-form-wide">
          <span className="ems-edit-label">Answers shown as</span>
          <div className="ems-edit-radios">
            {(
              [
                ["default", "Standard"],
                ["dropdown", "Dropdown only"],
                ["buttons", `Up to ${NERIS_MAX_BUTTONS} buttons + Other`],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="ems-edit-check">
                <input
                  type="radio"
                  name={`neris-layout-${field.id}`}
                  checked={answerLayout === value}
                  onChange={() => setAnswerLayout(value)}
                />
                {label}
              </label>
            ))}
          </div>
          {answerLayout === "buttons" ? (
            <>
              <p className="field-hint">
                Pick the answers crews use most ({buttonCodes.length}/{NERIS_MAX_BUTTONS}). Every other answer stays under Other.
              </p>
              <OptionPicker
                options={nerisEditFieldOptions(builtIn).map((option) => ({ value: option.value, label: option.label }))}
                chosen={buttonCodes}
                max={NERIS_MAX_BUTTONS}
                onChange={setButtonCodes}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </EditDialog>
  );
}

/** Edit Fields mode list for one NERIS group: built-in fields, then department fields, then Add. */
export function NerisEditFieldsList({
  fields,
  layout,
  customPlacements,
  onEditBuiltIn,
  onEditCustom,
  onAdd,
  canAdd,
}: {
  fields: Array<NerisFieldMetadata | NerisEditField>;
  layout: NerisFieldLayout | null;
  customPlacements: NerisCustomPlacement[];
  onEditBuiltIn: (field: NerisFieldMetadata) => void;
  onEditCustom: (entry: NerisCustomPlacement) => void;
  onAdd: () => void;
  canAdd: boolean;
}) {
  const hidden = new Set(layout?.hiddenFields ?? []);
  const required = new Set(layout?.requiredFields ?? []);
  return (
    <div className="ems-edit-list">
      {fields.map((field) => {
        const policy = nerisEditPolicy(field);
        const relaxed = (layout?.relaxedRequiredFields ?? []).includes(field.id);
        const when = layout?.requiredWhen[field.id];
        const tags = [
          policy.tag,
          policy.canRequire && !policy.locked && required.has(field.id) ? "Required" : "",
          policy.canRequire && policy.recommended && !relaxed ? "Required" : "",
          policy.canRequire && !policy.locked && when?.key && when.values?.length
            ? "Required when…"
            : "",
          hidden.has(field.id) && !policy.locked ? "Hidden" : "",
          layout?.fieldButtons?.[field.id]?.mode === "dropdown" ? "Dropdown" : "",
          layout?.fieldButtons?.[field.id]?.mode === "buttons"
            ? `${layout.fieldButtons[field.id].codes.length} buttons`
            : "",
        ].filter(Boolean);
        return (
          <button
            key={field.id}
            type="button"
            className={`ems-edit-row${hidden.has(field.id) && !policy.locked ? " is-hidden" : ""}`}
            disabled={!layout}
            onClick={() => onEditBuiltIn(field)}
          >
            <span className="ems-edit-row-label">{field.label}</span>
            <span className="ems-edit-row-tags">
              {tags.map((tag) => (
                <span key={tag} className="ems-edit-tag">
                  {tag}
                </span>
              ))}
            </span>
            <Pencil size={14} aria-hidden="true" />
          </button>
        );
      })}
      {customPlacements.map((entry) => {
        const label = entry.placement.label || entry.definition.label;
        const when = entry.placement.requiredWhen;
        const tags = [
          entry.placement.required ? "Required" : "",
          when?.key && when.values?.length ? "Required when…" : "",
          entry.definition.placements.some((placement) => placement.module === "ems")
            ? "Also on ePCR"
            : "Department field",
        ].filter(Boolean);
        return (
          <button
            key={entry.placement.id}
            type="button"
            className="ems-edit-row"
            onClick={() => onEditCustom(entry)}
          >
            <span className="ems-edit-row-label">{label}</span>
            <span className="ems-edit-row-tags">
              {tags.map((tag) => (
                <span key={tag} className="ems-edit-tag">
                  {tag}
                </span>
              ))}
            </span>
            <Pencil size={14} aria-hidden="true" />
          </button>
        );
      })}
      {canAdd ? (
        <button
          type="button"
          className="secondary-button compact-button maintenance-icon-button ems-edit-add"
          onClick={onAdd}
        >
          <Plus size={14} aria-hidden="true" /> Add department field
        </button>
      ) : null}
    </div>
  );
}

export function NerisAddDepartmentFieldDialog({
  sectionId,
  groupId,
  definitions,
  onDone,
  onCancel,
}: {
  sectionId: NerisSectionId | string;
  groupId: string;
  definitions: CustomFieldDefinition[];
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <AddCustomFieldDialog
      module="neris"
      sectionId={sectionId}
      groupId={groupId}
      definitions={definitions}
      allowLink={false}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
