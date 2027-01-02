/** Cleans the saved NERIS Edit Fields layout (DepartmentDetails.payloadJson.nerisFieldLayout). No secrets, no database. */
const NERIS_FIELD_ID_PATTERN = /^[a-zA-Z0-9_.-]{1,80}$/;

/** NERIS always needs these: never hidden, never optional. */
const ALWAYS_REQUIRED = new Set([
  "incident_internal_id",
  "fd_neris_id",
  "primary_incident_type",
  "dispatch_internal_id",
  "incident_location_address",
  "dispatch_location_address",
  "incident_time_call_create",
  "incident_time_call_answered",
  "incident_time_call_arrival",
  "resource_primary_unit_id",
  "resource_unit.unitId",
]);
/** NERIS needs these for some incident types: an admin may hide them for the others, never relax them. */
const CONDITIONALLY_REQUIRED = new Set([
  "risk_reduction_smoke_alarm_present",
  "risk_reduction_fire_alarm_present",
  "risk_reduction_other_alarm_present",
  "risk_reduction_fire_suppression_present",
  "risk_reduction_cooking_suppression_present",
]);
const MAX_BUTTONS = 4;

function getDefaultNerisFieldLayout() {
  return { hiddenFields: [], requiredFields: [], requiredWhen: {}, workflows: [], relaxedRequiredFields: [], fieldButtons: {}, fieldRules: [] };
}

const RULE_ID = /^[A-Za-z0-9_.:-]{1,80}$/;

function cleanFieldRules(raw) {
  const rules = [];
  const ids = new Set();
  if (!Array.isArray(raw)) return rules;
  for (const entry of raw.slice(0, 200)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    let id = typeof entry.id === "string" ? entry.id.trim().slice(0, 80) : "";
    if (!RULE_ID.test(id) || ids.has(id)) id = `rule-${rules.length + 1}-${Date.now().toString(36)}`;
    ids.add(id);
    const name = typeof entry.name === "string" ? entry.name.trim().slice(0, 120) : id;
    const when = [];
    if (Array.isArray(entry.when)) {
      for (const condition of entry.when.slice(0, 8)) {
        if (!condition || typeof condition !== "object" || Array.isArray(condition)) continue;
        const field = typeof condition.field === "string" ? condition.field.trim() : "";
        const anyOf = Array.isArray(condition.anyOf)
          ? [...new Set(condition.anyOf.slice(0, 80).filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))]
          : [];
        if (!NERIS_FIELD_ID_PATTERN.test(field) || anyOf.length === 0) continue;
        when.push({ field, anyOf });
      }
    }
    const thenRaw = entry.then && typeof entry.then === "object" && !Array.isArray(entry.then) ? entry.then : {};
    const idsOf = (list) =>
      Array.isArray(list)
        ? [...new Set(list.slice(0, 200).filter((key) => typeof key === "string" && NERIS_FIELD_ID_PATTERN.test(key)))]
        : [];
    const then = { require: idsOf(thenRaw.require), hide: idsOf(thenRaw.hide), show: idsOf(thenRaw.show), requireProcedures: [], requireMedications: [] };
    if (then.require.length + then.hide.length + then.show.length === 0) continue;
    rules.push({ id, name: name || id, enabled: entry.enabled !== false, when, then });
  }
  return rules;
}

export function normalizeNerisFieldLayout(raw) {
  const defaults = getDefaultNerisFieldLayout();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const hiddenFields = Array.isArray(raw.hiddenFields)
    ? [...new Set(raw.hiddenFields.slice(0, 400).filter((key) => typeof key === "string" && NERIS_FIELD_ID_PATTERN.test(key) && !ALWAYS_REQUIRED.has(key)))]
    : [];
  const hidden = new Set(hiddenFields);
  const requiredFields = Array.isArray(raw.requiredFields)
    ? [
        ...new Set(
          raw.requiredFields
            .slice(0, 400)
            .filter((key) => typeof key === "string" && NERIS_FIELD_ID_PATTERN.test(key) && !hidden.has(key)),
        ),
      ]
    : [];
  const requiredWhen = {};
  if (raw.requiredWhen && typeof raw.requiredWhen === "object" && !Array.isArray(raw.requiredWhen)) {
    for (const [fieldId, rule] of Object.entries(raw.requiredWhen).slice(0, 400)) {
      if (!NERIS_FIELD_ID_PATTERN.test(fieldId) || hidden.has(fieldId)) continue;
      if (!rule || typeof rule !== "object" || Array.isArray(rule)) continue;
      const key = typeof rule.key === "string" ? rule.key.trim() : "";
      const values = Array.isArray(rule.values)
        ? [...new Set(rule.values.slice(0, 80).filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))]
        : [];
      if (!key || !NERIS_FIELD_ID_PATTERN.test(key) || values.length === 0) continue;
      requiredWhen[fieldId] = { key, values };
    }
  }
  const workflows = [];
  if (Array.isArray(raw.workflows)) {
    for (const entry of raw.workflows.slice(0, 80)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const id = typeof entry.id === "string" ? entry.id.trim().slice(0, 80) : "";
      const name = typeof entry.name === "string" ? entry.name.trim().slice(0, 120) : "";
      const when = entry.when && typeof entry.when === "object" && !Array.isArray(entry.when) ? entry.when : {};
      const key = typeof when.key === "string" ? when.key.trim() : "";
      const values = Array.isArray(when.values)
        ? [...new Set(when.values.slice(0, 80).filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))]
        : [];
      const fields = Array.isArray(entry.fields)
        ? [...new Set(entry.fields.slice(0, 200).filter((fieldId) => typeof fieldId === "string" && NERIS_FIELD_ID_PATTERN.test(fieldId)))]
        : [];
      if (!id || !name || !key || !NERIS_FIELD_ID_PATTERN.test(key) || values.length === 0 || fields.length === 0) continue;
      workflows.push({ id, name, when: { key, values }, fields });
    }
  }
  const relaxedRequiredFields = Array.isArray(raw.relaxedRequiredFields)
    ? [
        ...new Set(
          raw.relaxedRequiredFields
            .slice(0, 400)
            .filter(
              (key) =>
                typeof key === "string" &&
                NERIS_FIELD_ID_PATTERN.test(key) &&
                !ALWAYS_REQUIRED.has(key) &&
                !CONDITIONALLY_REQUIRED.has(key),
            ),
        ),
      ]
    : [];
  return { hiddenFields, requiredFields, requiredWhen, workflows, relaxedRequiredFields, fieldButtons: cleanFieldButtons(raw.fieldButtons), fieldRules: cleanFieldRules(raw.fieldRules) };
}

/** Same shape as the ePCR fieldButtons. NERIS codes are long (up to 73 characters today), so never cut one short. */
function cleanFieldButtons(raw) {
  const clean = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return clean;
  for (const [fieldId, entry] of Object.entries(raw).slice(0, 400)) {
    if (!NERIS_FIELD_ID_PATTERN.test(fieldId) || !entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    if (entry.mode === "dropdown") {
      clean[fieldId] = { mode: "dropdown", codes: [] };
      continue;
    }
    if (entry.mode !== "buttons" || !Array.isArray(entry.codes)) continue;
    const codes = [
      ...new Set(entry.codes.filter((code) => typeof code === "string").map((code) => code.trim()).filter((code) => code && code.length <= 160)),
    ].slice(0, MAX_BUTTONS);
    if (codes.length) clean[fieldId] = { mode: "buttons", codes };
  }
  return clean;
}
