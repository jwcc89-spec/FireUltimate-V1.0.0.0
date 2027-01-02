import { useCallback, useEffect, useState } from "react";
import {
  FIRE_RECOVERY_REQUIREMENT_ROWS,
  parseRequirementSettings,
  type FireRecoveryRequirementKey,
  type RequirementLevel,
} from "../../fireRecovery/billingRequirements";
import {
  NERIS_FORM_SECTIONS,
  type NerisSectionId,
  getNerisFieldsForSection,
  isFieldConditionallyRequiredByNeris,
  isFieldConditionallyRequiredByNerisApi,
  isFieldRecommendedByNeris,
  isFieldRequiredByNeris,
} from "../../nerisMetadata";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";

const DEPARTMENT_DETAILS_STORAGE_KEY = "fire-ultimate-department-details";

/** Admin Functions / NERIS Settings: which NERIS fields the department treats as required. */
export function NerisRequiredFieldsAdminPage() {
  const [overrideIds, setOverrideIds] = useState<Set<string>>(new Set());
  const [billingLevels, setBillingLevels] = useState<Partial<Record<FireRecoveryRequirementKey, RequirementLevel>>>({});
  const [loadStatus, setLoadStatus] = useState<"idle" | "loading" | "done" | "error">("loading");
  const [saveStatus, setSaveStatus] = useState<string>("");
  const [sectionId, setSectionId] = useState<NerisSectionId | "billing">("core");

  useEffect(() => {
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        const data = json?.data ?? {};
        const raw = data.nerisRequiredFieldOverrides;
        const list = Array.isArray(raw)
          ? (raw as string[]).map((id) => String(id ?? "").trim()).filter(Boolean)
          : [];
        setOverrideIds(new Set(list));
        setBillingLevels(parseRequirementSettings(data.fireRecoveryFieldRequirements));
        setLoadStatus("done");
      })
      .catch(() => setLoadStatus("error"));
  }, []);

  const toggleOverride = useCallback((fieldId: string) => {
    setOverrideIds((prev) => {
      const next = new Set(prev);
      if (next.has(fieldId)) next.delete(fieldId);
      else next.add(fieldId);
      return next;
    });
  }, []);

  const save = useCallback(() => {
    setSaveStatus("Saving…");
    fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        const data = json?.data ?? {};
        const payload = {
          ...data,
          nerisRequiredFieldOverrides: Array.from(overrideIds),
          fireRecoveryFieldRequirements: billingLevels,
        };
        return fetch("/api/department-details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      })
      .then((res) => {
        if (res.ok) {
          setSaveStatus("Saved.");
          return fetch("/api/department-details").then((r) => (r.ok ? r.json() : null));
        }
        setSaveStatus("Save failed.");
        return null;
      })
      .then((json: { ok?: boolean; data?: Record<string, unknown> } | null) => {
        if (json?.data) {
          window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(json.data));
        }
      })
      .catch(() => setSaveStatus("Save failed."));
  }, [overrideIds, billingLevels]);

  return (
    <div className="ems-settings-panel">
      <div className="neris-settings-toolbar">
        <p className="field-hint">
          Choose which NERIS report fields to treat as required. Fields required by NERIS stay fixed.
        </p>
        <div className="header-actions">
          {loadStatus === "loading" ? <span className="field-hint">Loading…</span> : null}
          {saveStatus ? <span className="field-hint">{saveStatus}</span> : null}
          {loadStatus === "done" ? (
            <button type="button" className="primary-button compact-button" onClick={save}>
              Save
            </button>
          ) : null}
        </div>
      </div>
      {loadStatus === "error" && <p className="field-error">Could not load department details.</p>}
      {loadStatus === "done" && (
        <>
          <nav className="neris-settings-section-tabs" aria-label="Required field sections">
            {NERIS_FORM_SECTIONS.filter((section) =>
              getNerisFieldsForSection(section.id).some(
                (field) =>
                  field.id !== "fire_recovery_billing_json" &&
                  field.id !== "location_state" &&
                  field.id !== "location_postal_code",
              ),
            ).map((section) => (
              <button
                key={section.id}
                type="button"
                className={sectionId === section.id ? "active" : ""}
                onClick={() => setSectionId(section.id)}
              >
                {section.label}
              </button>
            ))}
            <button
              type="button"
              className={sectionId === "billing" ? "active" : ""}
              onClick={() => setSectionId("billing")}
            >
              Fire Recovery Billing
            </button>
          </nav>
          {sectionId === "billing" ? (
            <section className="neris-settings-section">
              <h2>Fire Recovery Billing</h2>
              <p className="field-hint">
                These choices apply to every party. Is Resident stays Recommended until a department sets it to Required.
              </p>
              {FIRE_RECOVERY_REQUIREMENT_ROWS.map((row) => {
                const selected = billingLevels[row.key] ?? row.defaultLevel;
                return (
                  <div key={row.key} className="neris-settings-billing-row">
                    <span>{row.label}</span>
                    <NerisFlatSingleOptionSelect
                      inputId={`fr-level-${row.key}`}
                      value={selected}
                      options={[
                        { value: "required", label: "Required" },
                        { value: "recommended", label: "Recommended" },
                        { value: "optional", label: "Optional" },
                      ]}
                      usePortal
                      onChange={(nextValue) => {
                        const level: RequirementLevel =
                          nextValue === "required" || nextValue === "recommended" || nextValue === "optional"
                            ? nextValue
                            : row.defaultLevel;
                        setBillingLevels((previous) => ({ ...previous, [row.key]: level }));
                      }}
                    />
                  </div>
                );
              })}
            </section>
          ) : (
            <section className="neris-settings-section">
              <h2>{NERIS_FORM_SECTIONS.find((section) => section.id === sectionId)?.label ?? "Fields"}</h2>
              <ul className="neris-settings-field-list">
                {getNerisFieldsForSection(sectionId)
                  .filter(
                    (field) =>
                      field.id !== "fire_recovery_billing_json" &&
                      field.id !== "location_state" &&
                      field.id !== "location_postal_code",
                  )
                  .map((field) => {
                    const requiredByNeris = isFieldRequiredByNeris(field);
                    const conditionallyRequiredByNeris = isFieldConditionallyRequiredByNerisApi(field);
                    const recommendedByNeris = isFieldRecommendedByNeris(field);
                    const conditionallyRequired = isFieldConditionallyRequiredByNeris(field);
                    const checked = overrideIds.has(field.id);
                    const locked = requiredByNeris || conditionallyRequiredByNeris || recommendedByNeris;
                    const tag = requiredByNeris
                      ? "Required by NERIS"
                      : conditionallyRequiredByNeris
                        ? "Required when the incident type applies"
                        : recommendedByNeris
                          ? "Recommended by NERIS"
                          : conditionallyRequired
                            ? "Also require always"
                            : "";
                    return (
                      <li key={field.id} className={`neris-settings-field-row${locked ? " is-locked" : ""}`}>
                        <input
                          id={`neris-required-${field.id}`}
                          type="checkbox"
                          checked={locked ? true : checked}
                          disabled={locked}
                          onChange={() => toggleOverride(field.id)}
                          aria-label={
                            conditionallyRequired ? `Also require always: ${field.label}` : field.label
                          }
                        />
                        <label htmlFor={`neris-required-${field.id}`}>{field.label}</label>
                        {tag ? <span className="ems-edit-tag">{tag}</span> : <span />}
                      </li>
                    );
                  })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
