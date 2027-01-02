import { type ReactNode } from "react";
import type { NerisFieldLayout } from "../../api/nerisFieldLayout";
import { currentNerisValue, type NerisValueOption } from "../../nerisMetadata";
import { nerisDropdownDisplayLabel } from "../../nerisGroupedOptionUtils";
import { nerisButtonLayout, type NerisEditField } from "../../nerisEditCatalog";
import {
  NerisFlatMultiOptionSelect as NerisFlatMultiOptionSelectBase,
  NerisFlatSingleOptionSelect as NerisFlatSingleOptionSelectBase,
} from "../../NerisFlatSelects";

function splitCodes(raw: string): string[] {
  return raw
    .split(",")
    .map((entry) => currentNerisValue(entry.trim()))
    .filter(Boolean);
}

export function NerisChoiceField({
  field,
  layout,
  value,
  options,
  disabled,
  inputId,
  onChange,
  standard,
  maxSelections,
}: {
  field: NerisEditField;
  layout: NerisFieldLayout | null;
  value: string;
  options: NerisValueOption[];
  disabled?: boolean;
  inputId: string;
  onChange: (next: string) => void;
  standard: ReactNode;
  maxSelections?: number;
}) {
  const choice = nerisButtonLayout(field, layout, options);
  if (!choice) return standard;
  const multi = field.inputKind === "multiselect";
  const selected = multi ? splitCodes(value) : [currentNerisValue(value.trim())].filter(Boolean);
  const dropdown = multi ? (
    <NerisFlatMultiOptionSelectBase
      inputId={inputId}
      value={selected.join(",")}
      options={options}
      onChange={onChange}
      disabled={disabled}
      usePortal
      maxSelections={maxSelections}
      placeholder={`Select ${field.label.toLowerCase()}`}
      searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
    />
  ) : (
    <NerisFlatSingleOptionSelectBase
      inputId={inputId}
      value={selected[0] ?? ""}
      options={options}
      onChange={onChange}
      disabled={disabled}
      usePortal
      allowClear
      placeholder={`Select ${field.label.toLowerCase()}`}
      searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
    />
  );
  if (choice.mode === "dropdown") return dropdown;

  const buttonCodes = new Set(choice.buttons.map((option) => option.value));
  const otherSelected = selected.filter((code) => !buttonCodes.has(code));
  const otherLabel =
    otherSelected.length === 0
      ? "Other"
      : otherSelected
          .map((code) => {
            const option = options.find((entry) => currentNerisValue(entry.value) === code);
            return nerisDropdownDisplayLabel(code, option?.label ?? code);
          })
          .join(", ");

  const toggle = (code: string) => {
    const normalized = currentNerisValue(code);
    if (multi) {
      const next = selected.includes(normalized)
        ? selected.filter((entry) => entry !== normalized)
        : [...selected, normalized];
      if (maxSelections && next.length > maxSelections) return;
      onChange(next.join(","));
      return;
    }
    onChange(selected[0] === normalized ? "" : code);
  };

  const pickOther = (next: string) => {
    if (!multi) {
      onChange(next);
      return;
    }
    const fromButtons = selected.filter((code) => buttonCodes.has(code));
    const fromOther = splitCodes(next).filter((code) => !buttonCodes.has(code));
    const merged = [...fromButtons, ...fromOther];
    if (maxSelections && merged.length > maxSelections) return;
    onChange(merged.join(","));
  };

  return (
    <div className="ems-quick-row">
      <div className="neris-single-choice-row" role="group" aria-label={field.label}>
        {choice.buttons.map((option) => {
          const isSelected = selected.includes(currentNerisValue(option.value));
          return (
            <button
              key={`${field.id}-${option.value}`}
              type="button"
              className={`neris-single-choice-button${isSelected ? " selected" : ""}`}
              aria-pressed={isSelected}
              disabled={disabled}
              onClick={() => toggle(option.value)}
            >
              {nerisDropdownDisplayLabel(option.value, option.label)}
            </button>
          );
        })}
      </div>
      {choice.rest.length > 0 ? (
        <div className={`ems-other-button${otherSelected.length ? " selected" : ""}`}>
          {multi ? (
            <NerisFlatMultiOptionSelectBase
              inputId={inputId}
              value={otherSelected.join(",")}
              options={choice.rest}
              onChange={pickOther}
              disabled={disabled}
              usePortal
              maxSelections={maxSelections}
              placeholder={otherLabel}
              searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
            />
          ) : (
            <NerisFlatSingleOptionSelectBase
              inputId={inputId}
              value={otherSelected[0] ?? ""}
              options={choice.rest}
              onChange={pickOther}
              disabled={disabled}
              usePortal
              allowClear
              placeholder={otherLabel}
              searchPlaceholder={`Search ${field.label.toLowerCase()}...`}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
