/** Helpers shared by the controlled-substance screens and the kit Open and Reseal screen. */
import type { SignInput } from "../../api/controlled";

export const EMPTY_SIGN: SignInput = { pin: "", witnessUserId: "", witnessPin: "" };

export function tagText(tag: { color: string; number: string } | null | undefined) {
  if (!tag || (!tag.color && !tag.number)) return "None";
  return [tag.color ? tag.color[0].toUpperCase() + tag.color.slice(1) : "", tag.number].filter(Boolean).join(" ");
}

function csvCell(value: unknown) {
  const raw = String(value ?? "");
  return /[",\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
}

export function downloadCsv(filename: string, header: string[], rows: unknown[][]) {
  const body = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`${body}\n`], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
