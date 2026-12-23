import { useEffect, useMemo, useState } from "react";
import { createMaintenanceRecord, getMaintenanceTypes, getVendors, type MaintenanceType, type Vendor } from "../../api/maintenance";
import { useModuleLookups } from "../../moduleLookups";
import { NerisFlatSingleOptionSelect } from "../../NerisFlatSelects";
import {
  BULK_TEST_TYPES,
  bulkTestError,
  buildBulkTestRecords,
  defaultTestType,
  type BulkTestForm,
  type BulkTestItem,
  type BulkTestType,
} from "../assets/bulkTest";
import { errorText, toOptions, todayKey } from "./maintenanceUtils";

const CATEGORY_HINTS: Record<BulkTestType, RegExp> = {
  "Hose Service Test": /hose|1962/i,
  "SCBA Flow Test": /scba|flow|1852/i,
  "Hydrostatic Test": /hydro|cylinder/i,
};

function suggestedType(types: MaintenanceType[], testType: BulkTestType): string {
  const hint = CATEGORY_HINTS[testType];
  return types.find((type) => hint.test(`${type.name} ${type.nfpaStandard}`))?.id ?? "";
}

/** One test entry for many Equipment List items; saves one maintenance record per item. */
export function BulkTestDialog({
  items,
  typeFilter,
  onClose,
}: {
  items: BulkTestItem[];
  typeFilter?: string;
  onClose: (saved: boolean) => void;
}) {
  const lookups = useModuleLookups();
  const [types, setTypes] = useState<MaintenanceType[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [form, setForm] = useState<BulkTestForm>(() => ({
    testType: defaultTestType(typeFilter),
    typeId: "",
    testedOn: todayKey(),
    testedBy: "",
    vendorId: "",
    note: "",
  }));
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [partial, setPartial] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getMaintenanceTypes(), getVendors()])
      .then(([nextTypes, nextVendors]) => {
        if (!active) return;
        setTypes(nextTypes);
        setVendors(nextVendors);
        setForm((previous) => (previous.typeId ? previous : { ...previous, typeId: suggestedType(nextTypes, previous.testType) }));
      })
      .catch(() => {
        if (active) setError("Could not load categories and vendors.");
      });
    return () => {
      active = false;
    };
  }, []);

  const typeOptions = useMemo(
    () => types.map((type) => ({ value: type.id, label: type.nfpaStandard ? `${type.name} (NFPA ${type.nfpaStandard})` : type.name })),
    [types],
  );
  const vendorOptions = useMemo(() => vendors.map((vendor) => ({ value: vendor.id, label: vendor.name })), [vendors]);
  const personnelOptions = useMemo(() => toOptions(lookups.personnel), [lookups.personnel]);

  const toggleFailed = (id: string) =>
    setFailed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    const formError = bulkTestError(form, items);
    if (formError) return setError(formError);
    setSaving(true);
    setError("");
    const records = buildBulkTestRecords(form, items, failed);
    const problems: string[] = [];
    for (const [index, record] of records.entries()) {
      setProgress(`Saving ${index + 1} of ${records.length}...`);
      try {
        await createMaintenanceRecord(record);
      } catch (saveError) {
        problems.push(`${items[index].name}: ${errorText(saveError, "not saved")}`);
      }
    }
    setProgress("");
    if (problems.length === 0) return onClose(true);
    setPartial(true);
    setError(`${records.length - problems.length} of ${records.length} saved. Not saved: ${problems.join("; ")}. Close, then select only those items to try again.`);
  };

  return (
    <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label="Enter Test Results">
      <div className="schedule-notice maintenance-dialog">
        <h3>Enter Test Results ({items.length} items)</h3>
        <p className="field-hint">
          Each item gets its own maintenance record. Passed items are completed on the test date; failed items stay open and go Out of Service.
        </p>
        <fieldset className="maintenance-fieldset" disabled={saving}>
          <div className="department-edit-grid">
            <label>
              <span>Test<span className="required-mark"> *</span></span>
              <NerisFlatSingleOptionSelect
                inputId="bulk-test-type"
                usePortal
                value={form.testType}
                options={toOptions(BULK_TEST_TYPES)}
                onChange={(value) => {
                  const testType = (value || form.testType) as BulkTestType;
                  setForm({ ...form, testType, typeId: suggestedType(types, testType) || form.typeId });
                }}
              />
            </label>
            <label>
              Category
              <NerisFlatSingleOptionSelect
                inputId="bulk-test-category"
                usePortal
                allowClear
                value={form.typeId}
                options={typeOptions}
                placeholder="Maintenance category..."
                onChange={(value) => setForm({ ...form, typeId: value })}
              />
            </label>
            <label>
              <span>Test Date<span className="required-mark"> *</span></span>
              <input type="date" value={form.testedOn} onChange={(event) => setForm({ ...form, testedOn: event.target.value })} />
            </label>
            <label>
              Tested By
              <NerisFlatSingleOptionSelect
                inputId="bulk-test-by"
                usePortal
                allowClear
                value={form.testedBy}
                options={personnelOptions}
                placeholder="Select personnel..."
                onChange={(value) => setForm({ ...form, testedBy: value })}
              />
            </label>
            <label>
              Vendor
              <NerisFlatSingleOptionSelect
                inputId="bulk-test-vendor"
                usePortal
                allowClear
                value={form.vendorId}
                options={vendorOptions}
                placeholder="Select vendor..."
                onChange={(value) => setForm({ ...form, vendorId: value })}
              />
            </label>
            <label>
              Note
              <input type="text" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            </label>
          </div>
          <p className="field-hint">All items pass unless you mark them Failed below.</p>
          <table className="ems-settings-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Failed</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>
                    <input type="checkbox" aria-label={`${item.name} failed`} checked={failed.has(item.id)} onChange={() => toggleFailed(item.id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
        {progress ? <p className="field-hint">{progress}</p> : null}
        {error ? <p className="field-error">{error}</p> : null}
        <div className="header-actions">
          {partial ? (
            <button type="button" className="primary-button compact-button" onClick={() => onClose(true)}>
              Close
            </button>
          ) : (
            <>
              <button type="button" className="primary-button compact-button" disabled={saving} onClick={() => void save()}>
                {saving ? "Saving..." : `Save ${items.length} Results`}
              </button>
              <button type="button" className="secondary-button compact-button" disabled={saving} onClick={() => onClose(false)}>
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
