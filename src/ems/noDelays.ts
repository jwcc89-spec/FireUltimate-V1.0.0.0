import type { EmsPayload } from "../api/ems";
import { NEMSIS_ELEMENTS } from "./nemsisElements.generated";

/** Dispatch, Response, Scene, Transport and Turn-Around delays (each a repeating code list with a None/No Delay code). */
export const DELAY_KEYS: readonly string[] = ["eResponse.08", "eResponse.09", "eResponse.10", "eResponse.11", "eResponse.12"];

const NO_DELAY_LABEL = "None/No Delay";

export function noDelayCode(key: string): string {
  return NEMSIS_ELEMENTS[key]?.options?.find((option) => option.label === NO_DELAY_LABEL)?.value ?? "";
}

function codes(payload: EmsPayload, key: string): string[] {
  const value = payload[key];
  if (Array.isArray(value)) return value.filter((entry) => typeof entry === "string");
  return typeof value === "string" && value ? [value] : [];
}

function isOnlyNoDelay(payload: EmsPayload, key: string): boolean {
  const list = codes(payload, key);
  return list.length === 1 && list[0] === noDelayCode(key);
}

/** On when every given delay field holds only None/No Delay. A real delay in any of them turns it off. */
export function noDelaysChecked(payload: EmsPayload, keys: readonly string[]): boolean {
  return keys.length > 0 && keys.every((key) => isOnlyNoDelay(payload, key));
}

/**
 * Changes for the "No delays" box. `keys` are the delay fields that show and apply on this chart, so a hidden or
 * Not Applicable field (Transport Delays when the unit did not transport) is never touched. Unchecking clears only
 * fields that still hold just None/No Delay.
 */
export function noDelaysChanges(payload: EmsPayload, keys: readonly string[], checked: boolean): EmsPayload {
  const changes: EmsPayload = {};
  for (const key of keys) {
    const code = noDelayCode(key);
    if (!code) continue;
    if (checked) {
      if (!isOnlyNoDelay(payload, key)) changes[key] = [code];
    } else if (isOnlyNoDelay(payload, key)) {
      changes[key] = [];
    }
  }
  return changes;
}
