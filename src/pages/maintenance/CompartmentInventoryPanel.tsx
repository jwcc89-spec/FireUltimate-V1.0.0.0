import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  getApparatusInventories,
  getApparatusInventory,
  saveApparatusInventory,
  type ApparatusInventory,
  type InventoryCompartment,
  type InventoryItem,
  type InventorySubheader,
} from "../../api/maintenance";
import { useModuleLookups } from "../../moduleLookups";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import { errorText, formatTimestamp24 } from "./maintenanceUtils";

const newId = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 10)}`;

const emptySubheader = (): InventorySubheader => ({ id: newId("s"), title: "", items: [{ id: newId("i"), label: "", quantity: null }] });

/** Copies a layout with fresh ids, so a copied unit's inspections stay separate from the original's. */
function freshCopy(compartments: InventoryCompartment[]): InventoryCompartment[] {
  return compartments.map((compartment) => ({
    id: newId("c"),
    title: compartment.title,
    subheaders: compartment.subheaders.map((subheader) => ({
      id: newId("s"),
      title: subheader.title,
      items: subheader.items.map((item) => ({ id: newId("i"), label: item.label, quantity: item.quantity })),
    })),
  }));
}

function move<T>(list: T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (target < 0 || target >= list.length) return list;
  const next = list.slice();
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/**
 * Apparatus > Equipment List > Compartment Inventory: what each unit carries, by compartment and subheader.
 * Each item becomes a check row (OK / Repair Needed / Repair Made / N/A) on that unit's inspection.
 */
export function CompartmentInventoryPanel({ canManage }: { canManage: boolean }) {
  const lookups = useModuleLookups();
  const [unitRef, setUnitRef] = useState("");
  const [saved, setSaved] = useState<ApparatusInventory | null>(null);
  const [compartments, setCompartments] = useState<InventoryCompartment[]>([]);
  const [others, setOthers] = useState<ApparatusInventory[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const apparatusOptions = useMemo(
    () => lookups.apparatus.map((unit) => ({ value: unit.unitId, label: unit.label })),
    [lookups.apparatus],
  );
  const unitName = (ref: string) => lookups.apparatus.find((unit) => unit.unitId === ref)?.label ?? ref;
  const copyOptions = others
    .filter((entry) => entry.unitRef !== unitRef && entry.compartments.length > 0)
    .map((entry) => ({ value: entry.unitRef, label: unitName(entry.unitRef) }));

  useEffect(() => {
    if (!unitRef) return;
    let active = true;
    getApparatusInventory(unitRef)
      .then((data) => {
        if (!active) return;
        setSaved(data);
        setCompartments(data.compartments);
        setDirty(false);
        setError("");
      })
      .catch((loadError) => {
        if (active) setError(errorText(loadError, "Could not load the compartment inventory."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    getApparatusInventories()
      .then((rows) => {
        if (active) setOthers(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [unitRef]);

  const change = (next: InventoryCompartment[]) => {
    setCompartments(next);
    setDirty(true);
    setNotice("");
  };
  const setCompartment = (index: number, patch: Partial<InventoryCompartment>) =>
    change(compartments.map((entry, entryIndex) => (entryIndex === index ? { ...entry, ...patch } : entry)));
  const setSubheaders = (index: number, subheaders: InventorySubheader[]) => setCompartment(index, { subheaders });
  const setItems = (index: number, subIndex: number, items: InventoryItem[]) =>
    setSubheaders(
      index,
      compartments[index].subheaders.map((entry, entryIndex) => (entryIndex === subIndex ? { ...entry, items } : entry)),
    );

  const pickUnit = (ref: string) => {
    if (dirty && !window.confirm("Discard the changes you haven't saved?")) return;
    setUnitRef(ref);
    setSaved(null);
    setCompartments([]);
    setDirty(false);
    setNotice("");
    setLoading(Boolean(ref));
  };

  const save = async () => {
    if (compartments.some((compartment) => !compartment.title.trim() && compartment.subheaders.some((sub) => sub.items.some((item) => item.label.trim())))) {
      setError("Every compartment needs a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await saveApparatusInventory(unitRef, compartments);
      setSaved(result);
      setCompartments(result.compartments);
      setOthers((previous) => [...previous.filter((entry) => entry.unitRef !== unitRef), result]);
      setDirty(false);
      setNotice(`Saved the inventory for ${unitName(unitRef)}.`);
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the compartment inventory."));
    } finally {
      setSaving(false);
    }
  };

  const itemCount = compartments.reduce(
    (sum, compartment) => sum + compartment.subheaders.reduce((count, sub) => count + sub.items.filter((item) => item.label.trim()).length, 0),
    0,
  );

  return (
    <div className="compartment-editor">
      <article className="panel">
        <div className="department-edit-grid">
          <label>
            Apparatus
            <NerisFlatSingleOptionSelect
              inputId="compartment-unit"
              usePortal
              value={unitRef}
              options={apparatusOptions}
              placeholder={apparatusOptions.length ? "Select apparatus..." : "No apparatus in Department Details"}
              onChange={pickUnit}
            />
          </label>
          {canManage && unitRef && copyOptions.length > 0 ? (
            <label>
              Copy Layout From
              <NerisFlatSingleOptionSelect
                inputId="compartment-copy-from"
                usePortal
                value=""
                options={copyOptions}
                placeholder="Another apparatus..."
                onChange={(ref) => {
                  const source = others.find((entry) => entry.unitRef === ref);
                  if (!source) return;
                  if (compartments.length > 0 && !window.confirm(`Replace this layout with ${unitName(ref)}'s?`)) return;
                  change(freshCopy(source.compartments));
                }}
              />
            </label>
          ) : null}
        </div>
        <p className="field-hint">
          {unitRef
            ? `${compartments.length} compartments · ${itemCount} items. Each item is checked on ${unitName(unitRef)}'s inspection.${
                saved?.updatedAt ? ` Last saved ${formatTimestamp24(saved.updatedAt)} by ${saved.updatedBy}.` : ""
              }`
            : "Pick an apparatus to set up what it carries in each compartment."}
        </p>
        {error ? <p className="field-error">{error}</p> : null}
        {notice ? <p className="cad-dispatch-save-ok" role="status">{notice}</p> : null}
        {canManage && unitRef ? (
          <div className="header-actions">
            <button type="button" className="primary-button compact-button" disabled={saving || !dirty} onClick={() => void save()}>
              {saving ? "Saving..." : "Save Inventory"}
            </button>
            <button
              type="button"
              className="secondary-button compact-button"
              disabled={saving || !dirty}
              onClick={() => {
                setCompartments(saved?.compartments ?? []);
                setDirty(false);
              }}
            >
              Discard Changes
            </button>
          </div>
        ) : null}
      </article>

      {loading ? <p className="field-hint">Loading...</p> : null}
      {unitRef && !loading && compartments.length === 0 && !canManage ? (
        <p className="field-hint">No compartments set up for this apparatus yet.</p>
      ) : null}

      {unitRef && !loading ? (
        <fieldset className="maintenance-fieldset compartment-editor" disabled={!canManage}>
          {compartments.map((compartment, index) => (
            <article key={compartment.id} className="panel">
              <div className="compartment-card-header">
                <input
                  type="text"
                  aria-label="Compartment name"
                  placeholder="Compartment name, for example Driver Side 1"
                  value={compartment.title}
                  onChange={(event) => setCompartment(index, { title: event.target.value })}
                />
                {canManage ? (
                  <>
                    <button type="button" className="icon-button" aria-label="Move compartment up" onClick={() => change(move(compartments, index, -1))}>
                      <ArrowUp size={15} />
                    </button>
                    <button type="button" className="icon-button" aria-label="Move compartment down" onClick={() => change(move(compartments, index, 1))}>
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Remove compartment"
                      onClick={() => change(compartments.filter((_, entryIndex) => entryIndex !== index))}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                ) : null}
              </div>
              {compartment.subheaders.map((subheader, subIndex) => (
                <div key={subheader.id} className="compartment-subheader">
                  <div className="compartment-subheader-header">
                    <input
                      type="text"
                      aria-label="Subheader"
                      placeholder="Subheader (optional), for example Top Shelf"
                      value={subheader.title}
                      onChange={(event) =>
                        setSubheaders(
                          index,
                          compartment.subheaders.map((entry, entryIndex) =>
                            entryIndex === subIndex ? { ...entry, title: event.target.value } : entry,
                          ),
                        )
                      }
                    />
                    {canManage ? (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Remove subheader"
                        onClick={() => setSubheaders(index, compartment.subheaders.filter((_, entryIndex) => entryIndex !== subIndex))}
                      >
                        <Trash2 size={15} />
                      </button>
                    ) : null}
                  </div>
                  {subheader.items.map((item, itemIndex) => (
                    <div key={item.id} className="compartment-item-row">
                      <input
                        type="text"
                        aria-label="Item"
                        placeholder="Item, for example Halligan bar"
                        value={item.label}
                        onChange={(event) =>
                          setItems(
                            index,
                            subIndex,
                            subheader.items.map((entry, entryIndex) => (entryIndex === itemIndex ? { ...entry, label: event.target.value } : entry)),
                          )
                        }
                      />
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label="Quantity"
                        placeholder="Qty"
                        value={item.quantity ?? ""}
                        onChange={(event) => {
                          const quantity = Math.round(Number(event.target.value));
                          setItems(
                            index,
                            subIndex,
                            subheader.items.map((entry, entryIndex) =>
                              entryIndex === itemIndex ? { ...entry, quantity: quantity > 0 ? quantity : null } : entry,
                            ),
                          );
                        }}
                      />
                      {canManage ? (
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Remove item"
                          onClick={() => setItems(index, subIndex, subheader.items.filter((_, entryIndex) => entryIndex !== itemIndex))}
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {canManage ? (
                    <div className="compartment-actions">
                      <button
                        type="button"
                        className="secondary-button compact-button maintenance-icon-button"
                        onClick={() => setItems(index, subIndex, [...subheader.items, { id: newId("i"), label: "", quantity: null }])}
                      >
                        <Plus size={14} aria-hidden="true" /> Add Item
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
              {canManage ? (
                <div className="compartment-actions">
                  <button
                    type="button"
                    className="secondary-button compact-button maintenance-icon-button"
                    onClick={() => setSubheaders(index, [...compartment.subheaders, emptySubheader()])}
                  >
                    <Plus size={14} aria-hidden="true" /> Add Subheader
                  </button>
                </div>
              ) : null}
            </article>
          ))}
          {canManage ? (
            <div>
              <button
                type="button"
                className="secondary-button compact-button maintenance-icon-button"
                onClick={() => change([...compartments, { id: newId("c"), title: "", subheaders: [emptySubheader()] }])}
              >
                <Plus size={14} aria-hidden="true" /> Add Compartment
              </button>
            </div>
          ) : null}
        </fieldset>
      ) : null}
    </div>
  );
}
