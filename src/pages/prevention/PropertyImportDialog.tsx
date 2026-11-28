import { useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import { importProperties, type ImportExistingMode, type ImportResult, type ImportRowResult } from "../../api/prevention";
import { useDialogSave } from "../maintenance/useDialogSave";
import { rowsFromCsv, templateCsv } from "./propertyCsv";

const MAX_ROWS = 1000;

const EXISTING_CHOICES: { id: ImportExistingMode; label: string }[] = [
  { id: "fill", label: "Fill in blank fields on the existing property (recommended)" },
  { id: "skip", label: "Skip them" },
  { id: "add", label: "Add them again as new properties" },
];

function rowResult(row: ImportRowResult, mode: ImportExistingMode): string {
  if (!row.ok) return row.error;
  if (row.duplicate === "existing") {
    if (mode === "skip") return "Already exists, skipped";
    if (mode === "add") return "Already exists, will be added again";
    return row.fills.length > 0 ? `Already exists, will fill: ${row.fills.join(", ")}` : "Already exists, nothing blank to fill";
  }
  if (row.duplicate === "file") return mode === "add" ? "Repeated in this file, will be added again" : "Repeated in this file, skipped";
  return "Ready";
}

function downloadTemplate() {
  const blob = new Blob([templateCsv()], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "properties-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

/** Import properties from a CSV: download the template, pick a file, preview every row, then save. */
export function PropertyImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [unknownHeaders, setUnknownHeaders] = useState<string[]>([]);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [mode, setMode] = useState<ImportExistingMode>("fill");
  const [fileError, setFileError] = useState("");
  const { saving, error, run } = useDialogSave();

  const check = (nextRows: Record<string, string>[]) =>
    void run(async () => {
      setPreview(await importProperties(nextRows, false, "fill"));
    }, "Could not check the file.");

  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPreview(null);
    setFileName(file.name);
    const parsed = rowsFromCsv(await file.text());
    setUnknownHeaders(parsed.unknownHeaders);
    if (parsed.rows.length === 0) {
      setRows([]);
      setFileError("No rows were found. The first row must be the column headers.");
      return;
    }
    if (parsed.rows.length > MAX_ROWS) {
      setRows([]);
      setFileError(`This file has ${parsed.rows.length} rows. Import at most ${MAX_ROWS} at a time.`);
      return;
    }
    setFileError("");
    setRows(parsed.rows);
    check(parsed.rows);
  };

  const commit = () =>
    void run(async () => {
      const result = await importProperties(rows, true, mode);
      onImported(result);
    }, "Could not import the properties.");

  const errors = preview?.rows.filter((row) => !row.ok).length ?? 0;
  const duplicates = preview?.rows.filter((row) => row.ok && row.duplicate === "existing").length ?? 0;
  const ready = preview ? preview.rows.filter((row) => row.ok && (mode === "add" || !row.duplicate)).length : 0;
  const fills = mode === "fill" && preview ? preview.rows.filter((row) => row.ok && row.duplicate === "existing" && row.fills.length > 0).length : 0;
  const actionable = ready + fills;

  return (
    <div className="schedule-notice-backdrop" role="dialog" aria-modal="true" aria-label="Import properties">
      <div className="schedule-notice maintenance-dialog property-import-dialog">
        <h3>Import Properties</h3>
        <p className="field-hint">
          Download the template, fill in one property per row (only Address is required), save it as CSV, then choose the file. Owner
          columns add a primary Owner contact.
        </p>
        <div className="header-actions">
          <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={downloadTemplate}>
            <Download size={14} aria-hidden="true" /> Download Template
          </button>
          <label className="secondary-button compact-button maintenance-icon-button property-import-file">
            <Upload size={14} aria-hidden="true" /> {fileName ? "Choose Another File" : "Choose CSV File"}
            <input type="file" accept=".csv,text/csv" onChange={(event) => void pickFile(event)} />
          </label>
          {fileName ? <span className="field-hint">{fileName}</span> : null}
        </div>
        {fileError ? <p className="field-error">{fileError}</p> : null}
        {unknownHeaders.length > 0 ? (
          <p className="field-hint">These columns were not recognized and will be skipped: {unknownHeaders.join(", ")}.</p>
        ) : null}

        {preview ? (
          <>
            <div className="property-tags">
              <span className="tone tone-neutral">{preview.rows.length} rows</span>
              <span className="tone tone-neutral">{ready} ready to add</span>
              {duplicates > 0 ? <span className="tone tone-warning">{duplicates} already exist</span> : null}
              {fills > 0 ? <span className="tone tone-neutral">{fills} will get blank fields filled</span> : null}
              {errors > 0 ? <span className="tone tone-critical">{errors} with errors</span> : null}
            </div>
            {duplicates > 0 ? (
              <fieldset className="property-import-mode">
                <legend>Addresses that already exist</legend>
                {EXISTING_CHOICES.map((choice) => (
                  <label key={choice.id} className="property-import-skip">
                    <input type="radio" name="import-existing" checked={mode === choice.id} onChange={() => setMode(choice.id)} />
                    {choice.label}
                  </label>
                ))}
              </fieldset>
            ) : null}
            <div className="property-import-preview">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Address</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((row) => (
                    <tr key={row.index} className={row.ok ? "" : "property-import-error"}>
                      <td>{row.index + 2}</td>
                      <td>{row.address || "—"}</td>
                      <td>{rowResult(row, mode)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="field-hint">Rows with errors are never imported. Row numbers match the spreadsheet (row 1 is the headers).</p>
          </>
        ) : null}

        {error ? <p className="field-error">{error}</p> : null}
        <div className="header-actions">
          <button type="button" className="primary-button compact-button" disabled={saving || !preview || actionable === 0} onClick={commit}>
            {saving
              ? "Working..."
              : fills > 0
                ? `Add ${ready}, Update ${fills}`
                : `Import ${ready} ${ready === 1 ? "Property" : "Properties"}`}
          </button>
          <button type="button" className="secondary-button compact-button" disabled={saving} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
