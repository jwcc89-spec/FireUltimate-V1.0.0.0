/**
 * Turns a CAD call address ("209 S Alma Ave, Kankakee") into the separate chart fields
 * (eScene.15 street, .17 city, .18 state, .19 ZIP, .21 county).
 * The text split is offline. ZIP and county come from the US Census geocoder (the same free public
 * service the call map uses); if it is slow or down, those two fields stay blank for the crew to fill.
 */
import { text } from "./moduleHelpers.mjs";

/** Two-letter state to the FIPS code NEMSIS uses (the states the chart's State pick list offers). */
export const STATE_FIPS = { IL: "17", IN: "18", IA: "19", MI: "26", MO: "29", WI: "55" };
/** Counties the chart's County pick list offers (a code outside this list would show as blank). */
export const KNOWN_COUNTY_FIPS = new Set(["17091", "17075", "17197", "17063", "17053", "17105", "17031", "18089", "18111"]);

function titleCase(value) {
  return value === value.toUpperCase() ? value.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) : value;
}

/** "209 S Alma Ave, Kankakee, IL 60901" to { street, city, state, zip }. Missing parts are "". */
export function splitIncidentAddress(address) {
  const parts = text(address, 300)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const result = { street: parts[0] ?? "", city: "", state: "", zip: "" };
  const rest = parts.slice(1);
  const last = rest.at(-1) ?? "";
  const stateZip = last.match(/^([A-Za-z]{2})?\s*(\d{5})(?:-\d{4})?$/);
  const stateOnly = last.match(/^[A-Za-z]{2}$/);
  if (stateZip && (stateZip[1] || /^\d/.test(last))) {
    result.state = (stateZip[1] ?? "").toUpperCase();
    result.zip = stateZip[2];
    rest.pop();
  } else if (stateOnly && rest.length > 1) {
    result.state = last.toUpperCase();
    rest.pop();
  }
  if (rest.length > 0) result.city = titleCase(rest[0]);
  return result;
}

/** The chart fields for a call address. `defaults.state` ("IL") fills a missing state. Empty parts are left out. */
export function sceneFieldsFromAddress(address, defaults = {}) {
  const parts = splitIncidentAddress(address);
  const state = STATE_FIPS[parts.state || text(defaults.state, 2).toUpperCase()] ?? "";
  return Object.fromEntries(
    Object.entries({
      "eScene.15": parts.street,
      "eScene.17": parts.city,
      "eScene.18": state,
      "eScene.19": parts.zip,
    }).filter(([, value]) => value !== ""),
  );
}

/** Census lookup of ZIP and county for a call address. Returns {} when nothing is found. Never throws. */
export async function censusAddressDetails(address, fetchImpl = fetch) {
  const query = text(address, 300);
  if (query.length < 5) return {};
  const url = new URL("https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress");
  url.searchParams.set("address", query);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("vintage", "Current_Current");
  url.searchParams.set("layers", "Counties");
  url.searchParams.set("format", "json");
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return {};
    const json = await response.json();
    const match = json?.result?.addressMatches?.[0];
    const county = String(match?.geographies?.Counties?.[0]?.GEOID ?? "");
    const zip = String(match?.addressComponents?.zip ?? "");
    return {
      ...(/^\d{5}$/.test(zip) ? { zip } : {}),
      ...(/^\d{5}$/.test(county) ? { county } : {}),
    };
  } catch {
    return {};
  }
}

/**
 * Fields a new or newly linked EHR takes from the call address: the offline split, then ZIP and county from Census
 * when the address did not say. `lookup` is injectable so tests do not call the network.
 */
export async function sceneFieldsWithLookup(address, defaults, lookup = censusAddressDetails) {
  const fields = sceneFieldsFromAddress(address, defaults);
  if (!fields["eScene.15"]) return fields;
  const needsZip = !fields["eScene.19"];
  const stateCode = splitIncidentAddress(address).state || text(defaults?.state, 2).toUpperCase();
  const query = [fields["eScene.15"], fields["eScene.17"], stateCode].filter(Boolean).join(", ");
  const found = await lookup(query);
  if (needsZip && found.zip) fields["eScene.19"] = found.zip;
  if (found.county && KNOWN_COUNTY_FIPS.has(found.county)) {
    fields["eScene.21"] = found.county;
    fields["eScene.18"] ||= found.county.slice(0, 2);
  }
  return fields;
}
