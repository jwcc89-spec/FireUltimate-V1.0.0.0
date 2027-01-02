import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, ClipboardList, PackagePlus, Settings, ShoppingCart } from "lucide-react";
import {
  createSupplyItem,
  getSupplies,
  getSupplyExpiring,
  getSupplyReorder,
  moveSupply,
  receiveSupply,
  saveSupplySettings,
  updateSupplyItem,
  type SuppliesOverview,
  type SupplyItem,
  type SupplyLocationKind,
  type SupplyLot,
} from "../../api/supplies";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { useTabParam } from "../../useTabParam";
import { useMyPermissions } from "../../useMyPermissions";
import { EditDialog } from "../maintenance/MaintenanceSetupTabs";
import { errorText, formatDateKey } from "../maintenance/maintenanceUtils";
import { useDialogSave } from "../maintenance/useDialogSave";
import "./supplies.css";

type Tab = "items" | "stock" | "receive" | "count" | "reorder" | "expiring" | "settings";

const TABS: { id: Tab; label: string; Icon: typeof Boxes; manageOnly?: boolean }[] = [
  { id: "items", label: "Items", Icon: Boxes },
  { id: "stock", label: "Stock", Icon: ClipboardList },
  { id: "receive", label: "Receive", Icon: PackagePlus },
  { id: "count", label: "Count", Icon: ClipboardList },
  { id: "reorder", label: "Reorder", Icon: ShoppingCart },
  { id: "expiring", label: "Expiring", Icon: AlertTriangle },
  { id: "settings", label: "Settings", Icon: Settings, manageOnly: true },
];

const EMPTY_ITEM = { name: "", category: "", unit: "", parLevel: 0, minimum: 0, vendor: "", active: true };

function locationLabel(kind: SupplyLocationKind, id: string, lookups: SuppliesOverview["lookups"]) {
  if (kind === "station") return id;
  if (kind === "apparatus") return lookups.apparatus.find((row) => row.id === id)?.label || id;
  return lookups.kits.find((row) => row.id === id)?.label || id;
}

function locationOptions(lookups: SuppliesOverview["lookups"]) {
  return [
    ...lookups.stations.map((name) => ({ kind: "station" as const, id: name, label: `Station ${name}` })),
    ...lookups.apparatus.map((row) => ({ kind: "apparatus" as const, id: row.id, label: row.label || row.id })),
    ...lookups.kits.map((row) => ({ kind: "kit" as const, id: row.id, label: row.label })),
  ];
}

/** E-Checks > Supplies: items, lots, receive, count, reorder and expiration lists. */
export function SuppliesPage() {
  const grants = useMyPermissions();
  const canManage = grants?.["supplies.manage"] === true;
  const visibleTabs = TABS.filter((tab) => canManage || !tab.manageOnly);
  const [tab, setTab] = useState<Tab>("items");
  useTabParam(
    visibleTabs.map((entry) => entry.id),
    setTab,
  );
  const [data, setData] = useState<SuppliesOverview | null>(null);
  const [reorder, setReorder] = useState<SupplyItem[]>([]);
  const [expiring, setExpiring] = useState<SupplyLot[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [itemDraft, setItemDraft] = useState<(typeof EMPTY_ITEM & { id?: string }) | null>(null);
  const dialog = useDialogSave();

  const load = useCallback(() => {
    Promise.all([getSupplies(), getSupplyReorder(), getSupplyExpiring()])
      .then(([overview, low, soon]) => {
        setData(overview);
        setReorder(low);
        setExpiring(soon);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load supplies.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeItems = (data?.items ?? []).filter((item) => item.active);
  const places = data ? locationOptions(data.lookups) : [];

  const saveItem = () =>
    dialog.run(async () => {
      if (!itemDraft) return;
      if (itemDraft.id) await updateSupplyItem(itemDraft.id, itemDraft);
      else await createSupplyItem(itemDraft);
      setItemDraft(null);
      setMessage("Item saved.");
      load();
    }, "Could not save the item.");

  const itemColumns: ModuleTableColumn<SupplyItem>[] = [
    { id: "name", label: "Item", width: 200, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    { id: "category", label: "Category", width: 140, value: (row) => row.category, render: (row) => row.category || "—" },
    { id: "unit", label: "Unit", width: 90, value: (row) => row.unit, render: (row) => row.unit || "—" },
    { id: "onHand", label: "On hand", width: 90, value: (row) => row.onHand, render: (row) => String(row.onHand) },
    { id: "minimum", label: "Minimum", width: 90, value: (row) => row.minimum, render: (row) => String(row.minimum) },
    { id: "par", label: "Par", width: 80, value: (row) => row.parLevel, render: (row) => String(row.parLevel) },
    { id: "vendor", label: "Vendor", width: 140, value: (row) => row.vendor, render: (row) => row.vendor || "—" },
    {
      id: "active",
      label: "Status",
      width: 90,
      value: (row) => (row.active ? "Active" : "Hidden"),
      render: (row) => (row.active ? "Active" : "Hidden"),
    },
    {
      id: "actions",
      label: "",
      width: 90,
      value: () => "",
      render: (row) =>
        canManage ? (
          <button type="button" className="secondary-button compact-button" onClick={() => setItemDraft({ ...row })}>
            Edit
          </button>
        ) : null,
    },
  ];

  const lotColumns: ModuleTableColumn<SupplyLot>[] = [
    { id: "item", label: "Item", width: 180, value: (row) => row.itemName, render: (row) => <strong>{row.itemName}</strong> },
    { id: "lot", label: "Lot", width: 120, value: (row) => row.lotNumber, render: (row) => row.lotNumber || "—" },
    {
      id: "location",
      label: "Location",
      width: 160,
      value: (row) => locationLabel(row.locationKind, row.locationId, data?.lookups ?? { stations: [], apparatus: [], kits: [] }),
      render: (row) => `${row.locationKind} · ${locationLabel(row.locationKind, row.locationId, data?.lookups ?? { stations: [], apparatus: [], kits: [] })}`,
    },
    { id: "expires", label: "Expires", width: 120, value: (row) => row.expiration || "9999", render: (row) => (row.expiration ? formatDateKey(row.expiration) : "—") },
    { id: "onHand", label: "On hand", width: 90, value: (row) => row.onHand, render: (row) => String(row.onHand) },
  ];

  return (
    <section className="page-section supplies-page">
      <header className="page-header">
        <div>
          <h1>Supplies</h1>
          <p>Station, apparatus, and kit stock with lots, counts, reorder levels, and expiration dates. Items are hidden, never deleted, so the ledger stays.</p>
        </div>
        {canManage && tab === "items" ? (
          <div className="header-actions">
            <button type="button" className="primary-button" onClick={() => setItemDraft({ ...EMPTY_ITEM })}>
              Add item
            </button>
          </div>
        ) : null}
      </header>
      <nav className="department-editor-toolbar-actions maintenance-tabs" aria-label="Supplies sections">
        {visibleTabs.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={tab === id ? "is-active" : ""} onClick={() => setTab(id)}>
            <Icon size={14} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
      {message ? <p className="tone tone-positive">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {!data && !error ? <p className="field-hint">Loading...</p> : null}

      {data && tab === "items" ? (
        <ModuleTable tableId="supplies-items" columns={itemColumns} rows={data.items} rowKey={(row) => row.id} emptyText="No supply items yet." defaultSort={{ id: "name", direction: "asc" }} />
      ) : null}

      {data && tab === "stock" ? (
        <StockTab data={data} canManage={canManage} columns={lotColumns} onChanged={(text) => { setMessage(text); load(); }} />
      ) : null}

      {data && tab === "receive" ? (
        <ReceiveTab items={activeItems} places={places} canManage={canManage} onSaved={() => { setMessage("Lot received."); load(); setTab("stock"); }} />
      ) : null}

      {data && tab === "count" ? (
        <CountTab lots={data.lots.filter((lot) => lot.onHand !== 0 || true)} canManage={canManage} onSaved={() => { setMessage("Count saved."); load(); }} />
      ) : null}

      {data && tab === "reorder" ? (
        <ModuleTable tableId="supplies-reorder" columns={itemColumns.filter((column) => column.id !== "actions")} rows={reorder} rowKey={(row) => row.id} emptyText="Nothing is below its minimum." defaultSort={{ id: "name", direction: "asc" }} />
      ) : null}

      {data && tab === "expiring" ? (
        <ModuleTable tableId="supplies-expiring" columns={lotColumns} rows={expiring} rowKey={(row) => row.id} emptyText="Nothing expires within the warning days." defaultSort={{ id: "expires", direction: "asc" }} />
      ) : null}

      {data && tab === "settings" && canManage ? (
        <SettingsTab days={data.settings.expirationWarningDays} onSaved={(days) => { setMessage(`Warning days saved: ${days}.`); load(); }} />
      ) : null}

      {itemDraft ? (
        <EditDialog title={itemDraft.id ? "Edit item" : "Add item"} error={dialog.error} saving={dialog.saving} onSave={() => void saveItem()} onCancel={() => setItemDraft(null)}>
          <label>
            Name
            <input value={itemDraft.name} onChange={(event) => setItemDraft({ ...itemDraft, name: event.target.value })} />
          </label>
          <label>
            Category
            <input value={itemDraft.category} onChange={(event) => setItemDraft({ ...itemDraft, category: event.target.value })} />
          </label>
          <label>
            Unit
            <input value={itemDraft.unit} onChange={(event) => setItemDraft({ ...itemDraft, unit: event.target.value })} />
          </label>
          <label>
            Par level
            <input type="number" min={0} value={itemDraft.parLevel} onChange={(event) => setItemDraft({ ...itemDraft, parLevel: Number(event.target.value) || 0 })} />
          </label>
          <label>
            Minimum
            <input type="number" min={0} value={itemDraft.minimum} onChange={(event) => setItemDraft({ ...itemDraft, minimum: Number(event.target.value) || 0 })} />
          </label>
          <label>
            Vendor
            <input value={itemDraft.vendor} onChange={(event) => setItemDraft({ ...itemDraft, vendor: event.target.value })} />
          </label>
          {itemDraft.id ? (
            <label className="checklist-builder-check">
              <input type="checkbox" checked={itemDraft.active} onChange={(event) => setItemDraft({ ...itemDraft, active: event.target.checked })} />
              Active (uncheck to hide; the ledger stays)
            </label>
          ) : null}
        </EditDialog>
      ) : null}
    </section>
  );
}

function StockTab({
  data,
  canManage,
  columns,
  onChanged,
}: {
  data: SuppliesOverview;
  canManage: boolean;
  columns: ModuleTableColumn<SupplyLot>[];
  onChanged: (message: string) => void;
}) {
  const [lotId, setLotId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const lots = data.lots.filter((lot) => lot.onHand > 0);
  const useLot = async () => {
    try {
      await moveSupply({ lotId, kind: "use", quantity: Number(quantity), reason });
      setError("");
      onChanged("Use saved.");
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the use."));
    }
  };
  return (
    <article className="panel">
      {canManage ? (
        <div className="supplies-inline-form">
          <label>
            Use from lot
            <select value={lotId} onChange={(event) => setLotId(event.target.value)}>
              <option value="">Pick a lot</option>
              {lots.map((lot) => (
                <option key={lot.id} value={lot.id}>
                  {lot.itemName} {lot.lotNumber} · {lot.locationId} ({lot.onHand})
                </option>
              ))}
            </select>
          </label>
          <label>
            Quantity
            <input type="number" min={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
          <label>
            Reason
            <input value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <button type="button" className="primary-button" disabled={!lotId} onClick={useLot}>
            Use
          </button>
        </div>
      ) : null}
      {error ? <p className="field-error">{error}</p> : null}
      <ModuleTable tableId="supplies-stock" columns={columns} rows={data.lots} rowKey={(row) => row.id} emptyText="No lots on hand yet." defaultSort={{ id: "item", direction: "asc" }} />
    </article>
  );
}

function ReceiveTab({
  items,
  places,
  canManage,
  onSaved,
}: {
  items: SupplyItem[];
  places: { kind: SupplyLocationKind; id: string; label: string }[];
  canManage: boolean;
  onSaved: () => void;
}) {
  const [itemId, setItemId] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [expiration, setExpiration] = useState("");
  const [place, setPlace] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  if (!canManage) return <p className="field-hint">You can view stock. Receiving needs supplies manage.</p>;
  const save = async () => {
    const picked = places.find((row) => `${row.kind}:${row.id}` === place);
    if (!picked) {
      setError("Pick a location.");
      return;
    }
    try {
      await receiveSupply({
        itemId,
        lotNumber,
        expiration,
        locationKind: picked.kind,
        locationId: picked.id,
        quantity: Number(quantity),
      });
      setError("");
      onSaved();
    } catch (saveError) {
      setError(errorText(saveError, "Could not receive the lot."));
    }
  };
  return (
    <article className="panel supplies-form">
      {error ? <p className="field-error">{error}</p> : null}
      <label>
        Item
        <select value={itemId} onChange={(event) => setItemId(event.target.value)}>
          <option value="">Pick an item</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Lot number
        <input value={lotNumber} onChange={(event) => setLotNumber(event.target.value)} />
      </label>
      <label>
        Expiration
        <input type="date" value={expiration} onChange={(event) => setExpiration(event.target.value)} />
      </label>
      <label>
        Location
        <select value={place} onChange={(event) => setPlace(event.target.value)}>
          <option value="">Pick a location</option>
          {places.map((row) => (
            <option key={`${row.kind}:${row.id}`} value={`${row.kind}:${row.id}`}>
              {row.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Quantity
        <input type="number" min={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
      </label>
      <button type="button" className="primary-button" disabled={!itemId} onClick={save}>
        Receive
      </button>
    </article>
  );
}

function CountTab({ lots, canManage, onSaved }: { lots: SupplyLot[]; canManage: boolean; onSaved: () => void }) {
  const [lotId, setLotId] = useState("");
  const [counted, setCounted] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const lot = useMemo(() => lots.find((row) => row.id === lotId), [lots, lotId]);
  if (!canManage) return <p className="field-hint">Counts need supplies manage.</p>;
  const save = async () => {
    try {
      await moveSupply({ lotId, kind: "adjust", counted: Number(counted), reason });
      setError("");
      onSaved();
    } catch (saveError) {
      setError(errorText(saveError, "Could not save the count."));
    }
  };
  return (
    <article className="panel supplies-form">
      {error ? <p className="field-error">{error}</p> : null}
      <label>
        Lot
        <select value={lotId} onChange={(event) => setLotId(event.target.value)}>
          <option value="">Pick a lot</option>
          {lots.map((row) => (
            <option key={row.id} value={row.id}>
              {row.itemName} {row.lotNumber} · {row.locationId} (on hand {row.onHand})
            </option>
          ))}
        </select>
      </label>
      {lot ? <p className="field-hint">On hand now: {lot.onHand}. The difference is saved as an adjust.</p> : null}
      <label>
        Counted quantity
        <input type="number" min={0} value={counted} onChange={(event) => setCounted(event.target.value)} />
      </label>
      <label>
        Reason
        <input value={reason} onChange={(event) => setReason(event.target.value)} />
      </label>
      <button type="button" className="primary-button" disabled={!lotId} onClick={save}>
        Save count
      </button>
    </article>
  );
}

function SettingsTab({ days, onSaved }: { days: number; onSaved: (days: number) => void }) {
  const [value, setValue] = useState(String(days));
  const [error, setError] = useState("");
  const save = async () => {
    try {
      const saved = await saveSupplySettings(Number(value));
      setError("");
      onSaved(saved.expirationWarningDays);
    } catch (saveError) {
      setError(errorText(saveError, "Could not save settings."));
    }
  };
  return (
    <article className="panel supplies-form">
      {error ? <p className="field-error">{error}</p> : null}
      <label>
        Expiration warning days
        <input type="number" min={0} max={365} value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <button type="button" className="primary-button" onClick={save}>
        Save settings
      </button>
    </article>
  );
}
