import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Flame, MapPin, Search, UserCheck } from "lucide-react";
import { getEmsRouteMiles, searchEmsPatients, type EmsPatientMatch, type EmsPayload } from "../../api/ems";
import { LOADED_MILES_KEY, TIME_INTERVALS, asText, intervalText, isPatientLookupKey, loadedMiles } from "../../ems/emsForm";
import { noDelaysChanges, noDelaysChecked } from "../../ems/noDelays";
import type { EmsFieldContext } from "./EmsFields";

export function TimesSummary({ payload }: { payload: EmsPayload }) {
  return (
    <div className="ems-summary-card ems-interval-grid">
      {TIME_INTERVALS.map((interval) => {
        const value = intervalText(payload, interval.from, interval.to);
        return (
          <div key={interval.label} className="ems-interval">
            <span>{interval.label}</span>
            <strong className={value ? undefined : "muted"}>{value || "--:--"}</strong>
          </div>
        );
      })}
    </div>
  );
}

const SCENE_ADDRESS = ["eScene.15", "eScene.17", "eScene.18", "eScene.19"];
const DESTINATION_ADDRESS = ["eDisposition.03", "eDisposition.04", "eDisposition.05", "eDisposition.07"];
const FIPS_TO_STATE: Record<string, string> = { "17": "IL", "18": "IN", "19": "IA", "26": "MI", "29": "MO", "55": "WI" };

function oneLine(payload: EmsPayload, [street, city, state, zip]: string[]): string {
  if (!asText(payload[street]).trim()) return "";
  const stateCode = FIPS_TO_STATE[asText(payload[state])] ?? asText(payload[state]);
  return [asText(payload[street]), asText(payload[city]), [stateCode, asText(payload[zip])].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

/**
 * Odometer miles, and Loaded Miles from the map: once the scene and destination addresses are both known and Loaded Miles is
 * blank, it asks the server once for the driving distance (scene to hospital only; never the patient's home address).
 */
export function MileageSummary({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const odometer = loadedMiles(payload);
  const from = oneLine(payload, SCENE_ADDRESS);
  const to = oneLine(payload, DESTINATION_ADDRESS);
  const pair = from && to ? `${from}|${to}` : "";
  const [status, setStatus] = useState("");
  const asked = useRef("");
  const blank = !asText(payload[LOADED_MILES_KEY]);

  const work = useCallback(async () => {
    if (!from || !to) return;
    setStatus("Working out miles from the map…");
    try {
      const result = await getEmsRouteMiles({ from, to });
      if (result.found) {
        patch({ [LOADED_MILES_KEY]: result.miles });
        setStatus("");
      } else setStatus("The map could not find a route. Enter Loaded Miles by hand.");
    } catch {
      setStatus("The map did not answer. Enter Loaded Miles by hand.");
    }
  }, [from, to, patch]);

  useEffect(() => {
    if (disabled || !pair || !blank || asked.current === pair) return;
    const timer = window.setTimeout(() => {
      asked.current = pair;
      void work();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [disabled, pair, blank, work]);

  return (
    <div className="ems-summary-card ems-summary-row">
      <div className="ems-interval-grid">
        <div className="ems-interval">
          <span>Odometer Miles</span>
          <strong className={odometer ? undefined : "muted"}>{odometer || "--"}</strong>
        </div>
      </div>
      <div className="ems-summary-actions">
        {status ? <small className="field-hint">{status}</small> : null}
        <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled || !pair} onClick={() => void work()}>
          <MapPin size={14} aria-hidden="true" /> {pair ? "Loaded Miles from Map" : "Needs scene and destination address"}
        </button>
      </div>
    </div>
  );
}

export function FireIncidentCard({ incidentId }: { incidentId: string }) {
  const navigate = useNavigate();
  if (!incidentId) {
    return (
      <div className="ems-summary-card ems-summary-row">
        <p className="field-hint">This ePCR isn't linked to an incident. Use Link Incident in the header to connect it.</p>
      </div>
    );
  }
  return (
    <div className="ems-summary-card ems-summary-row">
      <p>
        Linked to incident <strong>{incidentId}</strong>.
      </p>
      <div className="ems-summary-actions">
        <button
          type="button"
          className="secondary-button compact-button"
          onClick={() => navigate(`/incidents-mapping/incidents/${encodeURIComponent(incidentId)}`)}
        >
          Open Incident
        </button>
        <button
          type="button"
          className="secondary-button compact-button maintenance-icon-button"
          onClick={() => navigate(`/reporting/neris/${encodeURIComponent(incidentId)}`)}
        >
          <Flame size={14} aria-hidden="true" /> Open NERIS Report
        </button>
      </div>
    </div>
  );
}

const SCENE_TO_HOME: [string, string][] = [
  ["eScene.15", "ePatient.05"],
  ["eScene.17", "ePatient.06"],
  ["eScene.21", "ePatient.07"],
  ["eScene.18", "ePatient.08"],
  ["eScene.19", "ePatient.09"],
  ["eScene.22", "ePatient.10"],
];

export function CopySceneAddress({ context }: { context: EmsFieldContext }) {
  const { payload, disabled, patch } = context;
  const hasScene = SCENE_TO_HOME.some(([scene]) => asText(payload[scene]));
  return (
    <div className="ems-summary-card ems-summary-row">
      <p className="field-hint">Patient lives at the scene address?</p>
      <button
        type="button"
        className="secondary-button compact-button maintenance-icon-button"
        disabled={disabled || !hasScene}
        onClick={() => patch(Object.fromEntries(SCENE_TO_HOME.map(([scene, home]) => [home, payload[scene] ?? ""])))}
      >
        <MapPin size={14} aria-hidden="true" /> Same as Scene
      </button>
    </div>
  );
}

/** One box for "no delays at all": fills None/No Delay in each delay field in `keys` (those shown and applicable). */
export function NoDelaysToggle({ context, keys }: { context: EmsFieldContext; keys: string[] }) {
  const { payload, disabled, patch } = context;
  const checked = noDelaysChecked(payload, keys);
  return (
    <div className="ems-summary-card ems-summary-row">
      <label className="ems-uto-option">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled || keys.length === 0}
          onChange={() => patch(noDelaysChanges(payload, keys, !checked))}
        />
        No delays
      </label>
      <p className="field-hint">Sets None/No Delay in every delay below. Picking a real delay turns this off.</p>
    </div>
  );
}

/** Finds this patient on earlier EHRs in this department (last name + date of birth) and copies demographics. */
export function PatientLookupCard({ context, reportId }: { context: EmsFieldContext; reportId: string }) {
  const { payload, disabled, patch } = context;
  const lastName = asText(payload["ePatient.02"]).trim();
  const firstName = asText(payload["ePatient.03"]).trim();
  const dob = asText(payload["ePatient.17"]);
  const [matches, setMatches] = useState<EmsPatientMatch[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const ready = lastName.length >= 2 && Boolean(dob);

  const search = async () => {
    setSearching(true);
    setError("");
    try {
      setMatches(await searchEmsPatients({ lastName, firstName, dob, exclude: reportId }));
    } catch (searchError) {
      setError(searchError instanceof Error ? searchError.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  };

  const use = (match: EmsPatientMatch) => {
    const overwrites = Object.keys(match.demographics).some(
      (key) => isPatientLookupKey(key) && asText(payload[key]) && JSON.stringify(payload[key]) !== JSON.stringify(match.demographics[key]),
    );
    if (overwrites && !window.confirm("Replace the demographics and history already on this ePCR with the earlier record?")) return;
    patch({ ...match.demographics });
    setMatches(null);
  };

  return (
    <div className="ems-summary-card ems-lookup">
      <div className="ems-summary-row">
        <div>
          <strong>Find Patient Record</strong>
          <p className="field-hint">Enter the last name and date of birth below, then search earlier ePCRs to fill in demographics and history.</p>
        </div>
        <button
          type="button"
          className="primary-button compact-button maintenance-icon-button"
          disabled={disabled || !ready || searching}
          onClick={() => void search()}
        >
          <Search size={14} aria-hidden="true" /> {searching ? "Searching…" : "Search"}
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
      {matches && matches.length === 0 ? <p className="field-hint">No earlier ePCR matches this name and date of birth.</p> : null}
      {matches && matches.length > 0 ? (
        <ul className="ems-lookup-results">
          {matches.map((match) => (
            <li key={match.reportId}>
              <div>
                <strong>
                  {asText(match.demographics["ePatient.02"])}, {asText(match.demographics["ePatient.03"])}
                </strong>
                <span>
                  DOB {asText(match.demographics["ePatient.17"])} · ePCR {match.reportNumber}
                  {match.serviceDate ? ` · ${match.serviceDate.slice(0, 10)}` : ""}
                </span>
                <span>{[asText(match.demographics["ePatient.05"]), asText(match.demographics["ePatient.06"])].filter(Boolean).join(", ")}</span>
              </div>
              <button type="button" className="secondary-button compact-button maintenance-icon-button" disabled={disabled} onClick={() => use(match)}>
                <UserCheck size={14} aria-hidden="true" /> Use This Record
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
