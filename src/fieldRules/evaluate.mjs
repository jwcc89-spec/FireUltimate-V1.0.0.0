/**
 * Shared field-rule checker for ePCR and NERIS (Shared foundations 7.1).
 * Pure functions only: no React, no fetch, no database.
 *
 * Rule: when every condition matches (each condition is field + any of values),
 * then require, hide, show, require procedures, and/or require medications.
 * Hide wins over require, as today's Edit Fields lists do.
 */

const RULE_ID = /^[A-Za-z0-9_.:-]{1,80}$/;
const FIELD_ID = /^[a-zA-Z0-9_.-]{1,80}$/;

const asList = (value) => (Array.isArray(value) ? value : []);

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function uniqueStrings(raw, maxItems, maxLen, pattern) {
  const out = [];
  const seen = new Set();
  for (const entry of asList(raw).slice(0, maxItems * 2)) {
    const value = text(entry, maxLen);
    if (!value || (pattern && !pattern.test(value)) || seen.has(value)) continue;
    seen.add(value);
    out.push(value);
    if (out.length >= maxItems) break;
  }
  return out;
}

/** True when this one condition matches the current answers. */
export function conditionMet(condition, valueOf, normalize = (value) => value) {
  if (!condition || typeof condition !== "object") return false;
  const field = text(condition.field, 80);
  const anyOf = uniqueStrings(condition.anyOf, 80, 160);
  if (!field || anyOf.length === 0) return false;
  const current = asList(valueOf(field))
    .map((entry) => normalize(String(entry ?? "").trim()))
    .filter(Boolean);
  if (current.length === 0) return false;
  const wanted = new Set(anyOf.map((entry) => normalize(entry)).filter(Boolean));
  return current.some((entry) => wanted.has(entry));
}

/** Empty `when` means the rule always applies (used for old always-required / always-hidden lists). */
export function ruleFires(rule, valueOf, normalize) {
  if (!rule || rule.enabled === false) return false;
  const when = asList(rule.when);
  if (when.length === 0) return true;
  return when.every((condition) => conditionMet(condition, valueOf, normalize));
}

/**
 * @param {unknown} rules
 * @param {(fieldId: string) => string[]} valueOf
 * @param {(value: string) => string} [normalize]
 */
export function evaluateFieldRules(rules, valueOf, normalize) {
  const require = new Set();
  const hide = new Set();
  const show = new Set();
  const requireProcedures = [];
  const requireMedications = [];
  const seenProc = new Set();
  const seenMed = new Set();
  for (const rule of asList(rules)) {
    if (!ruleFires(rule, valueOf, normalize)) continue;
    const then = rule.then && typeof rule.then === "object" ? rule.then : {};
    for (const id of uniqueStrings(then.require, 200, 80, FIELD_ID)) require.add(id);
    for (const id of uniqueStrings(then.hide, 200, 80, FIELD_ID)) hide.add(id);
    for (const id of uniqueStrings(then.show, 200, 80, FIELD_ID)) show.add(id);
    for (const label of uniqueStrings(then.requireProcedures, 50, 200)) {
      const key = label.toLowerCase();
      if (seenProc.has(key)) continue;
      seenProc.add(key);
      requireProcedures.push(label);
    }
    for (const label of uniqueStrings(then.requireMedications, 50, 200)) {
      const key = label.toLowerCase();
      if (seenMed.has(key)) continue;
      seenMed.add(key);
      requireMedications.push(label);
    }
  }
  // Show wins over hide for that field; hide wins over require.
  for (const id of show) hide.delete(id);
  for (const id of hide) require.delete(id);
  return { require, hide, show, requireProcedures, requireMedications };
}

export function cleanFieldRules(raw) {
  const rules = [];
  const ids = new Set();
  for (const entry of asList(raw).slice(0, 200)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    let id = text(entry.id, 80);
    if (!RULE_ID.test(id) || ids.has(id)) id = `rule-${rules.length + 1}-${Date.now().toString(36)}`;
    ids.add(id);
    const name = text(entry.name, 120) || id;
    const when = [];
    for (const condition of asList(entry.when).slice(0, 8)) {
      if (!condition || typeof condition !== "object") continue;
      const field = text(condition.field, 80);
      const anyOf = uniqueStrings(condition.anyOf, 80, 160);
      if (!field || !FIELD_ID.test(field) || anyOf.length === 0) continue;
      when.push({ field, anyOf });
    }
    const thenRaw = entry.then && typeof entry.then === "object" && !Array.isArray(entry.then) ? entry.then : {};
    const then = {
      require: uniqueStrings(thenRaw.require, 200, 80, FIELD_ID),
      hide: uniqueStrings(thenRaw.hide, 200, 80, FIELD_ID),
      show: uniqueStrings(thenRaw.show, 200, 80, FIELD_ID),
      requireProcedures: uniqueStrings(thenRaw.requireProcedures, 50, 200),
      requireMedications: uniqueStrings(thenRaw.requireMedications, 50, 200),
    };
    const hasThen =
      then.require.length + then.hide.length + then.show.length + then.requireProcedures.length + then.requireMedications.length > 0;
    if (!hasThen) continue;
    rules.push({ id, name, enabled: entry.enabled !== false, when, then });
  }
  return rules;
}

function alwaysRule(id, name, then) {
  return { id, name, enabled: true, when: [], then };
}

function whenRule(id, name, key, values, then) {
  return { id, name, enabled: true, when: [{ field: key, anyOf: values }], then };
}

/** Old ePCR lists, read as rules. Does not rewrite saved settings. */
export function emsRulesFromSettings(settings) {
  const source = settings && typeof settings === "object" ? settings : {};
  const rules = [...cleanFieldRules(source.fieldRules)];
  for (const id of uniqueStrings(source.requiredFields, 400, 80)) {
    rules.push(alwaysRule(`legacy-required-${id}`.slice(0, 80), id, { require: [id] }));
  }
  const requiredWhen = source.requiredWhen && typeof source.requiredWhen === "object" ? source.requiredWhen : {};
  for (const [id, rule] of Object.entries(requiredWhen).slice(0, 400)) {
    if (!FIELD_ID.test(id) || !rule || typeof rule !== "object") continue;
    const key = text(rule.key, 80);
    const values = uniqueStrings(rule.values, 80, 160);
    if (!key || values.length === 0) continue;
    rules.push(whenRule(`legacy-when-${id}`.slice(0, 80), id, key, values, { require: [id] }));
  }
  for (const id of uniqueStrings(source.hiddenFields, 400, 80)) {
    rules.push(alwaysRule(`legacy-hidden-${id}`.slice(0, 80), id, { hide: [id] }));
  }
  for (const workflow of asList(source.workflows).slice(0, 100)) {
    if (!workflow || typeof workflow !== "object" || !workflow.when) continue;
    const key = text(workflow.when.key, 80);
    const values = uniqueStrings(workflow.when.values, 50, 120);
    if (!key || values.length === 0) continue;
    rules.push(
      whenRule(text(workflow.id, 80) || `wf-${key}`, text(workflow.name, 120) || "Workflow", key, values, {
        require: uniqueStrings(workflow.fields, 200, 80),
        requireProcedures: uniqueStrings(workflow.procedures, 50, 200),
        requireMedications: uniqueStrings(workflow.medications, 50, 200),
      }),
    );
  }
  return rules;
}

/** Old NERIS lists, read as rules. Does not rewrite the saved layout. */
export function nerisRulesFromLayout(layout, setupRequiredIds = []) {
  const source = layout && typeof layout === "object" ? layout : {};
  const rules = [...cleanFieldRules(source.fieldRules)];
  for (const id of uniqueStrings([...(source.requiredFields ?? []), ...asList(setupRequiredIds)], 400, 80)) {
    rules.push(alwaysRule(`legacy-required-${id}`.slice(0, 80), id, { require: [id] }));
  }
  const requiredWhen = source.requiredWhen && typeof source.requiredWhen === "object" ? source.requiredWhen : {};
  for (const [id, rule] of Object.entries(requiredWhen).slice(0, 400)) {
    if (!FIELD_ID.test(id) || !rule || typeof rule !== "object") continue;
    const key = text(rule.key, 80);
    const values = uniqueStrings(rule.values, 80, 160);
    if (!key || values.length === 0) continue;
    rules.push(whenRule(`legacy-when-${id}`.slice(0, 80), id, key, values, { require: [id] }));
  }
  for (const id of uniqueStrings(source.hiddenFields, 400, 80)) {
    rules.push(alwaysRule(`legacy-hidden-${id}`.slice(0, 80), id, { hide: [id] }));
  }
  for (const workflow of asList(source.workflows).slice(0, 80)) {
    if (!workflow || typeof workflow !== "object" || !workflow.when) continue;
    const key = text(workflow.when.key, 80);
    const values = uniqueStrings(workflow.when.values, 80, 160);
    if (!key || values.length === 0) continue;
    rules.push(
      whenRule(text(workflow.id, 80) || `wf-${key}`, text(workflow.name, 120) || "Workflow", key, values, {
        require: uniqueStrings(workflow.fields, 200, 80),
      }),
    );
  }
  return rules;
}

export function emsValueOf(payload) {
  const source = payload && typeof payload === "object" ? payload : {};
  return (key) => {
    const value = source[key];
    if (Array.isArray(value)) return value.map((entry) => String(entry)).filter(Boolean);
    const textValue = value == null ? "" : String(value).trim();
    return textValue ? [textValue] : [];
  };
}

function chartedNames(payload, groupKey, nameKey) {
  const rows = Array.isArray(payload?.[groupKey]) ? payload[groupKey] : [];
  return new Set(
    rows
      .filter((row) => row && typeof row === "object")
      .map((row) => String(row[nameKey] ?? "").trim().toLowerCase())
      .filter(Boolean),
  );
}

function isEmptyAnswer(payload, key) {
  const value = payload?.[key];
  if (Array.isArray(value)) return value.length === 0 || value.every((entry) => String(entry ?? "").trim() === "");
  return value == null || String(value).trim() === "";
}

/**
 * Department-rule misses for ePCR Lock. Illinois / NEMSIS checks stay separate.
 * Hidden fields are not required (hide wins).
 */
export function emsDepartmentLockMissing(payload, settings) {
  const rules = emsRulesFromSettings(settings);
  const result = evaluateFieldRules(rules, emsValueOf(payload));
  const missing = [];
  for (const key of result.require) {
    if (isEmptyAnswer(payload, key)) missing.push({ kind: "field", key, label: key });
  }
  const procedures = chartedNames(payload, "eProcedures.ProcedureGroup", "custom.procedureName");
  const medications = chartedNames(payload, "eMedications.MedicationGroup", "custom.medicationName");
  for (const label of result.requireProcedures) {
    if (!procedures.has(label.trim().toLowerCase())) missing.push({ kind: "procedure", key: label, label });
  }
  for (const label of result.requireMedications) {
    if (!medications.has(label.trim().toLowerCase())) missing.push({ kind: "medication", key: label, label });
  }
  return missing;
}
