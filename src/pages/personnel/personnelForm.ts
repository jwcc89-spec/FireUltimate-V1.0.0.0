/** Shared helpers for the Personnel Management user form, CSV import and Profile page. */
import { useMemo } from "react";
import { fieldOptions } from "../../ems/emsForm";

export interface PersonnelDetailsDraft {
  firstName: string;
  lastName: string;
  personnelId: string;
  email: string;
  phone: string;
  emsLevel: string;
  emsLicenseNumber: string;
  emsLicenseExpiresOn: string;
}

export const EMPTY_PERSONNEL_DETAILS: PersonnelDetailsDraft = {
  firstName: "",
  lastName: "",
  personnelId: "",
  email: "",
  phone: "",
  emsLevel: "",
  emsLicenseNumber: "",
  emsLicenseExpiresOn: "",
};

/** EMS levels offered in Personnel Management and the EMS Crew Roster (NEMSIS eCrew.02, without "not applicable" codes). */
export function useEmsLevelOptions() {
  return useMemo(() => fieldOptions({ key: "eCrew.02" }).filter((option) => !option.value.startsWith("88")), []);
}

/** Same checks the server makes, so a bad phone or email is caught before the account is saved. */
export function personnelDetailsProblem(draft: Pick<PersonnelDetailsDraft, "email" | "phone">): string {
  const email = draft.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  const phone = draft.phone.trim();
  if (phone) {
    const digits = phone.replace(/\D/g, "");
    const valid = phone.startsWith("+")
      ? digits.length >= 8 && digits.length <= 15
      : digits.length === 10 || (digits.length === 11 && digits.startsWith("1"));
    if (!valid) return "Enter a 10-digit phone number, for example (815) 555-0142.";
  }
  return "";
}

/** Splits CSV text into rows of cells; handles quoted cells with commas, quotes and line breaks. */
export function parseCsv(textValue: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const input = textValue.replace(/^\uFEFF/, "");
  for (let at = 0; at < input.length; at += 1) {
    const char = input[at]!;
    if (quoted) {
      if (char === '"' && input[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[at + 1] === "\n") at += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}
