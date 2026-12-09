/** Personnel details from Admin Functions > Personnel Management > Users (server/modules/personnel.mjs). */
import { apiJson, send } from "./maintenance";

export interface PersonnelDetails {
  userId: string;
  username: string;
  fullName: string;
  firstName: string;
  lastName: string;
  /** NEMSIS eCrew.02 code, shared with EMS Settings > Crew Roster. */
  emsLevel: string;
  emsLicenseNumber: string;
  /** YYYY-MM-DD or "". */
  emsLicenseExpiresOn: string;
  /** Missing when the reader only holds ems.manage. */
  personnelId?: string;
  email?: string;
  /** E.164, for example +18155550142. */
  phone?: string;
  phoneVerified?: boolean;
}

export interface PersonnelDetailsInput {
  firstName?: string;
  lastName?: string;
  personnelId?: string;
  email?: string;
  phone?: string;
  emsLevel?: string;
  emsLicenseNumber?: string;
  emsLicenseExpiresOn?: string;
}

export interface PersonnelImportRow extends PersonnelDetailsInput {
  username?: string;
  userType?: string;
}

export interface PersonnelImportResult {
  row: number;
  status: "updated" | "unchanged" | "notFound" | "error";
  username: string;
  message: string;
}

const personUrl = (userId: string) => `/api/personnel/${encodeURIComponent(userId)}`;

export const getPersonnel = () => apiJson<PersonnelDetails[]>("/api/personnel");
export const getMyPersonnel = () => apiJson<PersonnelDetails>("/api/personnel/me");
export const saveMyPersonnel = (input: Pick<PersonnelDetailsInput, "firstName" | "lastName" | "email" | "phone">) =>
  apiJson<PersonnelDetails>("/api/personnel/me", send("PATCH", input));
export const savePersonnel = (userId: string, input: PersonnelDetailsInput) =>
  apiJson<PersonnelDetails>(personUrl(userId), send("PATCH", input));
export const savePersonnelEms = (
  userId: string,
  input: Pick<PersonnelDetailsInput, "emsLevel" | "emsLicenseNumber" | "emsLicenseExpiresOn">,
) => apiJson<PersonnelDetails>(`${personUrl(userId)}/ems`, send("PATCH", input));
export const importPersonnel = (rows: PersonnelImportRow[]) =>
  apiJson<PersonnelImportResult[]>("/api/personnel/import", send("POST", { rows }));

/** "Mary Ann Smith" -> Mary Ann / Smith, the same split the server uses. */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const clean = fullName.trim().replace(/\s+/g, " ");
  const at = clean.lastIndexOf(" ");
  return at < 0 ? { firstName: clean, lastName: "" } : { firstName: clean.slice(0, at), lastName: clean.slice(at + 1) };
}

export function joinName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.trim().replace(/\s+/g, " ");
}

/** +18155550142 -> (815) 555-0142; anything else is shown as stored. */
export function formatPhone(phone: string | undefined): string {
  const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone ?? "");
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone ?? "";
}
export const sendMyPhoneCode = () =>
  apiJson<{ sent: boolean; expiresInMinutes: number }>("/api/personnel/me/phone/send-code", send("POST", {}));
export const verifyMyPhoneCode = (code: string) =>
  apiJson<{ verified: boolean }>("/api/personnel/me/phone/verify", send("POST", { code }));
