import { useState } from "react";
import { Send } from "lucide-react";
import { sendEmsRestock } from "../../api/ems";
import { suggestCmsLevel } from "../../ems/cmsServiceLevels";
import { asText, optionLabel } from "../../ems/emsForm";
import { restockList } from "../../ems/restock";
import { errorText } from "../maintenance/maintenanceUtils";
import type { EmsFieldContext } from "./EmsFields";

/** Billing > Payment: the suggested CMS Service Level (15.4). Billing staff apply it or pick another level. */
export function CmsLevelCard({ context, canApply }: { context: EmsFieldContext; canApply: boolean }) {
  const suggestion = suggestCmsLevel(context.payload, context.lists);
  const current = asText(context.payload["ePayment.50"]);
  return (
    <div className="ems-summary-card ems-cms-card">
      <strong>
        Suggested CMS Service Level: {suggestion.level ? `${suggestion.level.name} (${suggestion.level.hcpcs})` : "None"}
      </strong>
      <ul>
        {suggestion.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
        {suggestion.notes.map((note) => (
          <li key={note} className="ems-cms-note">
            {note}
          </li>
        ))}
      </ul>
      {suggestion.code && current !== suggestion.code ? (
        <div className="ems-cms-actions">
          {current ? <span className="field-hint">Charted: {optionLabel("ePayment.50", current)}</span> : null}
          {canApply ? (
            <button type="button" className="secondary-button compact-button" onClick={() => context.patch({ "ePayment.50": suggestion.code })}>
              Use suggested level
            </button>
          ) : null}
        </div>
      ) : null}
      {suggestion.code && current === suggestion.code ? <span className="field-hint">The charted level matches the suggestion.</span> : null}
    </div>
  );
}

/** Review > Restock (15.5): what to restock from this chart's medications and procedures, and Send to crew. */
export function RestockPanel({ context, reportId, saveFirst }: { context: EmsFieldContext; reportId: string; saveFirst: () => Promise<boolean> }) {
  const list = restockList(context.payload, context.lists);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const send = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (!(await saveFirst())) throw new Error("Save the chart first, then send again.");
      const result = await sendEmsRestock(reportId);
      setMessage(`Sent to ${result.sent} crew member${result.sent === 1 ? "" : "s"}. Each gets a text (if they turned texts on) and an alert in the app.`);
    } catch (error) {
      setMessage(errorText(error, "Could not send the restock list."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ems-panel">
      {list.length === 0 ? (
        <p className="field-hint">Medications and procedures this crew charts add their restock items here. Admins set the items in ePCR Settings &gt; Pick Lists.</p>
      ) : (
        <ul className="ems-restock-list">
          {list.map((entry) => (
            <li key={entry.name}>
              <strong>{entry.qty}</strong> {entry.name}
            </li>
          ))}
        </ul>
      )}
      <div className="ems-restock-actions">
        <button type="button" className="secondary-button compact-button" disabled={busy || list.length === 0} onClick={() => void send()}>
          <Send size={14} aria-hidden="true" /> {busy ? "Sending…" : "Send to crew"}
        </button>
        {message ? <span className="field-hint">{message}</span> : null}
      </div>
    </div>
  );
}
