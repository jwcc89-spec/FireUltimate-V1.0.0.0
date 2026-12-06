import { useMemo, useState, type ChangeEvent } from "react";
import { importPersonnel, joinName, type PersonnelImportResult, type PersonnelImportRow } from "../../api/personnel";
import { parseCsv, useEmsLevelOptions } from "./personnelForm";

const COLUMNS: { key: keyof PersonnelImportRow; header: string }[] = [
  { key: "username", header: "Username" },
  { key: "firstName", header: "First Name" },
  { key: "lastName", header: "Last Name" },
  { key: "userType", header: "User Type" },
  { key: "personnelId", header: "Personnel ID" },
  { key: "email", header: "Email" },
  { key: "phone", header: "Mobile Phone" },
  { key: "emsLevel", header: "EMS Level" },
  { key: "emsLicenseNumber", header: "EMS License Number" },
  { key: "emsLicenseExpiresOn", header: "License Expiration" },
];
const MAX_ROWS = 500;

const headerKey = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");
const HEADER_TO_KEY = new Map<string, keyof PersonnelImportRow>([
  ...COLUMNS.map((column) => [headerKey(column.header), column.key] as const),
  ["phone", "phone"],
  ["mobile", "phone"],
  ["emslicense", "emsLicenseNumber"],
  ["licensenumber", "emsLicenseNumber"],
  ["licenseexpires", "emsLicenseExpiresOn"],
  ["emslicenseexpiration", "emsLicenseExpiresOn"],
  ["first", "firstName"],
  ["last", "lastName"],
]);

/** 6/30/2027 -> 2027-06-30; YYYY-MM-DD stays; anything else is left for the server to refuse. */
function toDateOnly(value: string): string {
  const raw = value.trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  return us ? `${us[3]}-${us[1]!.padStart(2, "0")}-${us[2]!.padStart(2, "0")}` : raw;
}

interface PreviewRow {
  data: PersonnelImportRow;
  matchUsername: string;
}

export function PersonnelCsvImport({
  users,
  onUpdated,
  onNewRows,
}: {
  users: { username: string; name: string }[];
  onUpdated: () => void;
  onNewRows: (rows: PersonnelImportRow[]) => void;
}) {
  const levels = useEmsLevelOptions();
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [fileError, setFileError] = useState("");
  const [results, setResults] = useState<PersonnelImportResult[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const levelCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of levels) {
      map.set(option.value.toLowerCase(), option.value);
      map.set(option.label.toLowerCase(), option.value);
    }
    return map;
  }, [levels]);

  const downloadTemplate = () => {
    const blob = new Blob([`${COLUMNS.map((column) => column.header).join(",")}\n`], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "personnel-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setFileError("");
    setResults(null);
    setRows([]);
    if (!file) return;
    const cells = parseCsv(await file.text());
    if (cells.length < 2) {
      setFileError("The file needs a header row and at least one person.");
      return;
    }
    const keys = cells[0]!.map((header) => HEADER_TO_KEY.get(headerKey(header)));
    if (!keys.includes("username") && !(keys.includes("firstName") && keys.includes("lastName"))) {
      setFileError("Add a Username column, or First Name and Last Name columns. Download the template to see the headers.");
      return;
    }
    if (cells.length - 1 > MAX_ROWS) {
      setFileError(`Upload up to ${MAX_ROWS} people at a time.`);
      return;
    }
    const byUsername = new Map(users.map((user) => [user.username.trim().toLowerCase(), user.username]));
    const byName = new Map(users.map((user) => [user.name.trim().replace(/\s+/g, " ").toLowerCase(), user.username]));
    setRows(
      cells.slice(1).map((values) => {
        const data: PersonnelImportRow = {};
        keys.forEach((key, index) => {
          const value = (values[index] ?? "").trim();
          if (!key || !value) return;
          if (key === "emsLevel") data.emsLevel = levelCode.get(value.toLowerCase()) ?? value;
          else if (key === "emsLicenseExpiresOn") data.emsLicenseExpiresOn = toDateOnly(value);
          else data[key] = value;
        });
        const typedName = joinName(data.firstName ?? "", data.lastName ?? "").toLowerCase();
        const matchUsername = data.username
          ? byUsername.get(data.username.toLowerCase()) ?? ""
          : (typedName && byName.get(typedName)) || "";
        return { data, matchUsername };
      }),
    );
  };

  const updates = rows.filter((row) => row.matchUsername);
  const newPeople = rows.filter((row) => !row.matchUsername);

  const applyUpdates = async () => {
    setIsSaving(true);
    setFileError("");
    try {
      setResults(await importPersonnel(updates.map((row) => ({ ...row.data, username: row.matchUsername }))));
      onUpdated();
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "Could not import the file.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="panel" style={{ marginBottom: "0.75rem" }}>
      <div className="panel-header">
        <h3>Upload Personnel CSV</h3>
      </div>
      <div className="settings-form">
        <p className="field-hint">
          Rows whose Username matches an account update that person's details (blank cells keep what is saved). Rows
          without a matching account go to Multi-Add so you can create them; their details are saved after they are
          created.
        </p>
        <div className="department-editor-toolbar-actions">
          <button type="button" className="secondary-button compact-button" onClick={downloadTemplate}>
            Download Template
          </button>
          <label className="secondary-button compact-button">
            Choose CSV File
            <input type="file" accept=".csv,text/csv" hidden onChange={(event) => void readFile(event)} />
          </label>
        </div>
        {fileError ? <p className="auth-error">{fileError}</p> : null}
        {rows.length > 0 ? (
          <>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Mobile Phone</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const result = results?.find((entry) => entry.username === row.matchUsername);
                    return (
                      <tr key={`csv-row-${index}`}>
                        <td>{joinName(row.data.firstName ?? "", row.data.lastName ?? "") || "—"}</td>
                        <td>{row.data.username || row.matchUsername || "—"}</td>
                        <td>{row.data.email || "—"}</td>
                        <td>{row.data.phone || "—"}</td>
                        <td>
                          {result
                            ? `${result.status === "updated" ? "Updated" : result.status === "unchanged" ? "No changes" : "Not saved"}${result.message ? ` — ${result.message}` : ""}`
                            : row.matchUsername
                              ? `Update ${row.matchUsername}`
                              : "New person (Multi-Add)"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="department-editor-toolbar-actions">
              <button
                type="button"
                className="primary-button compact-button"
                disabled={updates.length === 0 || isSaving || results !== null}
                onClick={() => void applyUpdates()}
              >
                {isSaving ? "Saving..." : `Update ${updates.length} Existing`}
              </button>
              <button
                type="button"
                className="secondary-button compact-button"
                disabled={newPeople.length === 0}
                onClick={() => onNewRows(newPeople.map((row) => row.data))}
              >
                Send {newPeople.length} New to Multi-Add
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
