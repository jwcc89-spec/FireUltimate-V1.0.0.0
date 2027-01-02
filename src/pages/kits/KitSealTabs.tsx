import { useEffect, useMemo, useState } from "react";
import { Download, History, PackageOpen } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { ControlledEvent } from "../../api/controlled";
import { EXPIRATION_TEXT, getKitHistory, getKitSeals, type KitExpiration, type KitSealOverview, type SealedKitSummary } from "../../api/kitSeals";
import { ModuleTable, type ModuleTableColumn } from "../../components/ModuleTable";
import { TagSwatch } from "../controlled/controlledFields";
import { downloadCsv, tagText } from "../controlled/controlledUtils";
import { errorText, formatDateKey, formatTimestamp24 } from "../maintenance/maintenanceUtils";
import { KitResealScreen } from "./KitResealScreen";

function useKitSeals(reloadKey: number) {
  const [data, setData] = useState<KitSealOverview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getKitSeals()
      .then((next) => {
        setData(next);
        setError("");
      })
      .catch((loadError) => setError(errorText(loadError, "Could not load kit seals.")));
  }, [reloadKey]);
  return { data, error };
}

function foundSealText(event: ControlledEvent) {
  if (!event.foundTag) return "—";
  return event.foundTag.missing ? "Missing or broken" : tagText(event.foundTag);
}

/** One kit's Open and Reseal history, newest first. */
function KitHistory({ kit, onBack }: { kit: SealedKitSummary; onBack: () => void }) {
  const [rows, setRows] = useState<ControlledEvent[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getKitHistory(kit.id)
      .then(setRows)
      .catch((loadError) => setError(errorText(loadError, "Could not load the history.")));
  }, [kit.id]);
  const reseals = (rows ?? []).filter((row) => row.eventType === "reseal");
  return (
    <section className="page-section controlled-screen">
      <header className="page-header">
        <div>
          <h1>{kit.name} Reseal History</h1>
          <p>Every Open and Reseal, newest first. Drug box counts and moves are also in Controlled Substances &gt; Event Log.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-button" onClick={onBack}>
            Back
          </button>
        </div>
      </header>
      {error ? <p className="field-error">{error}</p> : null}
      {!rows && !error ? <p className="field-hint">Loading...</p> : null}
      {rows && reseals.length === 0 ? <p className="field-hint">No reseals yet.</p> : null}
      {reseals.map((event) => (
        <article key={event.id} className={`panel kit-history-entry ${event.flagged ? "is-flagged" : ""}`}>
          <h3>
            {event.eventNumber} · {formatTimestamp24(event.occurredAt)}
            {event.flagged ? <span className="tone tone-critical"> Flagged</span> : null}
          </h3>
          <p>
            <strong>Why opened:</strong> {event.openReason || "—"}
            {event.incidentNumber ? ` · Incident ${event.incidentNumber}` : ""}
          </p>
          <p>
            <strong>Seal found:</strong> {foundSealText(event)} · <strong>New seal:</strong> <TagSwatch color={event.tagColor} />{" "}
            {tagText({ color: event.tagColor, number: event.tagNumber })}
          </p>
          {event.contents.length > 0 ? (
            <ul className="kit-history-contents">
              {event.contents.map((item) => (
                <li key={item.id}>
                  {item.label}: used {item.used}, count {item.counted} of {item.par}
                  {item.expiresOn ? `, expires ${formatDateKey(item.expiresOn)}` : ""}
                  {item.flags.length > 0 ? <span className="tone tone-warning"> {item.flags.join(", ")}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {event.lines.some((line) => line.quantity !== 0 || line.counted !== null) ? (
            <ul className="kit-history-contents">
              {event.lines.map((line, index) => (
                <li key={`${line.drugId}-${index}`}>
                  {line.drugName}
                  {line.lotNumber ? ` lot ${line.lotNumber}` : ""}:{" "}
                  {line.counted !== null ? `counted ${line.counted}, expected ${line.expected}` : `${line.quantity > 0 ? "+" : ""}${line.quantity}`}
                </li>
              ))}
            </ul>
          ) : null}
          {event.problems.length > 0 ? (
            <p className="tone tone-critical">
              {event.problems.join("; ")}
            </p>
          ) : null}
          {event.explanations.map((entry) => (
            <p key={entry.userId} className="field-hint">
              {entry.signerName}: {entry.text}
            </p>
          ))}
          <p className="field-hint">Signed by {event.signatures.map((signature) => signature.signerName).join(" and ")}</p>
          {event.notes ? <p className="field-hint">Notes: {event.notes}</p> : null}
        </article>
      ))}
    </section>
  );
}

/** Kits set to Tag seal: when each was last sealed, what expires next. Reseal runs only on E-Checks > Kit Seals. */
export function KitSealsTab({ canReseal, resealHere = false }: { canReseal: boolean; resealHere?: boolean }) {
  const [reloadKey, setReloadKey] = useState(0);
  const { data, error } = useKitSeals(reloadKey);
  const [resealKitId, setResealKitId] = useState<string | null>(null);
  const [historyKit, setHistoryKit] = useState<SealedKitSummary | null>(null);
  const [message, setMessage] = useState("");

  if (resealHere && resealKitId) {
    return (
      <KitResealScreen
        kitId={resealKitId}
        onClose={(done) => {
          setResealKitId(null);
          if (done) {
            setMessage(done);
            setReloadKey((key) => key + 1);
          }
        }}
      />
    );
  }
  if (historyKit) return <KitHistory kit={historyKit} onBack={() => setHistoryKit(null)} />;

  const sealed = (data?.kits ?? []).filter((kit) => kit.seal === "tag");
  const columns: ModuleTableColumn<SealedKitSummary>[] = [
    { id: "name", label: "Kit", width: 200, value: (row) => row.name, render: (row) => <strong>{row.name}</strong> },
    { id: "location", label: "Location", width: 130, value: (row) => row.locationRef, render: (row) => row.locationRef || "—" },
    {
      id: "signers",
      label: "Signers",
      width: 110,
      value: (row) => row.signers,
      render: (row) => (row.drugBox ? "2 (drug box)" : String(row.signers)),
    },
    {
      id: "sealed",
      label: "Last Sealed",
      width: 170,
      value: (row) => row.lastSealedAt ?? "",
      render: (row) => (row.lastSealedAt ? `${formatTimestamp24(row.lastSealedAt)} · ${row.lastSealEvent}` : "Not sealed yet"),
    },
    {
      id: "next",
      label: "Next Expiration",
      width: 220,
      value: (row) => row.nextExpiration?.expiresOn ?? "",
      render: (row) =>
        row.nextExpiration ? (
          <span className={EXPIRATION_TEXT[row.nextExpiration.status].tone}>
            {row.nextExpiration.label} · {formatDateKey(row.nextExpiration.expiresOn)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "actions",
      label: "",
      width: 250,
      value: () => "",
      render: (row) => (
        <span className="kit-seal-actions">
          {resealHere && canReseal ? (
            <button type="button" className="secondary-button compact-button" onClick={() => setResealKitId(row.id)}>
              <PackageOpen size={14} aria-hidden="true" /> Open and Reseal
            </button>
          ) : (
            <Link className="secondary-button compact-button" to={`/e-checks/kit-seals?kit=${encodeURIComponent(row.id)}`}>
              Reseal in E-Checks
            </Link>
          )}
          <button type="button" className="secondary-button compact-button" onClick={() => setHistoryKit(row)}>
            <History size={14} aria-hidden="true" /> History
          </button>
        </span>
      ),
    },
  ];

  return (
    <article className="panel">
      <p className="field-hint">
        Kits set to Tag seal are not opened on the daily rig check; the crew types the seal they see. Open and Reseal is done in E-Checks &gt; Kit Seals. This list is the seal history. Set a
        kit to Tag seal by clicking it on the Kits tab.
      </p>
      {message ? <p className="tone tone-positive controlled-match">{message}</p> : null}
      {error ? <p className="field-error">{error}</p> : null}
      {!data && !error ? <p className="field-hint">Loading...</p> : null}
      {data ? (
        <ModuleTable
          tableId="kit-seals"
          columns={columns}
          rows={sealed}
          rowKey={(row) => row.id}
          emptyText="No kits are set to Tag seal yet."
          defaultSort={{ id: "name", direction: "asc" }}
        />
      ) : null}
    </article>
  );
}

/** Every known kit expiration, soonest first, with the department's warning window. */
export function KitExpirationsTab() {
  const { data, error } = useKitSeals(0);
  const location = useLocation();
  const linkedKit = new URLSearchParams(location.search).get("kit") ?? "";
  const [show, setShow] = useState<"attention" | "all">("attention");
  // An alert link (?kit=) picks the kit; picking another kit here lasts until the next link.
  const [picked, setPicked] = useState({ link: linkedKit, kitId: linkedKit });
  const kitFilter = picked.link === linkedKit ? picked.kitId : linkedKit;
  const setKitFilter = (kitId: string) => setPicked({ link: linkedKit, kitId });

  const kits = useMemo(() => [...new Map((data?.expirations ?? []).map((row) => [row.kitId, row.kitName])).entries()], [data]);
  const rows = (data?.expirations ?? []).filter(
    (row) => (show === "all" || row.status !== "ok") && (!kitFilter || row.kitId === kitFilter),
  );
  const columns: ModuleTableColumn<KitExpiration>[] = [
    { id: "kit", label: "Kit", width: 180, value: (row) => row.kitName, render: (row) => <strong>{row.kitName}</strong> },
    { id: "location", label: "Location", width: 120, value: (row) => row.locationRef, render: (row) => row.locationRef || "—" },
    { id: "item", label: "Item", width: 260, value: (row) => row.label, render: (row) => row.label },
    { id: "expires", label: "Expires", width: 120, value: (row) => row.expiresOn || "9999", render: (row) => (row.expiresOn ? formatDateKey(row.expiresOn) : "—") },
    {
      id: "status",
      label: "Status",
      width: 140,
      value: (row) => row.status,
      render: (row) => <span className={EXPIRATION_TEXT[row.status].tone}>{EXPIRATION_TEXT[row.status].label}</span>,
    },
    { id: "type", label: "Type", width: 120, value: (row) => (row.controlled ? "Controlled" : "Kit item"), render: (row) => (row.controlled ? "Controlled" : "Kit item") },
  ];

  return (
    <article className="panel">
      <p className="field-hint">
        Dates come from each kit's latest Open and Reseal or rig check, plus controlled lots in drug boxes. Items expiring within {data?.warningDays ?? "…"} days
        are flagged and the people set up for the Kit item expiring alert are told. Change the days in Controlled Substances &gt; Setup.
      </p>
      <div className="kit-expiration-filters">
        <select aria-label="Which items" value={show} onChange={(event) => setShow(event.target.value as "attention" | "all")}>
          <option value="attention">Needs attention</option>
          <option value="all">All items</option>
        </select>
        <select aria-label="Kit" value={kitFilter} onChange={(event) => setKitFilter(event.target.value)}>
          <option value="">All kits</option>
          {kits.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="secondary-button compact-button"
          disabled={rows.length === 0}
          onClick={() =>
            downloadCsv(
              "kit-expirations.csv",
              ["Kit", "Location", "Item", "Expires", "Status", "Type"],
              rows.map((row) => [row.kitName, row.locationRef, row.label, row.expiresOn, EXPIRATION_TEXT[row.status].label, row.controlled ? "Controlled" : "Kit item"]),
            )
          }
        >
          <Download size={14} aria-hidden="true" /> Export CSV
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {!data && !error ? <p className="field-hint">Loading...</p> : null}
      {data ? (
        <ModuleTable
          tableId="kit-expirations"
          columns={columns}
          rows={rows}
          rowKey={(row) => `${row.kitId}-${row.itemId}`}
          emptyText={show === "attention" ? "Nothing is expired or expiring soon." : "No kit items with expiration dates yet."}
          defaultSort={{ id: "expires", direction: "asc" }}
        />
      ) : null}
    </article>
  );
}
