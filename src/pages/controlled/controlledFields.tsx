/** Pieces shared by the controlled-substance screens and the kit Open and Reseal screen. */
import { useEffect, useState } from "react";
import { TAG_COLORS, emsLevelLabel, getSigners, type ControlledSettings, type SealTag, type SignInput, type Signer } from "../../api/controlled";
import { errorText } from "../maintenance/maintenanceUtils";

export function TagSwatch({ color }: { color: string }) {
  return color ? <span className={`controlled-tag-swatch controlled-tag-${color}`} aria-hidden="true" /> : null;
}

/** Seal tag color buttons and, unless the department turned it off, the tag number. */
export function SealTagFields({
  label,
  value,
  onChange,
  numberMode,
}: {
  label: string;
  value: SealTag;
  onChange: (tag: SealTag) => void;
  numberMode: ControlledSettings["tagNumberMode"];
}) {
  return (
    <fieldset className="controlled-tag-fields">
      <legend>
        {label}
        <span className="required-mark"> *</span>
      </legend>
      <div className="controlled-tag-colors" role="radiogroup" aria-label={`${label} color`}>
        {TAG_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={value.color === color}
            className={`controlled-tag-color controlled-tag-${color} ${value.color === color ? "is-selected" : ""}`}
            onClick={() => onChange({ ...value, color })}
          >
            {color[0].toUpperCase() + color.slice(1)}
          </button>
        ))}
      </div>
      {numberMode === "off" ? null : (
        <label>
          <span>
            Tag Number<span className="required-mark"> *</span>
          </span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={value.number}
            onChange={(event) => onChange({ ...value, number: event.target.value })}
          />
        </label>
      )}
    </fieldset>
  );
}

/**
 * The signed-in member's PIN, then (for two signers) the second signer picked from the list and their PIN,
 * on the same device. loadSigners defaults to the controlled-substance signer list.
 */
export function SignFields({
  value,
  onChange,
  count = 2,
  loadSigners = getSigners,
}: {
  value: SignInput;
  onChange: (next: SignInput) => void;
  count?: 1 | 2;
  loadSigners?: () => Promise<Signer[]>;
}) {
  const [signers, setSigners] = useState<Signer[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    if (count === 1) return;
    loadSigners()
      .then(setSigners)
      .catch((loadError) => setError(errorText(loadError, "Could not load signers.")));
  }, [count, loadSigners]);
  const pinInput = (field: "pin" | "witnessPin", label: string) => (
    <label>
      <span>
        {label}
        <span className="required-mark"> *</span>
      </span>
      <input
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        value={value[field]}
        onChange={(event) => onChange({ ...value, [field]: event.target.value.replace(/\D/g, "") })}
      />
    </label>
  );
  return (
    <article className="panel controlled-sign-panel">
      <h3>{count === 1 ? "Sign-Off" : "Two-Person Sign-Off"}</h3>
      <div className="department-edit-grid">
        {pinInput("pin", "Your PIN")}
        {count === 1 ? null : (
        <label>
          <span>
            Second Signer<span className="required-mark"> *</span>
          </span>
          <select value={value.witnessUserId} onChange={(event) => onChange({ ...value, witnessUserId: event.target.value })}>
            <option value="">Pick a person</option>
            {signers.map((signer) => (
              <option key={signer.userId} value={signer.userId}>
                {signer.name}
                {signer.emsLevel ? ` (${emsLevelLabel(signer.emsLevel) || signer.emsLevel})` : ""}
              </option>
            ))}
          </select>
        </label>
        )}
        {count === 1 ? null : pinInput("witnessPin", "Second Signer's PIN")}
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      <p className="field-hint">
        Each person enters the signing PIN they set in My Profile. Five wrong tries lock a PIN for 15 minutes. PINs are never saved on the record.
      </p>
    </article>
  );
}
