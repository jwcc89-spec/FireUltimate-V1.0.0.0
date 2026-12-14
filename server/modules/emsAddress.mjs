/**
 * Turns a CAD call address ("209 S Alma Ave, Kankakee") into the separate chart fields
 * (eScene.15 street, .17 city, .18 state, .19 ZIP, .21 county).
 * The text split is offline. ZIP and county come from the US Census geocoder (the same free public
 * service the call map uses); if it is slow or down, those two fields stay blank for the crew to fill.
 */
import { readFileSync } from "node:fs";
import { text } from "./moduleHelpers.mjs";

/** Two-letter state to the FIPS code NEMSIS uses (the states the chart's State pick list offers). */
export const STATE_FIPS = { IL: "17", IN: "18", IA: "19", MI: "26", MO: "29", WI: "55" };
/** Counties the chart's County pick list offers (every county in the six states; a code outside it would show as blank). */
export const KNOWN_COUNTY_FIPS = new Set(Object.keys(JSON.parse(readFileSync(new URL("../nemsis/counties.generated.json", import.meta.url), "utf8"))));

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

const STATE_FROM_FIPS = Object.fromEntries(Object.entries(STATE_FIPS).map(([code, fips]) => [fips, code]));

/**
 * Census match for one address: city, state FIPS, county FIPS, ZIP and coordinates. `found: false` when nothing matched
 * or the service did not answer. Never throws.
 */
export async function censusAddressMatch(address, fetchImpl = fetch) {
  const query = text(address, 300);
  if (query.length < 5) return { found: false };
  const url = new URL("https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress");
  url.searchParams.set("address", query);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("vintage", "Current_Current");
  url.searchParams.set("layers", "Counties");
  url.searchParams.set("format", "json");
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return { found: false };
    const match = (await response.json())?.result?.addressMatches?.[0];
    if (!match) return { found: false };
    const parts = match.addressComponents ?? {};
    const county = String(match.geographies?.Counties?.[0]?.GEOID ?? "");
    const stateCode = String(parts.state ?? "").toUpperCase();
    return {
      found: true,
      city: parts.city ? titleCase(String(parts.city)) : "",
      state: STATE_FIPS[stateCode] ?? (/^\d{5}$/.test(county) ? county.slice(0, 2) : ""),
      county: /^\d{5}$/.test(county) ? county : "",
      zip: /^\d{5}$/.test(String(parts.zip ?? "")) ? String(parts.zip) : "",
      lon: Number(match.coordinates?.x),
      lat: Number(match.coordinates?.y),
    };
  } catch {
    return { found: false };
  }
}

/** "209 S Alma Ave" + ZIP / city / state FIPS to one line the Census geocoder understands. */
export function addressLine({ street, city, state, zip }) {
  const stateCode = STATE_FROM_FIPS[text(state, 2)] ?? text(state, 2);
  return [text(street, 200), text(city, 100), [stateCode, text(zip, 10)].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

const METERS_PER_MILE = 1609.344;

/**
 * Driving miles between two addresses (scene to hospital): Census for the coordinates, then the public OSRM route service.
 * Returns "" when either address or the route cannot be found. Never throws.
 */
export async function drivingMiles(from, to, { geocode = censusAddressMatch, fetchImpl = fetch } = {}) {
  const [start, end] = await Promise.all([geocode(from), geocode(to)]);
  if (!start.found || !end.found || ![start.lon, start.lat, end.lon, end.lat].every(Number.isFinite)) return "";
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${end.lon},${end.lat}?overview=false`;
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return "";
    const meters = Number((await response.json())?.routes?.[0]?.distance);
    return Number.isFinite(meters) && meters > 0 ? (meters / METERS_PER_MILE).toFixed(1) : "";
  } catch {
    return "";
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
