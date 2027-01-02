import { useEffect, useState } from "react";
import { getNerisSettings, patchNerisSettings, type NerisSettingsPayload } from "../../api/nerisSettings";

const NERIS_EXPORT_SETTINGS_STORAGE_KEY = "fire-ultimate-neris-export-settings";
const DEPARTMENT_DETAILS_STORAGE_KEY = "fire-ultimate-department-details";

const DEFAULTS: NerisSettingsPayload = {
  exportUrl: "/api/neris/export",
  vendorCode: "",
  vendorHeaderName: "X-NERIS-Entity-ID",
  secretKey: "",
  authHeaderName: "Authorization",
  authScheme: "Bearer",
  contentType: "application/json",
  apiVersionHeaderName: "",
  apiVersionHeaderValue: "",
};

function normalize(settings: Partial<NerisSettingsPayload> | null | undefined): NerisSettingsPayload {
  return {
    exportUrl: typeof settings?.exportUrl === "string" ? settings.exportUrl : DEFAULTS.exportUrl,
    vendorCode: typeof settings?.vendorCode === "string" ? settings.vendorCode : DEFAULTS.vendorCode,
    vendorHeaderName:
      typeof settings?.vendorHeaderName === "string" ? settings.vendorHeaderName : DEFAULTS.vendorHeaderName,
    secretKey: typeof settings?.secretKey === "string" ? settings.secretKey : DEFAULTS.secretKey,
    authHeaderName: typeof settings?.authHeaderName === "string" ? settings.authHeaderName : DEFAULTS.authHeaderName,
    authScheme: typeof settings?.authScheme === "string" ? settings.authScheme : DEFAULTS.authScheme,
    contentType: typeof settings?.contentType === "string" ? settings.contentType : DEFAULTS.contentType,
    apiVersionHeaderName:
      typeof settings?.apiVersionHeaderName === "string"
        ? settings.apiVersionHeaderName
        : DEFAULTS.apiVersionHeaderName,
    apiVersionHeaderValue:
      typeof settings?.apiVersionHeaderValue === "string"
        ? settings.apiVersionHeaderValue
        : DEFAULTS.apiVersionHeaderValue,
  };
}

function affiliationLines(raw: unknown): string {
  if (!Array.isArray(raw)) return "driver\npassenger";
  return raw.map((entry) => String(entry ?? "").trim()).filter(Boolean).join("\n");
}

/** Entity ID, export settings, and person affiliation — same values as Setup/Configuration > NERIS configuration. */
export function NerisConfigurationPanel() {
  const [draft, setDraft] = useState<NerisSettingsPayload>(DEFAULTS);
  const [affiliation, setAffiliation] = useState("driver\npassenger");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getNerisSettings()
      .then((data) => {
        if (!cancelled) setDraft(normalize(data));
      })
      .catch(() => {
        if (!cancelled) setError("Could not load NERIS configuration.");
      });
    void fetch("/api/department-details")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: Record<string, unknown> } | null) => {
        if (!cancelled) setAffiliation(affiliationLines(json?.data?.personAffiliationOptions));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const update = (field: keyof NerisSettingsPayload, value: string) => {
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const save = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const saved = normalize(await patchNerisSettings(normalize(draft)));
      setDraft(saved);
      window.localStorage.setItem(NERIS_EXPORT_SETTINGS_STORAGE_KEY, JSON.stringify(saved));
      const detailsRes = await fetch("/api/department-details");
      const detailsJson = detailsRes.ok ? await detailsRes.json() : null;
      const data = (detailsJson?.data && typeof detailsJson.data === "object" ? detailsJson.data : {}) as Record<
        string,
        unknown
      >;
      const nextAffiliation = affiliation
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const payload = { ...data, personAffiliationOptions: nextAffiliation };
      const saveRes = await fetch("/api/department-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!saveRes.ok) throw new Error("Could not save person affiliation.");
      const savedDetails = await saveRes.json();
      if (savedDetails?.data) {
        window.localStorage.setItem(DEPARTMENT_DETAILS_STORAGE_KEY, JSON.stringify(savedDetails.data));
      }
      setMessage("NERIS configuration saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save NERIS configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ems-settings-panel ems-settings-form">
      <p className="field-hint">
        Entity ID and export settings used by NERIS reports. Same values as Setup/Configuration &gt; NERIS configuration.
      </p>
      <div className="ems-settings-form">
        <label htmlFor="neris-settings-export-url">
          Export URL (endpoint)
          <input
            id="neris-settings-export-url"
            type="text"
            placeholder="https://..."
            value={draft.exportUrl}
            onChange={(event) => update("exportUrl", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-vendor-code">
          NERIS Entity ID
          <input
            id="neris-settings-vendor-code"
            type="text"
            placeholder="ex: FD24160543"
            value={draft.vendorCode}
            onChange={(event) => update("vendorCode", event.target.value)}
          />
        </label>
        <small className="field-hint">
          OpenAPI format is usually <code>FD########</code> or <code>VN########</code> (for example: FD24160543).
        </small>
        <label htmlFor="neris-settings-vendor-header">
          Entity ID header name
          <input
            id="neris-settings-vendor-header"
            type="text"
            value={draft.vendorHeaderName}
            onChange={(event) => update("vendorHeaderName", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-secret-key">
          Secret key / API token (direct mode only)
          <input
            id="neris-settings-secret-key"
            type="password"
            value={draft.secretKey}
            onChange={(event) => update("secretKey", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-auth-header">
          Auth header name (default from OpenAPI)
          <input
            id="neris-settings-auth-header"
            type="text"
            value={draft.authHeaderName}
            onChange={(event) => update("authHeaderName", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-auth-scheme">
          Auth scheme prefix (default from OpenAPI)
          <input
            id="neris-settings-auth-scheme"
            type="text"
            placeholder="Bearer"
            value={draft.authScheme}
            onChange={(event) => update("authScheme", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-content-type">
          Content-Type (default from OpenAPI)
          <input
            id="neris-settings-content-type"
            type="text"
            value={draft.contentType}
            onChange={(event) => update("contentType", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-version-header">
          API version header name (optional)
          <input
            id="neris-settings-version-header"
            type="text"
            value={draft.apiVersionHeaderName}
            onChange={(event) => update("apiVersionHeaderName", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-version-value">
          API version header value (optional)
          <input
            id="neris-settings-version-value"
            type="text"
            value={draft.apiVersionHeaderValue}
            onChange={(event) => update("apiVersionHeaderValue", event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-affiliation">
          Person affiliation (one choice per line)
          <textarea
            id="neris-settings-affiliation"
            rows={6}
            value={affiliation}
            onChange={(event) => setAffiliation(event.target.value)}
          />
        </label>
        {message ? <p className="save-message">{message}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}
        <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void save()}>
          {saving ? "Saving…" : "Save NERIS configuration"}
        </button>
      </div>
    </div>
  );
}
