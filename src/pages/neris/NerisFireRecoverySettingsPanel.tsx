import { useEffect, useState } from "react";
import {
  getFireRecoverySettings,
  patchFireRecoverySettings,
  type FireRecoverySettingsApi,
} from "../../api/fireRecovery";

/** Same Fire Recovery username, password and department name as Setup/Configuration. */
export function NerisFireRecoverySettingsPanel() {
  const [departmentName, setDepartmentName] = useState("");
  const [apiUsername, setApiUsername] = useState("");
  const [apiPasswordInput, setApiPasswordInput] = useState("");
  const [passwordIsSet, setPasswordIsSet] = useState(false);
  const [serverMode, setServerMode] = useState<FireRecoverySettingsApi["mode"] | "">("");
  const [serverDepartmentId, setServerDepartmentId] = useState("");
  const [serverBanner, setServerBanner] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const apply = (d: FireRecoverySettingsApi) => {
    setDepartmentName(d.departmentName);
    setApiUsername(d.apiUsername ?? "");
    setPasswordIsSet(d.passwordIsSet);
    setServerMode(d.mode);
    setServerDepartmentId(d.departmentId ?? "");
    setServerBanner(d.banner ?? "");
  };

  useEffect(() => {
    let cancelled = false;
    void getFireRecoverySettings()
      .then((d) => {
        if (!cancelled) apply(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = () => {
    setSaving(true);
    setMessage("");
    setError("");
    const payload: {
      fireRecoveryDepartmentName: string;
      fireRecoveryApiUsername: string;
      fireRecoveryApiPassword?: string;
    } = {
      fireRecoveryDepartmentName: departmentName.trim(),
      fireRecoveryApiUsername: apiUsername.trim(),
    };
    if (apiPasswordInput.trim()) payload.fireRecoveryApiPassword = apiPasswordInput.trim();
    patchFireRecoverySettings(payload)
      .then((d) => {
        apply(d);
        setApiPasswordInput("");
        setMessage("Fire Recovery settings saved.");
      })
      .catch((e: Error) => setError(e?.message ?? "Could not save Fire Recovery settings."))
      .finally(() => setSaving(false));
  };

  const handleClearPassword = () => {
    setSaving(true);
    setMessage("");
    setError("");
    patchFireRecoverySettings({ fireRecoveryApiPassword: "" })
      .then((d) => {
        apply(d);
        setApiPasswordInput("");
        setMessage("Saved Fire Recovery API password removed.");
      })
      .catch((e: Error) => setError(e?.message ?? "Could not clear password."))
      .finally(() => setSaving(false));
  };

  return (
    <div className="ems-settings-panel ems-settings-form">
      <div className="ems-settings-form">
        {serverBanner ? (
          <p className="field-hint" id="neris-settings-fire-recovery-banner">
            <strong>{serverBanner}</strong>
            {serverDepartmentId
              ? ` Department ID that will be sent: ${serverDepartmentId}.`
              : serverMode === "live"
                ? " No department ID will be sent. Live mode needs this department's NERIS Entity ID, and FD12345678 is refused."
                : ""}
          </p>
        ) : null}
        <p className="field-hint">
          Username and password here are required for Fire Recovery API calls. Same settings as Setup/Configuration
          &gt; Fire Recovery.
        </p>
        <label htmlFor="neris-settings-fr-username">
          Username
          <input
            id="neris-settings-fr-username"
            type="text"
            autoComplete="off"
            value={apiUsername}
            onChange={(event) => setApiUsername(event.target.value)}
          />
        </label>
        <label htmlFor="neris-settings-fr-password">
          Password
          <input
            id="neris-settings-fr-password"
            type="password"
            autoComplete="new-password"
            placeholder={passwordIsSet ? "Leave blank to keep saved password" : "Password"}
            value={apiPasswordInput}
            onChange={(event) => setApiPasswordInput(event.target.value)}
          />
        </label>
        {passwordIsSet ? <p className="field-hint">A password is saved for this tenant.</p> : null}
        <label htmlFor="neris-settings-fr-dept-name">
          Department name
          <input
            id="neris-settings-fr-dept-name"
            type="text"
            placeholder="e.g. Crescent-Iroquois Fire Protection District"
            value={departmentName}
            onChange={(event) => setDepartmentName(event.target.value)}
          />
        </label>
        {message ? <p className="save-message">{message}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}
        <button type="button" className="primary-button compact-button" disabled={saving} onClick={handleSave}>
          {saving ? "Saving…" : "Save Fire Recovery"}
        </button>
        {passwordIsSet ? (
          <button
            type="button"
            className="secondary-button compact-button"
            disabled={saving}
            onClick={handleClearPassword}
          >
            Remove saved password
          </button>
        ) : null}
      </div>
    </div>
  );
}
