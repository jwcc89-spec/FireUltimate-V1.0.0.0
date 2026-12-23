import type { EmsPayload } from "../api/ems";
import { hasValue } from "./emsClinical";
import { isStateRequired, type EmsFieldDef } from "./emsForm";

/** Required by Illinois/NEMSIS (unless the field's own rule says not here) or by the department's Edit Fields rules. */
export function isFieldRequired(
  field: EmsFieldDef,
  payload: EmsPayload,
  isAgencyRequired?: (key: string, payload: EmsPayload) => boolean,
): boolean {
  if (isAgencyRequired?.(field.key, payload)) return true;
  return isStateRequired(field.key) && !field.notRequiredWhen?.(payload);
}

/**
 * Fields left on screen by the Required Fields switch: required ones, plus any field that already has a value so
 * nothing the crew typed disappears. Not Applicable fields (`applies` false) are hidden until a choice makes them apply.
 * Required-when fields appear as soon as their condition is true.
 */
export function requiredOnlyFields(
  fields: EmsFieldDef[],
  payload: EmsPayload,
  isAgencyRequired?: (key: string, payload: EmsPayload) => boolean,
  applies: (field: EmsFieldDef) => boolean = () => true,
): EmsFieldDef[] {
  return fields.filter(
    (field) => applies(field) && (isFieldRequired(field, payload, isAgencyRequired) || hasValue(payload, field.key)),
  );
}
