import { useState } from "react";
import { resetUserPin } from "../../api/pin";

/** Personnel Management > Users: clear a member's signing PIN. The admin never sees the PIN. */
export function ResetSigningPinControl({ userId }: { userId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const reset = async () => {
    setError("");
    setMessage("");
    if (!userId.trim()) {
      setError("Refresh the page, then try again.");
      return;
    }
    setBusy(true);
    try {
      setMessage(await resetUserPin(userId.trim()));
      setConfirming(false);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not reset the PIN.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h4>Signing PIN</h4>
      <p className="field-hint">
        Resetting clears the member&apos;s PIN and any lock. They set a new one in My Profile before they can sign.
      </p>
      <div className="department-editor-toolbar-actions">
        {confirming ? (
          <>
            <button type="button" className="primary-button compact-button" disabled={busy} onClick={() => void reset()}>
              {busy ? "Resetting..." : "Confirm Reset PIN"}
            </button>
            <button type="button" className="secondary-button compact-button" disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="secondary-button compact-button" onClick={() => setConfirming(true)}>
            Reset PIN
          </button>
        )}
      </div>
      {error ? <p className="auth-error">{error}</p> : null}
      {message ? <p className="save-message">{message}</p> : null}
    </>
  );
}
