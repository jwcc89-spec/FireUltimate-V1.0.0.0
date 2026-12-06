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

/** True when the name cells in a CSV row are blank or agree with the account's full name (same rule as the server). */
export function csvNameMatches(fullName: string, firstName = "", lastName = ""): boolean {
  const clean = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
  const full = clean(fullName);
  const first = clean(firstName);
  const last = clean(lastName);
  if (!first && !last) return true;
  if (first && last) return `${first} ${last}` === full;
  if (first) return full === first || full.startsWith(`${first} `);
  return full === last || full.endsWith(` ${last}`);
}

export type CsvRowMatch =
  | { kind: "update"; username: string }
  | { kind: "new" }
  | { kind: "conflict"; message: string };

/**
 * How one CSV row lines up with existing accounts. A username and a name that point at
 * different people (or a name shared by two accounts) is a conflict to fix, never a guess.
 */
export function matchCsvRow(
  row: { username?: string; firstName?: string; lastName?: string },
  users: { username: string; name: string }[],
): CsvRowMatch {
  const clean = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
  const typedName = clean(`${row.firstName ?? ""} ${row.lastName ?? ""}`);
  const username = clean(row.username ?? "");
  const nameMatches = typedName ? users.filter((user) => clean(user.name) === typedName) : [];
  if (username) {
    const account = users.find((user) => clean(user.username) === username);
    if (account) {
      return csvNameMatches(account.name, row.firstName, row.lastName)
        ? { kind: "update", username: account.username }
        : {
            kind: "conflict",
            message: `Username ${account.username} belongs to ${account.name}. Fix the name or the username, or leave the name blank.`,
          };
    }
    if (nameMatches.length > 0) {
      return {
        kind: "conflict",
        message: `${nameMatches[0]!.name} already has username ${nameMatches[0]!.username}. Fix the username, or leave it blank to update that person.`,
      };
    }
    return { kind: "new" };
  }
  if (nameMatches.length > 1) return { kind: "conflict", message: "More than one account has this name. Add the Username." };
  if (nameMatches.length === 1) return { kind: "update", username: nameMatches[0]!.username };
  return { kind: "new" };
}

/** 8155550142 -> (815) 555-0142 for previews; anything else is shown as typed. */
export function previewPhone(value: string | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return local.length === 10 && !(value ?? "").trim().startsWith("+")
    ? `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`
    : value ?? "";
}
