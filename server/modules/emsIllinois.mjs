/**
 * Illinois (IDPH) must-pass rules for the EMSDataSet export, from the IDPH 3.5.1 rules list
 * (docs/ems/illinois/IL_v3.5.1_State_Rules.pdf). Fatal rules reject the whole file.
 *
 * - Rules 1-3: dAgency.01 is on the IDPH agency list; dAgency.02 and eResponse.01 equal it.
 * - Rule 15: eResponse.13 is a 2-digit vehicle number, NT, or agency + vehicle (677301, 6773-01, 6773NT).
 * - Rules 199-201: every file configures the custom element "Illinois EMS System Number" and every
 *   record carries the department's 4-digit IDPH EMS System number (never the agency ID).
 */
import { readFileSync } from "node:fs";

const AGENCY_IDS = new Set(
  JSON.parse(readFileSync(new URL("../nemsis/illinois-agency-ids.json", import.meta.url), "utf8")).ids,
);

export const IL_VEHICLE_NUMBER = /^([0-9]{4}-?)?([0-9]{2}|[Nn][Tt])$/;
export const IL_SYSTEM_ELEMENT_ID = "IllinoisEMSSystemNumber";
const IL_SYSTEM_TITLE = "Illinois EMS System Number";
const IL_SYSTEM_DEFINITION = "The 4-digit IDPH EMS System number the agency operates under.";
const TEXT_TYPE = "9902009";
const RECURRENCE_NO = "9923001";
const USAGE_MANDATORY = "9903001";

export function isIllinois(settings) {
  const state = String(settings?.agencyState ?? "").trim().toUpperCase();
  return state === "IL" || state === "17";
}

/** The IDPH vehicle number set for the chart's unit on EMS Settings > Units, or the stored unit when none is set. */
export function vehicleNumberFor(unit, settings) {
  const value = String(unit ?? "").trim();
  if (!value) return "";
  const configured = (settings?.units ?? []).find((entry) => entry.unitId === value);
  return configured?.stateVehicleNumber || value;
}

/** eCustomConfiguration lines (inside Header, after DemographicGroup) for Illinois files. */
export function illinoisCustomConfigurationLines(indent) {
  const inner = `${indent}    `;
  return [
    `${indent}<eCustomConfiguration>`,
    `${indent}  <eCustomConfiguration.CustomGroup CustomElementID="${IL_SYSTEM_ELEMENT_ID}">`,
    `${inner}<eCustomConfiguration.01>${IL_SYSTEM_TITLE}</eCustomConfiguration.01>`,
    `${inner}<eCustomConfiguration.02>${IL_SYSTEM_DEFINITION}</eCustomConfiguration.02>`,
    `${inner}<eCustomConfiguration.03>${TEXT_TYPE}</eCustomConfiguration.03>`,
    `${inner}<eCustomConfiguration.04>${RECURRENCE_NO}</eCustomConfiguration.04>`,
    `${inner}<eCustomConfiguration.05>${USAGE_MANDATORY}</eCustomConfiguration.05>`,
    `${indent}  </eCustomConfiguration.CustomGroup>`,
    `${indent}</eCustomConfiguration>`,
  ];
}

/** eCustomResults rows for the record (empty when the department has no EMS System picked). */
export function illinoisCustomResults(settings) {
  const code = String(settings?.emsSystemCode ?? "");
  if (!/^\d{4}$/.test(code)) return [];
  return [{ "eCustomResults.01": code, "eCustomResults.02": IL_SYSTEM_ELEMENT_ID }];
}

const problem = (element, message) => ({ level: "error", source: "app", element, message, location: "" });

/** Messages for the Validate button: Illinois settings that would make IDPH reject or flag the file. */
export function illinoisProblems(payload, settings) {
  if (!isIllinois(settings)) return [];
  const issues = [];
  const agencyId = String(settings?.agencyStateId ?? "").trim();
  const agencyNumber = String(settings?.agencyNumber ?? "").trim();
  const systemCode = String(settings?.emsSystemCode ?? "");
  if (!AGENCY_IDS.has(agencyId)) {
    issues.push(
      problem(
        "dAgency.01",
        `Fatal (IDPH rejects the whole file): the IDPH Agency ID "${agencyId}" is not on the IDPH agency list. Fix it in EMS Settings > Agency.`,
      ),
    );
  }
  if (agencyNumber !== agencyId) {
    issues.push(
      problem("dAgency.02", "Fatal (IDPH rejects the whole file): the Agency Number must be the same as the IDPH Agency ID. Fix it in EMS Settings > Agency."),
    );
  }
  if (!/^\d{4}$/.test(systemCode)) {
    issues.push(problem("eCustomResults.01", "Fatal (IDPH rejects the whole file): no EMS System is picked. Pick it in EMS Settings > Agency."));
  } else if (systemCode === agencyId || systemCode === agencyNumber) {
    issues.push(problem("eCustomResults.01", "The EMS System number must not be the same as the IDPH Agency ID. Check EMS Settings > Agency."));
  }
  const unit = String(payload?.["eResponse.13"] ?? "").trim();
  const vehicle = vehicleNumberFor(unit, settings);
  if (unit && !IL_VEHICLE_NUMBER.test(vehicle)) {
    issues.push(
      problem(
        "eResponse.13",
        `Unit "${unit}" has no IDPH vehicle number (2 digits, NT, or agency + 2 digits such as ${agencyId || "6773"}01). Set it in EMS Settings > Units.`,
      ),
    );
  }
  return issues;
}
