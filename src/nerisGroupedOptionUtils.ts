/** Promote single-option subgroups only for 2-segment enums (location_use). */
export function shouldPromoteSingleOptionSubgroup(optionValue: string): boolean {
  const segmentCount = String(optionValue ?? "")
    .split("||")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0).length;
  return segmentCount > 0 && segmentCount <= 2;
}

function titleCaseNerisSegment(segment: string): string {
  return segment
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

/**
 * What a closed NERIS dropdown shows. The saved code stays the full value.
 * A choice named Other shows the group it sits under, so two Others can be told apart.
 */
export function nerisDropdownDisplayLabel(rawValue: string, fallbackLabel = ""): string {
  const apiValue = rawValue.includes("||")
    ? rawValue
    : rawValue
        .split(":")
        .map((segment) => segment.trim())
        .join("||");
  const segments = apiValue
    .split("||")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  if (segments.length === 0) return fallbackLabel;
  if (segments.length === 1) return fallbackLabel || titleCaseNerisSegment(segments[0] ?? "");
  const last = segments[segments.length - 1] ?? "";
  if (last === "OTHER") {
    return titleCaseNerisSegment(segments[segments.length - 2] ?? last);
  }
  return titleCaseNerisSegment(last);
}
