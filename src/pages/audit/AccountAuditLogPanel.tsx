import { useEffect, useMemo, useState } from "react";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";

interface AccountAuditRow {
  id: string;
  actorUsername: string;
  action: string;
  targetUsername: string;
  detail: string;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  create: "Account created",
  update: "Account changed",
  delete: "Account deleted",
  "reset-password": "Password reset",
  "set-pin": "Signing PIN set",
  "reset-pin": "Signing PIN reset",
  "pin-locked": "Signing PIN locked",
  personnel: "Personnel details",
};

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Admin Functions > Audit Logs > Account Audit Log: the last 500 account and personnel changes. */
export function AccountAuditLogPanel() {
  const [rows, setRows] = useState<AccountAuditRow[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/account-audit?limit=500")
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { entries?: AccountAuditRow[]; message?: string } | null;
        if (!response.ok) throw new Error(body?.message || "Could not load the account log.");
        if (active) setRows(body?.entries ?? []);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load the account log.");
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!rows || !needle) return rows ?? [];
    return rows.filter((row) =>
      [row.actorUsername, row.targetUsername, row.detail, ACTION_LABELS[row.action] ?? row.action]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [rows, search]);

  const columns: ModuleTableColumn<AccountAuditRow>[] = [
    { id: "when", label: "Date / Time (CT)", width: 170, render: (row) => formatWhen(row.createdAt), value: (row) => row.createdAt },
    { id: "by", label: "Changed By", width: 140, render: (row) => row.actorUsername || "—", value: (row) => row.actorUsername },
    { id: "action", label: "Type", width: 160, render: (row) => ACTION_LABELS[row.action] ?? row.action, value: (row) => row.action },
    { id: "account", label: "Account", width: 140, render: (row) => row.targetUsername || "—", value: (row) => row.targetUsername },
    { id: "detail", label: "Details", width: 380, render: (row) => row.detail || "—", value: (row) => row.detail },
  ];

  return (
    <article className="panel">
      <div className="panel-header">
        <h2>Account Audit Log</h2>
      </div>
      <p className="field-hint">
        Sign-in account and personnel detail changes. Personnel entries name the fields that changed, never the values.
      </p>
      {error ? <p className="field-error">{error}</p> : null}
      {rows === null && !error ? <p className="field-hint">Loading…</p> : null}
      {rows ? (
        <ModuleTable
          tableId="account-audit-log"
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          emptyText={search ? "No entries match the search." : "No account changes recorded yet."}
          defaultSort={{ id: "when", direction: "desc" }}
          toolbarStart={
            <input
              type="search"
              className="fu-search-input"
              placeholder="Search by name, account or details"
              aria-label="Search the account log"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          }
        />
      ) : null}
    </article>
  );
}
