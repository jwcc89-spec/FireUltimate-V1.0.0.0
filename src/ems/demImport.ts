/**
 * Step 4.1b: fills Demographics entries from data the department already keeps, so nobody types it twice.
 * Only fields that already exist are used. Nothing here writes to Apparatus, Personnel or the destination list.
 *
 * - Vehicles   <- Apparatus (Department Details) + the Units tab (IDPH vehicle number, call sign)
 * - Stations   <- Stations (Department Details): name, address, city, state
 * - Personnel  <- members with an EMS level in Personnel Management: name, member ID, EMS level, license number and expiration
 *                 (phone and email stay out: they are optional in DEM)
 * - Facilities <- the EMS Destinations pick list: name and IDPH facility code
 */
import type { EmsAgencySettings, EmsListItem } from "../api/ems";
import type { PersonnelDetails } from "../api/personnel";
import type { ApparatusLookup, StationLookup } from "../moduleLookups";
import { emptyInstance, type DemInstance } from "./demModel";

export const STATE_FIPS: Record<string, string> = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10", DC: "11", FL: "12", GA: "13", HI: "15",
  ID: "16", IL: "17", IN: "18", IA: "19", KS: "20", KY: "21", LA: "22", ME: "23", MD: "24", MA: "25", MI: "26", MN: "27",
  MS: "28", MO: "29", MT: "30", NE: "31", NV: "32", NH: "33", NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38", OH: "39",
  OK: "40", OR: "41", PA: "42", RI: "44", SC: "45", SD: "46", TN: "47", TX: "48", UT: "49", VT: "50", VA: "51", WA: "53",
  WV: "54", WI: "55", WY: "56",
};

export interface DemImporter {
  /** Group the entries go into (a key of the section's `g`). */
  groupName: string;
  /** What the button says: "Import from Apparatus". */
  source: string;
  /** Candidate entries; `key` identifies one so it is never added twice. */
  entries: { key: string; label: string; instance: DemInstance }[];
  /** Reads the key back from an entry that is already saved. */
  keyOf: (instance: DemInstance) => string;
}

const norm = (value: string) => value.trim().toLowerCase();
const first = (instance: DemInstance, id: string) => {
  const raw = instance.v[id];
  return String(Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? ""));
};

function entry(values: Record<string, string>, groups: Record<string, DemInstance[]> = {}): DemInstance {
  const instance = emptyInstance();
  for (const [id, value] of Object.entries(values)) if (value) instance.v[id] = value;
  instance.g = groups;
  return instance;
}

/** NEMSIS Vehicle Type from the NERIS unit type text. "" when it is not clear. */
export function vehicleTypeCode(unitType: string): string {
  const type = unitType.toLowerCase();
  if (/ambulance|medic|\bals\b|\bbls\b/.test(type) && !/engine|truck|ladder|squad/.test(type)) return "1404001";
  if (/engine|truck|ladder|quint|tower|pumper|tanker|tender|brush|wildland|aerial/.test(type)) return "1404007";
  if (/rescue|squad/.test(type)) return "1404019";
  if (/boat|water|marine/.test(type)) return "1404025";
  if (/helicopter|rotor|air_?medical/.test(type)) return "1404021";
  if (/atv|utv/.test(type)) return "1404003";
  if (/chief|command|staff|suv|pickup|utility|car|response/.test(type)) return "1404017";
  return "";
}

export function vehicleImporter(apparatus: ApparatusLookup[], units: EmsAgencySettings["units"]): DemImporter {
  return {
    groupName: "dVehicle.VehicleGroup",
    source: "Apparatus",
    keyOf: (instance) => norm(first(instance, "dVehicle.03") || first(instance, "dVehicle.01")),
    entries: apparatus.map((unit) => {
      const saved = units.find((candidate) => candidate.unitId === unit.unitId);
      const callSign = saved?.callSign || unit.unitId;
      return {
        key: norm(callSign),
        label: `${unit.unitId}${unit.label && unit.label !== unit.unitId ? ` (${unit.label})` : ""}`,
        instance: entry({
          "dVehicle.01": saved?.stateVehicleNumber || unit.unitId,
          "dVehicle.03": callSign,
          "dVehicle.04": vehicleTypeCode(unit.unitType),
          "dVehicle.10": /^\d{4}$/.test(unit.year) ? unit.year : "",
        }),
      };
    }),
  };
}

export function stationImporter(stations: StationLookup[]): DemImporter {
  return {
    groupName: "dLocation.LocationGroup",
    source: "Stations",
    keyOf: (instance) => norm(first(instance, "dLocation.02")),
    entries: stations
      .filter((station) => station.name)
      .map((station) => ({
        key: norm(station.name),
        label: station.name,
        instance: entry({
          "dLocation.01": "1301005",
          "dLocation.02": station.name,
          "dLocation.06": station.address,
          "dLocation.07": station.city,
          "dLocation.08": STATE_FIPS[station.state.trim().toUpperCase()] ?? "",
          "dLocation.11": station.address ? "US" : "",
        }),
      })),
  };
}

function personnelKeyOf(instance: DemInstance): string {
  const name = instance.g["dPersonnel.NameGroup"]?.[0];
  return norm(first(instance, "dPersonnel.21") || `${name ? first(name, "dPersonnel.02") : ""} ${name ? first(name, "dPersonnel.01") : ""}`);
}

export function personnelImporter(members: PersonnelDetails[], settings: Pick<EmsAgencySettings, "agencyState">): DemImporter {
  const licenseState = STATE_FIPS[settings.agencyState.trim().toUpperCase()] ?? "";
  return {
    groupName: "dPersonnel.PersonnelGroup",
    source: "Personnel Management",
    keyOf: personnelKeyOf,
    entries: members
      .filter((member) => member.emsLevel || member.emsLicenseNumber)
      .map((member) => {
        const license = entry({
          "dPersonnel.22": member.emsLicenseNumber ? licenseState : "",
          "dPersonnel.23": member.emsLicenseNumber,
          "dPersonnel.24": member.emsLevel,
          "dPersonnel.27": member.emsLicenseExpiresOn,
        });
        const instance = entry(
          { "dPersonnel.21": member.personnelId ?? "" },
          {
            "dPersonnel.NameGroup": [entry({ "dPersonnel.01": member.lastName, "dPersonnel.02": member.firstName })],
            ...(Object.keys(license.v).length ? { "dPersonnel.LicensureGroup": [license] } : {}),
          },
        );
        return { key: personnelKeyOf(instance), label: member.fullName || `${member.firstName} ${member.lastName}`.trim(), instance };
      }),
  };
}

export function facilityImporter(destinations: EmsListItem[]): DemImporter {
  return {
    groupName: "dFacilityGroup",
    source: "Destinations",
    keyOf: (instance) => {
      const inner = instance.g["dFacility.FacilityGroup"]?.[0];
      return norm(inner ? first(inner, "dFacility.03") || first(inner, "dFacility.02") : "");
    },
    entries: destinations
      .filter((item) => item.enabled && item.label)
      .map((item) => ({
        key: norm(item.code || item.label),
        label: item.label,
        instance: entry(
          { "dFacility.01": /hospital|medical center|health|trauma/i.test(item.label) ? "1701005" : "" },
          { "dFacility.FacilityGroup": [entry({ "dFacility.02": item.label, "dFacility.03": item.code })] },
        ),
      })),
  };
}
