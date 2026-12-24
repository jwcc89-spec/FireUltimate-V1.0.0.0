import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { SealTag, SignInput } from "../../api/controlled";
import { getKitSigners, getResealForm, submitResealOrExplain, type ResealForm, type ResealLot, type ResealMove } from "../../api/kitSeals";
import { SealTagFields, SignFields } from "../controlled/controlledFields";
import { EMPTY_SIGN } from "../controlled/controlledUtils";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";

type ContentDraft = Record<string, { used: string; counted: string; expiresOn: string }>;
type MoveDraft = ResealMove & { key: string };

const newMove = (): MoveDraft => ({ key: Math.random().toString(36).slice(2), lotId: "", quantity: "1" });
const SEAL_BROKEN_REASON = "Seal found broken or missing";
const digits = (value: string) => value.replace(/[^0-9]/g, "");

/** Lot and quantity lines for one kind of controlled-drug change (given, wasted or added). */
function MoveLines({
  title,
  hint,
  lots,
  lotLabel,
  value,
  onChange,
}: {
  title: string;
  hint: string;
  lots: ResealLot[];
  lotLabel: (lot: ResealLot) => string;
  value: MoveDraft[];
  onChange: (next: MoveDraft[]) => void;
}) {
  const update = (key: string, patch: Partial<MoveDraft>) => onChange(value.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  return (
    <div className="kit-reseal-moves">
      <div className="kit-reseal-moves-head">
        <strong>{title}</strong>
        <button type="button" className="secondary-button compact-button" onClick={() => onChange([...value, newMove()])}>
          <Plus size={14} aria-hidden="true" /> Add Line
        </button>
      </div>
      <small className="field-hint">{hint}</small>
      {value.map((line) => (
        <div key={line.key} className="kit-reseal-move-row">
          <select aria-label={`${title} lot`} value={line.lotId} onChange={(event) => update(line.key, { lotId: event.target.value })}>
            <option value="">Pick a lot</option>
            {lots.map((lot) => (
              <option key={lot.id} value={lot.id}>
                {lotLabel(lot)}
              </option>
            ))}
          </select>
          <input
            type="number"
            aria-label={`${title} quantity`}
            inputMode="numeric"
            min={1}
            step={1}
            value={line.quantity}
            onChange={(event) => update(line.key, { quantity: digits(event.target.value) })}
          />
          <button type="button" className="secondary-button compact-button" aria-label="Remove line" onClick={() => onChange(value.filter((entry) => entry.key !== line.key))}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * Open and Reseal (Logistics 2.5): any time a sealed kit's seal is broken, the crew records why, the seal they
 * found, what was used, every item's count and earliest expiration, and the new seal, then the kit's signers sign.
 * A drug box also records controlled drugs given, wasted and added, and a blind count of each.
 */
export function KitResealScreen({ kitId, onClose }: { kitId: string; onClose: (message: string | null) => void }) {
  const [form, setForm] = useState<ResealForm | null>(null);
  const [openReason, setOpenReason] = useState("");
  const [incidentNumber, setIncidentNumber] = useState("");
  const [sealMissing, setSealMissing] = useState(false);
  const [foundTag, setFoundTag] = useState<SealTag>({ color: "", number: "" });
  const [contents, setContents] = useState<ContentDraft>({});
  const [given, setGiven] = useState<MoveDraft[]>([]);
  const [wasted, setWasted] = useState<MoveDraft[]>([]);
  const [added, setAdded] = useState<MoveDraft[]>([]);
  const [wasteReason, setWasteReason] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [newTag, setNewTag] = useState<SealTag>({ color: "", number: "" });
  const [notes, setNotes] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [explanations, setExplanations] = useState({ signer: "", witness: "" });
  const [sign, setSign] = useState<SignInput>(EMPTY_SIGN);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const loadSigners = useCallback(() => getKitSigners(kitId), [kitId]);

  useEffect(() => {
    getResealForm(kitId)
      .then(setForm)
      .catch((loadError) => setError(errorText(loadError, "Could not load the kit.")));
  }, [kitId]);

  const changed = () => setProblems([]);
  const setContent = (itemId: string, patch: Partial<ContentDraft[string]>) => {
    changed();
    const current = contents[itemId] ?? { used: "", counted: "", expiresOn: "" };
    setContents({ ...contents, [itemId]: { ...current, ...patch } });
  };
  const drugName = (drugId: string) => form?.controlled?.drugs.find((drug) => drug.id === drugId)?.label ?? "Drug";
  const lotLabel = (lot: ResealLot) => `${drugName(lot.drugId)} · lot ${lot.lotNumber}${lot.expiresOn ? ` · exp ${formatDateKey(lot.expiresOn)}` : ""}`;
  const moves = (lines: MoveDraft[]) => lines.map(({ lotId, quantity }) => ({ lotId, quantity }));
  const twoSigners = form?.kit.signers === 2;
  const sealGone = sealMissing || openReason === SEAL_BROKEN_REASON;

  const submit = async () => {
    if (!form) return;
    setError("");
    setSaving(true);
    try {
      const result = await submitResealOrExplain(kitId, {
        openReason,
        sealMissing: sealGone,
        foundTag,
        contents,
        controlled: form.controlled ? { given: moves(given), wasted: moves(wasted), added: moves(added), wasteReason, counts } : undefined,
        newTag,
        notes,
        incidentNumber,
        explanations: problems.length > 0 ? explanations : undefined,
        signers: sign,
      });
      if ("explain" in result) {
        setProblems(result.explain);
        setError(twoSigners ? "Something does not match. Both signers must explain before signing." : "Something does not match. Explain before signing.");
        return;
      }
      const { eventNumber, flagged, restock } = result.saved;
      onClose(
        [
          `${form.kit.name} resealed as ${eventNumber}${flagged ? " and flagged for review" : ""}.`,
          restock.length > 0 ? `Restock or replace: ${restock.join("; ")}.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
    } catch (submitError) {
      setError(errorText(submitError, "Could not save the reseal."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="page-section controlled-screen">
      <header className="page-header">
        <div>
          <h1>Open and Reseal {form?.kit.name ?? "Kit"}</h1>
          <p>
            {form?.kit.locationRef ? `${form.kit.locationRef} · ` : ""}
            {form?.lastSealedAt ? `Last sealed ${formatTimestamp24(form.lastSealedAt)} (${form.lastSealEvent})` : "No seal on record yet"}
            {form ? ` · ${twoSigners ? "Two signers" : "One signer"}` : ""}
          </p>
        </div>
      </header>
      {!form && !error ? <p className="field-hint">Loading...</p> : null}
      {form ? (
        <>
          <article className="panel">
            <h3>Why It Was Opened</h3>
            <div className="department-edit-grid">
              <label>
                <span>
                  Reason<span className="required-mark"> *</span>
                </span>
                <select value={openReason} onChange={(event) => setOpenReason(event.target.value)}>
                  <option value="">Pick a reason</option>
                  {form.reasons.map((reason) => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Incident Number
                <input type="text" value={incidentNumber} onChange={(event) => setIncidentNumber(event.target.value)} />
              </label>
            </div>
          </article>

          <article className="panel">
            <label className="kit-seal-missing">
              <input
                type="checkbox"
                checked={sealGone}
                disabled={openReason === SEAL_BROKEN_REASON}
                onChange={(event) => {
                  changed();
                  setSealMissing(event.target.checked);
                }}
              />
              The seal was missing or already broken
            </label>
            {sealGone ? null : (
              <SealTagFields
                label="Seal Found on the Kit"
                value={foundTag}
                numberMode={form.numberMode}
                onChange={(next) => {
                  changed();
                  setFoundTag(next);
                }}
              />
            )}
          </article>

          {form.contents.length > 0 ? (
            <article className="panel">
              <h3>Every Item in the Kit</h3>
              <p className="field-hint">
                Enter what was used, the count after restocking, and the earliest expiration you see. Anything short or expiring within {form.warningDays} days is
                listed for restock after you save.
              </p>
              <div className="kit-reseal-table" role="table" aria-label="Kit contents">
                <div className="kit-reseal-row kit-reseal-row-head" role="row">
                  <span role="columnheader">Item</span>
                  <span role="columnheader">Used</span>
                  <span role="columnheader">Count Now</span>
                  <span role="columnheader">Earliest Expiration</span>
                </div>
                {form.contents.map((item) => {
                  const draft = contents[item.id] ?? { used: "", counted: "", expiresOn: "" };
                  return (
                    <div key={item.id} className="kit-reseal-row" role="row">
                      <span role="cell">
                        <strong>{item.label}</strong>
                        <small> Par {item.par}</small>
                      </span>
                      <input
                        type="number"
                        aria-label={`${item.label} used`}
                        inputMode="numeric"
                        min={0}
                        value={draft.used}
                        onChange={(event) => setContent(item.id, { used: digits(event.target.value) })}
                      />
                      <input
                        type="number"
                        aria-label={`${item.label} count`}
                        inputMode="numeric"
                        min={0}
                        value={draft.counted}
                        onChange={(event) => setContent(item.id, { counted: digits(event.target.value) })}
                      />
                      {item.expires ? (
                        <input
                          type="date"
                          aria-label={`${item.label} earliest expiration`}
                          value={draft.expiresOn}
                          onChange={(event) => setContent(item.id, { expiresOn: event.target.value })}
                        />
                      ) : (
                        <span className="field-hint">Does not expire</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </article>
          ) : (
            <p className="field-hint">This kit has no contents listed. An admin can add them on Assets &gt; Kits.</p>
          )}

          {form.controlled ? (
            <article className="panel">
              <h3>Controlled Drugs</h3>
              <MoveLines
                title="Given to a Patient"
                hint="Each controlled drug given since the box was last sealed."
                lots={form.controlled.lotsInBox}
                lotLabel={lotLabel}
                value={given}
                onChange={(next) => {
                  changed();
                  setGiven(next);
                }}
              />
              <MoveLines
                title="Wasted"
                hint="Drug drawn up but not given."
                lots={form.controlled.lotsInBox}
                lotLabel={lotLabel}
                value={wasted}
                onChange={(next) => {
                  changed();
                  setWasted(next);
                }}
              />
              {wasted.length > 0 ? (
                <label className="maintenance-textarea-label">
                  <span>
                    Waste Reason<span className="required-mark"> *</span>
                  </span>
                  <textarea rows={2} value={wasteReason} onChange={(event) => setWasteReason(event.target.value)} />
                </label>
              ) : null}
              <MoveLines
                title="Restocked Into the Box"
                hint="Controlled drugs put back in from stock."
                lots={form.controlled.restockLots}
                lotLabel={lotLabel}
                value={added}
                onChange={(next) => {
                  changed();
                  setAdded(next);
                }}
              />
              <h4>Count Each Drug Now</h4>
              <p className="field-hint">Count after the changes above. The app compares it with the ledger.</p>
              <div className="controlled-count-list">
                {form.controlled.drugs.map((drug) => (
                  <label key={drug.id} className="controlled-count-row">
                    <span>
                      <strong>{drug.label}</strong>
                      <small>{drug.unit}</small>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={counts[drug.id] ?? ""}
                      onChange={(event) => {
                        changed();
                        setCounts({ ...counts, [drug.id]: digits(event.target.value) });
                      }}
                    />
                  </label>
                ))}
              </div>
            </article>
          ) : null}

          <article className="panel">
            <SealTagFields label="New Seal Applied" value={newTag} numberMode={form.numberMode} onChange={setNewTag} />
            <label className="maintenance-textarea-label">
              Notes
              <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </article>

          {problems.length > 0 ? (
            <article className="panel controlled-problems">
              <h3>Does Not Match</h3>
              <ul>
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              <p className="field-hint">The reseal is saved flagged and the people set up for seal or discrepancy alerts are told.</p>
              <label className="maintenance-textarea-label">
                <span>
                  Your Explanation<span className="required-mark"> *</span>
                </span>
                <textarea rows={2} value={explanations.signer} onChange={(event) => setExplanations({ ...explanations, signer: event.target.value })} />
              </label>
              {twoSigners ? (
                <label className="maintenance-textarea-label">
                  <span>
                    Second Signer's Explanation<span className="required-mark"> *</span>
                  </span>
                  <textarea rows={2} value={explanations.witness} onChange={(event) => setExplanations({ ...explanations, witness: event.target.value })} />
                </label>
              ) : null}
            </article>
          ) : null}

          <SignFields value={sign} onChange={setSign} count={form.kit.signers} loadSigners={loadSigners} />
        </>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
      <div className="header-actions controlled-actions">
        <button type="button" className="primary-button" disabled={saving || !form} onClick={() => void submit()}>
          {saving ? "Saving..." : "Sign and Reseal"}
        </button>
        <button type="button" className="secondary-button" onClick={() => onClose(null)}>
          Cancel
        </button>
      </div>
    </section>
  );
}
