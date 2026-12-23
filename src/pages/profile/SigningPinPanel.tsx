import { useEffect, useState, type FormEvent } from "react";
import { getMyPinStatus, setMyPin, type PinStatus } from "../../api/pin";

function formatSetAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** My Profile: set or change the 4–6 digit PIN used to sign checklists and, later, controlled substances. */
export function SigningPinPanel() {
  const [status, setStatus] = useState<PinStatus | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    getMyPinStatus()
      .then(setStatus)
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load your PIN status."));
  }, []);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!/^\d{4,6}$/.test(pin)) {
      setError("Your PIN must be 4 to 6 digits.");
      return;
    }
    if (pin !== confirmPin) {
      setError("PIN and confirm PIN must match.");
      return;
    }
    if (!currentPassword) {
      setError("Enter your password to set a PIN.");
      return;
    }
    setSaving(true);
    try {
      const next = await setMyPin(currentPassword, pin);
      setStatus(next);
      setCurrentPassword("");
      setPin("");
      setConfirmPin("");
      setMessage("PIN saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your PIN.");
    } finally {
      setSaving(false);
    }
  };

  const pinInput = (id: string, label: string, value: string, onChange: (next: string) => void) => (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ""))}
      />
    </>
  );

  return (
    <article className="panel">
      <form className="settings-form" onSubmit={save}>
        <h2>Signing PIN</h2>
        <p className="field-hint">
          Used to sign checklists and, later, controlled substance counts. Only a scrambled copy is stored; an admin can
          reset it but never see it.
        </p>
        {status ? (
          <p className="field-hint">
            {status.isSet
              ? `PIN set${status.setAt ? ` ${formatSetAt(status.setAt)}` : ""}.`
              : "No PIN set yet. You need one before you can sign a checklist."}
            {status.lockedUntil ? " Locked after too many wrong tries; it unlocks on its own after 15 minutes." : ""}
          </p>
        ) : null}
        {pinInput("signing-pin", status?.isSet ? "New PIN (4 to 6 digits)" : "PIN (4 to 6 digits)", pin, setPin)}
        {pinInput("signing-pin-confirm", "Confirm PIN", confirmPin, setConfirmPin)}
        <label htmlFor="signing-pin-password">Your Password</label>
        <input
          id="signing-pin-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />
        <button type="submit" className="primary-button" disabled={saving}>
          {saving ? "Saving..." : status?.isSet ? "Change PIN" : "Set PIN"}
        </button>
        {error ? <p className="auth-error">{error}</p> : null}
        {message ? <p className="save-message">{message}</p> : null}
      </form>
    </article>
  );
}
