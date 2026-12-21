/** Pure helpers for the NERIS report autosave and its save indicator. */

/** Autosave waits this long after the last change (same as the EMS report). */
export const NERIS_AUTOSAVE_DELAY_MS = 1500;

export type NerisSaveState = "saved" | "pending" | "saving" | "error" | "conflict";

interface AidEntryLike {
  aidDirection?: string;
  aidType?: string;
  aidDepartment?: string;
}

interface NonFdAidEntryLike {
  aidDirection?: string;
  aidType?: string;
}

/** Stable text for the parts of a NERIS draft that autosave writes. Equal text means nothing new to save. */
export function nerisDraftSignature(
  formValues: Record<string, string>,
  aidEntries: readonly AidEntryLike[],
  nonFdAidEntries: readonly NonFdAidEntryLike[],
): string {
  const sortedValues = Object.keys(formValues)
    .sort()
    .map((key) => [key, formValues[key]]);
  return JSON.stringify([
    sortedValues,
    aidEntries.map((entry) => [entry.aidDirection ?? "", entry.aidType ?? "", entry.aidDepartment ?? ""]),
    nonFdAidEntries.map((entry) => [entry.aidDirection ?? "", entry.aidType ?? ""]),
  ]);
}

/** HH:MM:SS on a 24-hour clock. Stored in the draft as "last saved". */
export function formatNerisSaveClock(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** HH:MM for the save indicator, or "" when the report has never been saved. */
export function nerisSaveClockLabel(lastSavedAt: string): string {
  const match = /^\s*(\d{1,2}):(\d{2})/.exec(lastSavedAt);
  if (!match) return "";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}
