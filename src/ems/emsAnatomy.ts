/**
 * Anatomical Assessment (body picture). The crew picks an injury type, clicks the body, and picks the affected area;
 * OK turns each mark into NEMSIS eExam findings on that assessment (location + finding codes). NEMSIS has no count,
 * so repeats ("Laceration x2") and injuries with no NEMSIS code ("Other") go into the assessment comments instead.
 */
import type { EmsPayload } from "../api/ems";
import { asText, fieldOptions } from "./emsForm";
import { ALL_EXAM_REGIONS, entryIsFilled, normalCode, regionEntries, setRegionEntries, type ExamEntry } from "./emsExam";

export interface InjuryType {
  id: string;
  label: string;
  /** NEMSIS finding labels to look for, in order (the first one the region's list has wins). */
  findings: string[];
}

export const INJURY_TYPES: InjuryType[] = [
  { id: "abrasion", label: "Abrasion", findings: ["Abrasion"] },
  { id: "amputationAcute", label: "Amputation - Acute", findings: ["Amputation-Acute"] },
  { id: "amputationPrevious", label: "Amputation - Previous", findings: ["Amputation-Previous"] },
  { id: "avulsion", label: "Avulsion", findings: ["Avulsion"] },
  { id: "bleedingControlled", label: "Bleeding - Controlled", findings: ["Bleeding Controlled"] },
  { id: "bleedingUncontrolled", label: "Bleeding - Uncontrolled", findings: ["Bleeding Uncontrolled"] },
  { id: "burnBlistering", label: "Burn - Blistering", findings: ["Burn-Blistering"] },
  { id: "burnCharring", label: "Burn - Charring", findings: ["Burn-Charring"] },
  { id: "burnRedness", label: "Burn - Redness", findings: ["Burn-Redness"] },
  { id: "burnWhite", label: "Burn - White/Waxy", findings: ["Burn-White/Waxy"] },
  { id: "contusion", label: "Contusion", findings: ["Contusion"] },
  { id: "crush", label: "Crush Injury", findings: ["Crush Injury"] },
  { id: "decapitation", label: "Decapitation", findings: ["Decapitation"] },
  { id: "deformity", label: "Deformity", findings: ["Deformity"] },
  { id: "dislocation", label: "Dislocation", findings: ["Dislocation"] },
  { id: "edema", label: "Edema", findings: ["Edema"] },
  { id: "flail", label: "Flail Segment", findings: ["Flail Segment"] },
  { id: "foreignBody", label: "Foreign Body", findings: ["Foreign Body"] },
  { id: "fractureClosed", label: "Fracture - Closed", findings: ["Fracture-Closed", "Pelvic Fracture"] },
  { id: "fractureOpen", label: "Fracture - Open", findings: ["Fracture-Open", "Pelvic Fracture"] },
  { id: "gunshot", label: "Gunshot Wound", findings: ["Gunshot Wound"] },
  { id: "laceration", label: "Laceration", findings: ["Laceration"] },
  { id: "openGlobe", label: "Open Globe", findings: ["Open Globe"] },
  { id: "pain", label: "Pain", findings: ["Pain"] },
  { id: "puncture", label: "Puncture/Stab Wound", findings: ["Puncture/Stab Wound"] },
  { id: "swelling", label: "Swelling", findings: ["Swelling"] },
  { id: "tenderness", label: "Tenderness", findings: ["Tenderness"] },
  { id: "other", label: "Other", findings: [] },
];

/** A place on the body that maps to one exam region and, for located regions, one location code. */
export interface AffectedArea {
  id: string;
  label: string;
  /** An id from EXAM_AREAS regions (head, face, eyes, neck, chest, abdomen, back, pelvis, extremities). */
  regionId: string;
  location: string;
}

const side = (base: string, label: string, regionId: string, left: string, right: string): AffectedArea[] => [
  { id: `${base}L`, label: `Left ${label}`, regionId, location: left },
  { id: `${base}R`, label: `Right ${label}`, regionId, location: right },
];

export const AFFECTED_AREAS: AffectedArea[] = [
  { id: "head", label: "Head", regionId: "head", location: "" },
  { id: "face", label: "Face", regionId: "face", location: "" },
  ...side("eye", "Eye", "eyes", "3517003", "3517005"),
  { id: "neck", label: "Neck", regionId: "neck", location: "" },
  { id: "chestLA", label: "Chest - Left Anterior", regionId: "chest", location: "3524001" },
  { id: "chestRA", label: "Chest - Right Anterior", regionId: "chest", location: "3524005" },
  { id: "chestGA", label: "Chest - General Anterior", regionId: "chest", location: "3524009" },
  { id: "chestLP", label: "Chest - Left Posterior", regionId: "chest", location: "3524003" },
  { id: "chestRP", label: "Chest - Right Posterior", regionId: "chest", location: "3524007" },
  { id: "chestGP", label: "Chest - General Posterior", regionId: "chest", location: "3524011" },
  { id: "chestLS", label: "Chest - Left Side", regionId: "chest", location: "3524013" },
  { id: "chestRS", label: "Chest - Right Side", regionId: "chest", location: "3524015" },
  { id: "abdRUQ", label: "Abdomen - Right Upper Quadrant", regionId: "abdomen", location: "3510011" },
  { id: "abdLUQ", label: "Abdomen - Left Upper Quadrant", regionId: "abdomen", location: "3510005" },
  { id: "abdRLQ", label: "Abdomen - Right Lower Quadrant", regionId: "abdomen", location: "3510009" },
  { id: "abdLLQ", label: "Abdomen - Left Lower Quadrant", regionId: "abdomen", location: "3510003" },
  { id: "abdEpi", label: "Abdomen - Epigastric", regionId: "abdomen", location: "3510013" },
  { id: "abdPeri", label: "Abdomen - Periumbilical", regionId: "abdomen", location: "3510007" },
  { id: "abdGen", label: "Abdomen - Generalized", regionId: "abdomen", location: "3510001" },
  { id: "cervL", label: "Back - Cervical Left", regionId: "back", location: "3513003" },
  { id: "cervM", label: "Back - Cervical Midline", regionId: "back", location: "3513005" },
  { id: "cervR", label: "Back - Cervical Right", regionId: "back", location: "3513007" },
  { id: "thorL", label: "Back - Thoracic Left", regionId: "back", location: "3513015" },
  { id: "thorM", label: "Back - Thoracic Midline", regionId: "back", location: "3513017" },
  { id: "thorR", label: "Back - Thoracic Right", regionId: "back", location: "3513019" },
  { id: "lumbL", label: "Back - Lumbar Left", regionId: "back", location: "3513009" },
  { id: "lumbM", label: "Back - Lumbar Midline", regionId: "back", location: "3513011" },
  { id: "lumbR", label: "Back - Lumbar Right", regionId: "back", location: "3513013" },
  { id: "sacL", label: "Back - Sacral Left", regionId: "back", location: "3513021" },
  { id: "sacM", label: "Back - Sacral Midline", regionId: "back", location: "3513023" },
  { id: "sacR", label: "Back - Sacral Right", regionId: "back", location: "3513025" },
  { id: "flankL", label: "Back - Flank Left", regionId: "back", location: "3513029" },
  { id: "flankR", label: "Back - Flank Right", regionId: "back", location: "3513031" },
  { id: "backGen", label: "Back - General", regionId: "back", location: "3513001" },
  { id: "pelvis", label: "Pelvis / GU", regionId: "pelvis", location: "" },
  ...side("shoulder", "Shoulder", "extremities", "3515065", "3515067"),
  ...side("upperArm", "Upper Arm", "extremities", "3515005", "3515007"),
  ...side("elbow", "Elbow", "extremities", "3515009", "3515011"),
  ...side("lowerArm", "Lower Arm", "extremities", "3515037", "3515039"),
  ...side("wrist", "Wrist", "extremities", "3515093", "3515095"),
  ...side("hand", "Hand - Whole", "extremities", "3515101", "3515103"),
  ...side("handDorsal", "Hand - Back", "extremities", "3515041", "3515043"),
  ...side("handPalm", "Hand - Palm", "extremities", "3515045", "3515047"),
  ...side("thumb", "Thumb", "extremities", "3515069", "3515071"),
  ...side("arm", "Arm - Whole", "extremities", "3515097", "3515099"),
  ...side("hip", "Hip", "extremities", "3515049", "3515051"),
  ...side("upperLeg", "Upper Leg", "extremities", "3515061", "3515063"),
  ...side("knee", "Knee", "extremities", "3515053", "3515055"),
  ...side("lowerLeg", "Lower Leg", "extremities", "3515057", "3515059"),
  ...side("ankle", "Ankle", "extremities", "3515001", "3515003"),
  ...side("foot", "Foot - Whole", "extremities", "3515109", "3515111"),
  ...side("leg", "Leg - Whole", "extremities", "3515105", "3515107"),
];

const AREA_BY_ID = new Map(AFFECTED_AREAS.map((area) => [area.id, area]));
const INJURY_BY_ID = new Map(INJURY_TYPES.map((injury) => [injury.id, injury]));

export function affectedArea(id: string): AffectedArea | undefined {
  return AREA_BY_ID.get(id);
}

export function injuryType(id: string): InjuryType | undefined {
  return INJURY_BY_ID.get(id);
}

const normalize = (label: string) => label.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The NEMSIS finding code for an injury on an area, or "" when that region's list has no such finding. */
export function findingCodeFor(areaId: string, injuryId: string): string {
  const area = AREA_BY_ID.get(areaId);
  const injury = INJURY_BY_ID.get(injuryId);
  const region = ALL_EXAM_REGIONS.find((entry) => entry.id === area?.regionId);
  if (!area || !injury || !region) return "";
  const options = fieldOptions({ key: region.key });
  for (const wanted of injury.findings) {
    const match = options.find((option) => normalize(option.label) === normalize(wanted));
    if (match) return match.value;
  }
  return "";
}

/** "Other" has no NEMSIS code but is still recorded (in the comments). */
export function canMark(areaId: string, injuryId: string): boolean {
  return injuryId === "other" || Boolean(findingCodeFor(areaId, injuryId));
}

export interface BodyMark {
  id: string;
  view: string;
  x: number;
  y: number;
  injuryId: string;
  areaId: string;
}

const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * The assessment row changes for a set of marks: each mark's finding is added to its region (at its location),
 * replacing a "Normal" answer there. Counts and "Other" go into the comments line returned as `note`.
 */
export function marksPatch(row: EmsPayload, marks: BodyMark[]): { patch: EmsPayload; note: string } {
  const working: EmsPayload = { ...row };
  const patch: EmsPayload = {};
  const tally = new Map<string, number>();
  for (const mark of marks) {
    const area = AREA_BY_ID.get(mark.areaId);
    const injury = INJURY_BY_ID.get(mark.injuryId);
    if (!area || !injury) continue;
    const tallyKey = `${area.label}|${injury.label}`;
    tally.set(tallyKey, (tally.get(tallyKey) ?? 0) + 1);
    const code = findingCodeFor(area.id, injury.id);
    const region = ALL_EXAM_REGIONS.find((entry) => entry.id === area.regionId);
    if (!code || !region) continue;
    const normal = normalCode(region.key);
    const entries: ExamEntry[] = regionEntries(working, region).filter(entryIsFilled);
    const addTo = (entry: ExamEntry): ExamEntry => ({
      ...entry,
      findings: [...entry.findings.filter((finding) => finding !== normal && finding !== code), code],
    });
    let next: ExamEntry[];
    if (!region.group) {
      next = [addTo(entries[0] ?? { id: region.id, location: "", findings: [] })];
    } else {
      const index = entries.findIndex((entry) => entry.location === area.location);
      next = index >= 0 ? entries.map((entry, at) => (at === index ? addTo(entry) : entry)) : [...entries, { id: newId(), location: area.location, findings: [code] }];
    }
    const changes = setRegionEntries(region, next);
    Object.assign(working, changes);
    Object.assign(patch, changes);
  }
  const note = [...tally.entries()]
    .map(([key, count]) => {
      const [place, injury] = key.split("|");
      return `${place}: ${injury}${count > 1 ? ` x${count}` : ""}`;
    })
    .join("; ");
  return { patch, note: note ? `Anatomical: ${note}` : "" };
}

/** Appends the anatomical line to the assessment's comments. */
export function withNote(comments: string, note: string): string {
  if (!note) return comments;
  const current = asText(comments).trim();
  return current ? `${current}\n${note}` : note;
}
