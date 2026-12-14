import { useRef, useState, type PointerEvent } from "react";
import { Check, Eraser, PenLine, Trash2 } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import { SIGNATURE_GROUP, asText, optionLabel, rowsOf, type EmsFieldDef } from "../../ems/emsForm";
import {
  SIGNATURE_PRESETS as PRESETS,
  SIGNATURE_PRESET_KEY as PRESET_KEY,
  clockOf,
  isSignatureComplete as isComplete,
  missingSignatures,
  signaturePresetOf as presetOf,
} from "../../ems/emsClinical";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { addRow, nowStamp, removeRow, rowContext } from "./emsRows";

const SIGNED = ["4515031", "4515033"];

const SIGNATURE_FIELDS: EmsFieldDef[] = [
  { key: "eOther.12", label: "Type of Person Signing" },
  { key: "eOther.14", label: "Type of Representative", applies: (row) => asText(row["eOther.12"]) === "4512017" },
  { key: "eOther.13", label: "Signature Reason", kind: "multi" },
  { key: "eOther.21", label: "First Name", half: true },
  { key: "eOther.20", label: "Last Name", half: true },
  { key: "eOther.15", label: "Signature Status" },
];

function SignaturePad({ row, context, onAccepted }: { row: EmsRow; context: EmsFieldContext; onAccepted: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);
  const image = asText(row["eOther.18"]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const box = canvas.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * canvas.width, y: ((event.clientY - box.top) / box.height) * canvas.height };
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    if (context.disabled) return;
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = point(event);
    ctx.lineTo(x, y);
    ctx.stroke();
    setDirty(true);
  };

  const end = () => {
    drawing.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setDirty(false);
  };

  const accept = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    context.patch({ "eOther.18": canvas.toDataURL("image/png"), "eOther.17": "image/png", "eOther.19": nowStamp(), "eOther.16": "signature.png" });
    setDirty(false);
    onAccepted();
  };

  if (image) {
    return (
      <div className="ems-signature-image">
        <img src={image} alt="Signature" />
        <div className="ems-signature-meta">
          <span>Signed {clockOf(row["eOther.19"]) ? `at ${clockOf(row["eOther.19"])}` : ""}</span>
          <button
            type="button"
            className="secondary-button compact-button maintenance-icon-button"
            disabled={context.disabled}
            onClick={() => context.patch({ "eOther.18": "", "eOther.17": "", "eOther.19": "", "eOther.16": "" })}
          >
            <Eraser size={14} aria-hidden="true" /> Clear and Re-sign
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ems-signature-pad">
      <canvas
        ref={canvasRef}
        width={600}
        height={180}
        aria-label="Signature pad. Sign with a finger, stylus or mouse."
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      <div className="ems-signature-meta">
        <span className="field-hint">Sign above with a finger, stylus or mouse.</span>
        <div className="ems-summary-actions">
          <button type="button" className="secondary-button compact-button" disabled={context.disabled || !dirty} onClick={clear}>
            Clear
          </button>
          <button type="button" className="primary-button compact-button" disabled={context.disabled || !dirty} onClick={accept}>
            Accept Signature
          </button>
        </div>
      </div>
    </div>
  );
}

export function SignaturesPanel({ context }: { context: EmsFieldContext }) {
  const rows = rowsOf(context.payload, SIGNATURE_GROUP);
  const needed = missingSignatures(context.payload);
  // Cards fold only when the crew finishes one (Accept Signature or Done), never while they type.
  const [folded, setFolded] = useState<string[]>(() => rows.filter(isComplete).map((row) => row.id));
  const edit = (id: string, open: boolean) => setFolded((current) => (open ? current.filter((entry) => entry !== id) : [...current.filter((entry) => entry !== id), id]));
  const reveal = (id: string) => window.setTimeout(() => document.getElementById(`ems-signature-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);

  return (
    <div className="ems-panel">
      {needed.length > 0 ? (
        <div className="ems-signature-needed" role="status">
          <strong>Still needed before this chart can be locked:</strong>
          <ul>
            {needed.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="ems-all-clear">
          <Check size={16} aria-hidden="true" /> Every signature this call needs is done.
        </p>
      )}
      <div className="ems-preset-row">
        {PRESETS.map((preset) => {
          const mine = rows.filter((row) => presetOf(row) === preset.label);
          const done = mine.length > 0 && mine.every(isComplete);
          return (
            <button
              key={preset.label}
              type="button"
              className={`secondary-button compact-button maintenance-icon-button ems-preset${done ? " done" : mine.length ? " started" : ""}`}
              disabled={context.disabled && mine.length === 0}
              onClick={() => {
                if (mine.length) {
                  edit(mine[0].id, true);
                  reveal(mine[0].id);
                  return;
                }
                const seed: Omit<EmsRow, "id"> = {
                  "eOther.12": preset.type,
                  "eOther.13": preset.reasons,
                  "eOther.15": "4515031",
                  [PRESET_KEY]: preset.label,
                };
                if (preset.label === "Patient" || preset.label === "Refusal (Patient)") {
                  seed["eOther.21"] = asText(context.payload["ePatient.03"]);
                  seed["eOther.20"] = asText(context.payload["ePatient.02"]);
                }
                addRow(context, SIGNATURE_GROUP, seed);
              }}
            >
              {done ? <Check size={14} aria-hidden="true" /> : <PenLine size={14} aria-hidden="true" />} {preset.label}
            </button>
          );
        })}
      </div>
      {rows.length === 0 ? <p className="field-hint">Add the signatures this call needs. Each one can be signed here or marked with the reason it wasn't obtained.</p> : null}
      {rows.map((row) => {
        const rowCtx = rowContext(context, SIGNATURE_GROUP, row.id);
        const signed = SIGNED.includes(asText(row["eOther.15"]));
        const title = presetOf(row) || (asText(row["eOther.12"]) ? optionLabel("eOther.12", asText(row["eOther.12"])) : "Signature");
        const remove = (
          <button
            type="button"
            className="ems-icon-button"
            aria-label={`Remove ${title} signature`}
            disabled={context.disabled}
            onClick={() => window.confirm("Remove this signature?") && removeRow(context, SIGNATURE_GROUP, row.id)}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        );
        if (isComplete(row) && folded.includes(row.id)) {
          const name = [asText(row["eOther.21"]), asText(row["eOther.20"])].filter(Boolean).join(" ");
          return (
            <section key={row.id} id={`ems-signature-${row.id}`} className="ems-signature-card done">
              <header>
                <span className="ems-signature-done">
                  <Check size={16} aria-hidden="true" />
                  <strong>{title}</strong>
                  <span>
                    {signed
                      ? `${name}${clockOf(row["eOther.19"]) ? ` · signed ${clockOf(row["eOther.19"])}` : ""}`
                      : `Not signed: ${optionLabel("eOther.15", asText(row["eOther.15"])).replace(/^Not Signed ?- ?/, "")}`}
                  </span>
                </span>
                {signed && asText(row["eOther.18"]) ? <img className="ems-signature-thumb" src={asText(row["eOther.18"])} alt={`${title} signature`} /> : null}
                <button type="button" className="secondary-button compact-button" onClick={() => edit(row.id, true)}>
                  {context.disabled ? "View" : "Edit"}
                </button>
                {remove}
              </header>
            </section>
          );
        }
        return (
          <section key={row.id} id={`ems-signature-${row.id}`} className="ems-signature-card">
            <header>
              <strong>{title}</strong>
              {isComplete(row) ? (
                <button type="button" className="secondary-button compact-button" onClick={() => edit(row.id, false)}>
                  Done
                </button>
              ) : null}
              {remove}
            </header>
            <div className="ems-ehr-fields">
              {SIGNATURE_FIELDS.map((field) => (
                <EmsField key={field.key} field={field} context={rowCtx} notApplicable={Boolean(field.applies && !field.applies(row))} />
              ))}
            </div>
            {signed ? (
              <SignaturePad row={row} context={rowCtx} onAccepted={() => asText(row["eOther.21"]) && asText(row["eOther.20"]) && edit(row.id, false)} />
            ) : (
              <div className="ems-field ems-field-na">
                <span className="ems-field-label">Signature</span>
                <div className="ems-na-line">Not signed: {optionLabel("eOther.15", asText(row["eOther.15"])).replace(/^Not Signed ?- ?/, "")}</div>
              </div>
            )}
            {signed && !isComplete(row) && asText(row["eOther.18"]) ? <p className="field-hint">Add the first and last name to finish this signature.</p> : null}
          </section>
        );
      })}
    </div>
  );
}
