/**
 * NERIS Edit Fields layout (hide / require / required-when).
 * Stored per tenant in DepartmentDetails.payloadJson.nerisFieldLayout — no new schema.
 */

import { currentNerisValue } from "../nerisMetadata";

export interface NerisRequiredWhen {
  key: string;
  values: string[];
}

export interface NerisWorkflow {
  id: string;
  name: string;
  when: NerisRequiredWhen;
  fields: string[];
}

export interface NerisFieldLayout {
  hiddenFields: string[];
  requiredFields: string[];
  requiredWhen: Record<string, NerisRequiredWhen>;
  workflows: NerisWorkflow[];
  relaxedRequiredFields: string[];
  fieldButtons: Record<string, { mode: "dropdown" | "buttons"; codes: string[] }>;
  fieldRules: import("../fieldRules/evaluate.mjs").FieldRule[];
}

const fetchOptions: RequestInit = { credentials: "include" };

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...fetchOptions,
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  const json = (await res.json()) as { ok?: boolean; data?: T; message?: string };
  if (!res.ok) {
    throw new Error(json?.message ?? `HTTP ${res.status}`);
  }
  return json.data as T;
}

export function emptyNerisFieldLayout(): NerisFieldLayout {
  return { hiddenFields: [], requiredFields: [], requiredWhen: {}, workflows: [], relaxedRequiredFields: [], fieldButtons: {}, fieldRules: [] };
}

export async function getNerisFieldLayout(): Promise<NerisFieldLayout> {
  return apiJson<NerisFieldLayout>("/api/neris/field-layout");
}

export async function saveNerisFieldLayout(layout: NerisFieldLayout): Promise<NerisFieldLayout> {
  return apiJson<NerisFieldLayout>("/api/neris/field-layout", {
    method: "PUT",
    body: JSON.stringify(layout),
  });
}

/** True when a required-when rule matches the current form values (comma-separated multi values allowed). */
export function nerisRequiredWhenMet(
  rule: NerisRequiredWhen | undefined,
  valueOf: (fieldId: string) => string[],
): boolean {
  if (!rule?.key || !Array.isArray(rule.values) || rule.values.length === 0) return false;
  const current = valueOf(rule.key).map((entry) => currentNerisValue(entry.trim())).filter(Boolean);
  if (current.length === 0) return false;
  const wanted = new Set(rule.values.map((entry) => currentNerisValue(entry.trim())).filter(Boolean));
  return current.some((entry) => wanted.has(entry));
}

/** Field ids made required by workflows whose condition matches this report. */
export function nerisWorkflowRequiredFieldIds(
  workflows: NerisWorkflow[] | undefined,
  valueOf: (fieldId: string) => string[],
  hiddenFieldIds: Set<string> = new Set(),
): string[] {
  const ids: string[] = [];
  for (const workflow of workflows ?? []) {
    if (!nerisRequiredWhenMet(workflow.when, valueOf)) continue;
    for (const fieldId of workflow.fields) {
      if (!hiddenFieldIds.has(fieldId)) ids.push(fieldId);
    }
  }
  return ids;
}
