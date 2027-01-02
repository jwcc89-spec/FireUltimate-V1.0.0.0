import { useCallback, useEffect, useState } from "react";
import {
  FIRE_RECOVERY_REQUIREMENT_ROWS,
  parseRequirementSettings,
  type FireRecoveryRequirementKey,
  type RequirementLevel,
} from "../../fireRecovery/billingRequirements";
import {
  NERIS_FORM_SECTIONS,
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
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>NERIS required fields</h1>
          <p>Choose which NERIS report fields to treat as required (for &quot;Show Required Fields Only&quot; and validation). Fields required by NERIS are fixed.</p>
        </div>
        <div>
          {loadStatus === "loading" && <span>Loading…</span>}
          {loadStatus === "done" && (
            <button type="button" className="primary-button" onClick={save}>
              Save
            </button>
          )}
          {saveStatus && <span>{saveStatus}</span>}
        </div>
      </header>
      {loadStatus === "error" && <p className="error">Could not load department details.</p>}
      {loadStatus === "done" && (
        <div className="panel-grid">
          {NERIS_FORM_SECTIONS.map((section) => {
            const fields = getNerisFieldsForSection(section.id).filter(
              (field) =>
                field.id !== "fire_recovery_billing_json" &&
                field.id !== "location_state" &&
                field.id !== "location_postal_code",
            );
            if (fields.length === 0) return null;
            return (
              <details key={section.id} className="panel neris-required-section">
                <summary>
                  <h2>{section.label}</h2>
                </summary>
                <ul style={{ listStyle: "none", paddingLeft: 0 }}>
                  {fields.map((field) => {
                    const requiredByNeris = isFieldRequiredByNeris(field);
                    const conditionallyRequiredByNeris = isFieldConditionallyRequiredByNerisApi(field);
                    const recommendedByNeris = isFieldRecommendedByNeris(field);
                    const conditionallyRequired = isFieldConditionallyRequiredByNeris(field);
                    const checked = overrideIds.has(field.id);
                    if (requiredByNeris) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input type="checkbox" checked disabled aria-label={field.label} />
                          <label style={{ marginLeft: "0.5rem" }}>Required by NERIS — {field.label}</label>
                        </li>
                      );
                    }
                    if (conditionallyRequiredByNeris) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input type="checkbox" checked disabled aria-label={field.label} />
                          <label style={{ marginLeft: "0.5rem" }}>
                            Required by NERIS when the matching incident type applies — {field.label}
                          </label>
                        </li>
                      );
                    }
                    if (recommendedByNeris) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input type="checkbox" checked disabled aria-label={field.label} />
                          <label style={{ marginLeft: "0.5rem" }}>
                            Recommended by NERIS — {field.label}. Use Edit Fields on the NERIS report to make it optional.
                          </label>
                        </li>
                      );
                    }
                    if (conditionallyRequired) {
                      return (
                        <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOverride(field.id)}
                            aria-label={`Also require always: ${field.label}`}
                          />
                          <label style={{ marginLeft: "0.5rem" }}>
                            Conditionally required by NERIS — {field.label} — also require always
                          </label>
                        </li>
                      );
                    }
                    return (
                      <li key={field.id} style={{ marginBottom: "0.5rem" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOverride(field.id)}
                          aria-label={field.label}
                        />
                        <label style={{ marginLeft: "0.5rem" }}>{field.label}</label>
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
          <details className="panel neris-required-section">
            <summary>
              <h2>Fire Recovery Billing</h2>
            </summary>
            <p className="field-hint">
              These choices apply to every party. Is Resident stays Recommended until a department sets it to Required.
            </p>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              {FIRE_RECOVERY_REQUIREMENT_ROWS.map((row) => {
                const selected = billingLevels[row.key] ?? row.defaultLevel;
                return (
                  <li key={row.key} style={{ marginBottom: "0.75rem", maxWidth: "28rem" }}>
                    <label htmlFor={`fr-level-${row.key}`}>{row.label}</label>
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
                  </li>
                );
              })}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
