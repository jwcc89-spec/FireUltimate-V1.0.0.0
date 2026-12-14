import { Check, Minus, Plus, Trash2, X } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import { SUPPLY_GROUP, VITALS_GROUP, asText, rowsOf, type EmsFieldDef } from "../../ems/emsForm";
import { byTime, clockOf, gcsTotal } from "../../ems/emsClinical";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { newRowId } from "./emsRows";

const YES_NO = [
  { value: "9923003", label: "Yes" },
  { value: "9923001", label: "No" },
];

const SEPSIS_FIELDS: EmsFieldDef[] = [
  { key: "custom.sepsisInfection", label: "Suspected Infection", kind: "select", options: YES_NO },
  { key: "custom.sepsisLactate", label: "Lactate (mmol/L)", kind: "number", half: true },
  { key: "custom.sepsisFluidsMl", label: "IV Fluids Given (mL)", kind: "number", half: true },
  { key: "custom.sepsisAlert", label: "Sepsis Alert Called", kind: "select", options: YES_NO },
];

type Criterion = { label: string; met: boolean | null };

const value = (row: EmsRow | undefined, key: string) => {
  const text = row ? asText(row[key]) : "";
  return text === "" ? null : Number(text);
};

/** qSOFA and SIRS from the latest vital set. Unknown values count as not met and show as "—". */
export function SepsisPanel({ context }: { context: EmsFieldContext }) {
  const vitals = rowsOf(context.payload, VITALS_GROUP)
    .filter((row) => asText(row["custom.vitalsUto"]) !== "yes")
    .sort(byTime("eVitals.01"));
  const latest = vitals.at(-1);
  const rr = value(latest, "eVitals.14");
  const sbp = value(latest, "eVitals.06");
  const hr = value(latest, "eVitals.10");
  const temp = value(latest, "eVitals.24");
  const gcsText = latest ? gcsTotal(latest) : "";
  const gcs = gcsText ? Number(gcsText) : null;
  const check = (known: number | null, test: (entry: number) => boolean) => (known === null ? null : test(known));

  const qsofa: Criterion[] = [
    { label: "Respiratory rate 22 or more", met: check(rr, (entry) => entry >= 22) },
    { label: "Systolic BP 100 or less", met: check(sbp, (entry) => entry <= 100) },
    { label: "Altered mentation (GCS under 15)", met: check(gcs, (entry) => entry < 15) },
  ];
  const sirs: Criterion[] = [
    { label: "Temperature over 38 °C or under 36 °C", met: check(temp, (entry) => entry > 38 || entry < 36) },
    { label: "Heart rate over 90", met: check(hr, (entry) => entry > 90) },
    { label: "Respiratory rate over 20", met: check(rr, (entry) => entry > 20) },
  ];
  const score = (list: Criterion[]) => list.filter((entry) => entry.met).length;
  const qScore = score(qsofa);
  const positive = qScore >= 2 && asText(context.payload["custom.sepsisInfection"]) === "9923003";

  const list = (title: string, items: Criterion[]) => (
    <div className="ems-criteria">
      <h4>
        {title}: {score(items)} of {items.length}
      </h4>
      <ul>
        {items.map((item) => (
          <li key={item.label} className={item.met ? "met" : ""}>
            {item.met === null ? <Minus size={14} aria-label="no value" /> : item.met ? <Check size={14} aria-label="met" /> : <X size={14} aria-label="not met" />}
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="ems-panel">
      <p className="field-hint">
        {latest ? `From the vital set taken ${clockOf(latest["eVitals.01"]) || "(no time)"}.` : "Add a vital set on the Vitals tab to score this."}
      </p>
      <div className="ems-criteria-row">
        {list("qSOFA", qsofa)}
        {list("SIRS", sirs)}
      </div>
      {positive ? <p className="ems-alert-banner">Positive sepsis screen: suspected infection with qSOFA {qScore}. Consider a sepsis alert.</p> : null}
      <div className="ems-ehr-fields">
        {SEPSIS_FIELDS.map((field) => (
          <EmsField key={field.key} field={field} context={context} />
        ))}
      </div>
    </div>
  );
}

const COMMON_SUPPLIES = ["IV Start Kit", "Saline 1000 mL", "Oxygen Mask", "Nasal Cannula", "ECG Electrodes", "Bag-Valve Mask", "Cervical Collar", "Gauze / Dressings", "Splint", "Glucose Test Strip"];

export function SuppliesPanel({ context }: { context: EmsFieldContext }) {
  const rows = rowsOf(context.payload, SUPPLY_GROUP);
  const save = (next: EmsRow[]) => context.patch({ [SUPPLY_GROUP]: next });
  const update = (id: string, changes: Partial<EmsRow>) => save(rows.map((row) => (row.id === id ? ({ ...row, ...changes } as EmsRow) : row)));
  const addOne = (name: string) => {
    const existing = rows.find((row) => asText(row["ePayment.55"]).toLowerCase() === name.toLowerCase());
    if (existing && name) update(existing.id, { "ePayment.56": String(Number(asText(existing["ePayment.56"]) || "0") + 1) });
    else save([...rows, { id: newRowId(), "ePayment.55": name, "ePayment.56": "1" } as EmsRow]);
  };

  return (
    <div className="ems-panel">
      <div className="ems-supply-quick" role="group" aria-label="Common supplies">
        {COMMON_SUPPLIES.map((name) => (
          <button key={name} type="button" className="secondary-button compact-button" disabled={context.disabled} onClick={() => addOne(name)}>
            <Plus size={12} aria-hidden="true" /> {name}
          </button>
        ))}
        <button type="button" className="secondary-button compact-button" disabled={context.disabled} onClick={() => addOne("")}>
          <Plus size={12} aria-hidden="true" /> Other
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="field-hint">No supplies recorded. Tap a supply to add it; tap again to add one more.</p>
      ) : (
        <table className="ems-supply-table">
          <thead>
            <tr>
              <th>Supply</th>
              <th>Quantity</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <input
                    type="text"
                    aria-label="Supply name"
                    maxLength={200}
                    value={asText(row["ePayment.55"])}
                    disabled={context.disabled}
                    onChange={(event) => update(row.id, { "ePayment.55": event.target.value })}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    min={1}
                    aria-label="Quantity"
                    value={asText(row["ePayment.56"])}
                    disabled={context.disabled}
                    onChange={(event) => update(row.id, { "ePayment.56": event.target.value })}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="ems-icon-button"
                    aria-label="Remove supply"
                    disabled={context.disabled}
                    onClick={() => save(rows.filter((entry) => entry.id !== row.id))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
