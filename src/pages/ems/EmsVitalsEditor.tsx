import { useEffect, useState, type ReactNode } from "react";
import { Activity, Brain, Check, Droplets, Gauge, HeartPulse, Smile, Thermometer, Trash2, Wind, Zap } from "lucide-react";
import type { EmsRow } from "../../api/ems";
import { VITALS_GROUP, asList, asText, fieldOptions, optionLabel, type EmsFieldDef } from "../../ems/emsForm";
import {
  effectiveRequiredVitals,
  VITALS_UTO_KEY,
  cincinnatiResult,
  gcsTotal,
  hasValue,
  isInfantPatient,
  isPediatricPatient,
  raceScore,
  requiredVitalFields,
  strokeText,
  utoVitals,
  vitalCategoryFilled,
  type VitalCategory,
} from "../../ems/emsClinical";
import { EmsField, type EmsFieldContext } from "./EmsFields";
import { CincinnatiPanel, RacePanel } from "./EmsPanels";
import { rowContext } from "./emsRows";

type Category = VitalCategory;
const CPSS = "3330001";
const RACE = "3330021";
const PAIN_NUMERIC = "3328003";
const PAIN_FACES = "3328007";
const PAIN_FLACC = "3328001";
const FLACC_ITEMS: { key: string; label: string; choices: [string, string, string] }[] = [
  { key: "custom.flaccFace", label: "Face", choices: ["No particular expression or smile", "Occasional grimace or frown", "Frequent to constant frown, clenched jaw, quivering chin"] },
  { key: "custom.flaccLegs", label: "Legs", choices: ["Normal position or relaxed", "Uneasy, restless, tense", "Kicking, or legs drawn up"] },
  { key: "custom.flaccActivity", label: "Activity", choices: ["Lying quietly, normal position, moves easily", "Squirming, shifting back and forth, tense", "Arched, rigid, or jerking"] },
  { key: "custom.flaccCry", label: "Cry", choices: ["No cry (awake or asleep)", "Moans or whimpers, occasional complaint", "Crying steadily, screams or sobs, frequent complaints"] },
  { key: "custom.flaccConsolability", label: "Consolability", choices: ["Content, relaxed", "Reassured by occasional touching, hugging, or being talked to; distractable", "Difficult to console or comfort"] },
];

const FACE_SCORES: { score: string; label: string }[] = [
  { score: "0", label: "No Hurt" },
  { score: "2", label: "Hurts Little Bit" },
  { score: "4", label: "Hurts Little More" },
  { score: "6", label: "Hurts Even More" },
  { score: "8", label: "Hurts Whole Lot" },
  { score: "10", label: "Hurts Worst" },
];

/** Classic Wong-Baker style faces (yellow circle, black features), like ESO's Faces scale. */
function WongBakerFace({ mood }: { mood: 0 | 1 | 2 | 3 | 4 | 5 }) {
  const mouths = [
    "M28 58 C36 78 64 78 72 58",
    "M30 60 C38 72 62 72 70 60",
    "M32 66 L68 66",
    "M30 70 C38 60 62 60 70 70",
    "M28 74 C38 56 62 56 72 74",
    "M26 78 C38 52 62 52 74 78",
  ] as const;
  const brows =
    mood >= 4
      ? [
          <path key="bl" d="M28 34 L42 38" fill="none" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />,
          <path key="br" d="M72 34 L58 38" fill="none" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />,
        ]
      : mood === 3
        ? [
            <path key="bl" d="M30 36 L42 38" fill="none" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />,
            <path key="br" d="M70 36 L58 38" fill="none" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />,
          ]
        : null;
  return (
    <svg viewBox="0 0 100 100" width="72" height="72" aria-hidden="true" className="ems-wong-face">
      <circle cx="50" cy="50" r="46" fill="#F5C518" stroke="#1a1a1a" strokeWidth="4" />
      {brows}
      <circle cx="35" cy="44" r={mood >= 4 ? 4.2 : 5} fill="#1a1a1a" />
      <circle cx="65" cy="44" r={mood >= 4 ? 4.2 : 5} fill="#1a1a1a" />
      {mood === 0 ? <path d="M35 42 Q35 36 39 40" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" /> : null}
      {mood === 0 ? <path d="M65 42 Q65 36 61 40" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" /> : null}
      <path d={mouths[mood]} fill="none" stroke="#1a1a1a" strokeWidth="4" strokeLinecap="round" />
      {mood >= 4 ? <path d="M24 52 C22 62 26 70 30 74" fill="none" stroke="#3b82f6" strokeWidth="3.5" strokeLinecap="round" /> : null}
      {mood === 5 ? <path d="M76 52 C78 62 74 70 70 74" fill="none" stroke="#3b82f6" strokeWidth="3.5" strokeLinecap="round" /> : null}
      {mood === 5 ? <circle cx="30" cy="78" r="3.2" fill="#3b82f6" /> : null}
      {mood === 5 ? <circle cx="70" cy="78" r="3.2" fill="#3b82f6" /> : null}
    </svg>
  );
}

const CATEGORIES: { id: Category; label: string; icon: ReactNode; tint: string; firstNumber?: string }[] = [
  { id: "bp", label: "Blood Pressure", icon: <Gauge size={28} />, tint: "bp", firstNumber: "eVitals.06" },
  { id: "pulse", label: "Pulse", icon: <HeartPulse size={28} />, tint: "pulse", firstNumber: "eVitals.10" },
  { id: "resp", label: "Respiration", icon: <Wind size={28} />, tint: "resp", firstNumber: "eVitals.14" },
  { id: "spo2", label: "SpO2 / EtCO2 / CO", icon: <Droplets size={28} />, tint: "spo2", firstNumber: "eVitals.12" },
  { id: "temp", label: "Temp / Glucose", icon: <Thermometer size={28} />, tint: "temp", firstNumber: "custom.tempF" },
  { id: "scoring", label: "Scoring", icon: <Brain size={28} />, tint: "scoring" },
  { id: "ecg", label: "ECG", icon: <Activity size={28} />, tint: "ecg" },
  { id: "pain", label: "Pain Scales", icon: <Smile size={28} />, tint: "pain" },
  { id: "stroke", label: "Stroke Scale", icon: <Zap size={28} />, tint: "stroke", firstNumber: "eVitals.34" },
];

const AVPU_CHOICES: { value: string; letter: string; label: string; tone: string }[] = [
  { value: "3326001", letter: "A", label: "Alert", tone: "alert" },
  { value: "3326003", letter: "V", label: "Verbal", tone: "verbal" },
  { value: "3326005", letter: "P", label: "Painful", tone: "painful" },
  { value: "3326007", letter: "U", label: "Unresponsive", tone: "unresponsive" },
];

const SIDE_CHOICES = [
  { value: "Left", label: "Left" },
  { value: "Right", label: "Right" },
] as const;

const POSITION_CHOICES: { value: string; label: string; pose: string }[] = [
  { value: "Standing", label: "Standing", pose: "standing" },
  { value: "Sitting", label: "Sitting", pose: "sitting" },
  { value: "Supine", label: "Supine", pose: "supine" },
  { value: "Prone", label: "Prone", pose: "prone" },
  { value: "Lateral", label: "Lateral", pose: "lateral" },
  { value: "Fowler's", label: "Fowler's", pose: "fowler" },
];

function HandIcon({ side }: { side: "Left" | "Right" }) {
  return (
    <svg viewBox="0 0 40 48" width="36" height="42" aria-hidden="true" className={`ems-hand-icon ${side.toLowerCase()}`}>
      <path
        d="M20 46c7 0 12-4 12-12V22c0-1.4-1-2.4-2.3-2.4-1 0-1.9.6-2.2 1.5-.3-1.2-1.3-2-2.5-2s-2.2.8-2.5 2c-.3-1.2-1.3-2-2.5-2s-2.2.8-2.5 2c-.3-1.5-1.5-2.6-3-2.6C12.3 18.5 11 20 11 22v4.2c-2.2.6-3.8 2.6-3.8 5V34c0 7 5 12 12.8 12z"
        fill="currentColor"
        opacity="0.9"
      />
      <circle cx="20" cy="12" r="5.5" fill="currentColor" />
    </svg>
  );
}

function PoseIcon({ pose }: { pose: string }) {
  const paths: Record<string, string> = {
    standing: "M20 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10v14m0 0l-7 12M20 30l7 12M13 22h14",
    sitting: "M18 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10v10h10v4M18 20h8M18 26l-6 10M28 30l4 8",
    supine: "M8 22a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm5 3h18M11 25l4 6M29 25l-3 6",
    prone: "M32 22a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-5 3H9M29 25l-4 6M11 25l3 6",
    lateral: "M12 10a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm0 9v8l8 10M12 22h10l6 6",
    fowler: "M16 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 10v8l10 4M16 20h8M16 24l-5 10M26 28l5 8",
  };
  return (
    <svg viewBox="0 0 40 44" width="40" height="44" aria-hidden="true" className="ems-pose-icon">
      <path d={paths[pose] ?? paths.standing} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VisualMenu({
  label,
  disabled,
  children,
  summary,
}: {
  label: string;
  disabled: boolean;
  summary: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`ems-visual-menu${open ? " open" : ""}`}>
      <span className="ems-field-label">{label}</span>
      <button type="button" className="ems-visual-trigger" disabled={disabled} aria-expanded={open} onClick={() => setOpen((next) => !next)}>
        {summary}
        <span className="ems-visual-caret" aria-hidden="true" />
      </button>
      {open ? (
        <div className="ems-visual-panel" role="listbox" aria-label={label}>
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

const num = (row: EmsRow, key: string) => {
  const text = asText(row[key]);
  return text === "" ? NaN : Number(text);
};

function meanArterialPressure(row: EmsRow): string {
  const sbp = num(row, "eVitals.06");
  const dbp = num(row, "eVitals.07");
  return Number.isFinite(sbp) && Number.isFinite(dbp) ? String(Math.round((sbp + 2 * dbp) / 3)) : "";
}

function shockIndex(row: EmsRow): string {
  const hr = num(row, "eVitals.10");
  const sbp = num(row, "eVitals.06");
  return Number.isFinite(hr) && Number.isFinite(sbp) && sbp > 0 ? (hr / sbp).toFixed(2) : "";
}

const band = (value: number, steps: [number, number][]) => steps.find(([min]) => value >= min)?.[1] ?? 0;

/** Revised Trauma Score (triage, 0-12) from GCS, systolic BP and respiratory rate. */
function revisedTrauma(row: EmsRow): string {
  const gcs = Number(gcsTotal(row));
  const sbp = num(row, "eVitals.06");
  const rr = num(row, "eVitals.14");
  if (!gcs || !Number.isFinite(sbp) || !Number.isFinite(rr)) return "";
  const gcsCode = band(gcs, [[13, 4], [9, 3], [6, 2], [4, 1]]);
  const sbpCode = band(sbp, [[90, 4], [76, 3], [50, 2], [1, 1]]);
  const rrCode = rr > 29 ? 3 : band(rr, [[10, 4], [6, 2], [1, 1]]);
  return String(gcsCode + sbpCode + rrCode);
}

const PTS_ITEMS: { key: string; label: string; choices: [string, string, string] }[] = [
  { key: "custom.ptsWeight", label: "Weight", choices: [">20 kg", "10-20 kg", "<10 kg"] },
  { key: "custom.ptsAirway", label: "Airway", choices: ["Normal", "Maintainable", "Unmaintainable"] },
  { key: "custom.ptsSystolic", label: "Systolic BP", choices: [">90", "50-90", "<50"] },
  { key: "custom.ptsCns", label: "CNS", choices: ["Awake", "Obtunded / LOC", "Coma"] },
  { key: "custom.ptsWound", label: "Open Wound", choices: ["None", "Minor", "Major / Penetrating"] },
  { key: "custom.ptsSkeletal", label: "Skeletal", choices: ["None", "Closed Fracture", "Open / Multiple"] },
];
const PTS_POINTS = ["2", "1", "-1"];

const APGAR_ITEMS: { key: string; label: string; choices: [string, string, string] }[] = [
  { key: "custom.apgarAppearance", label: "Appearance", choices: ["Blue / Pale", "Body Pink", "All Pink"] },
  { key: "custom.apgarPulse", label: "Pulse", choices: ["Absent", "<100", "≥100"] },
  { key: "custom.apgarGrimace", label: "Grimace", choices: ["None", "Grimace", "Cry / Cough"] },
  { key: "custom.apgarActivity", label: "Activity", choices: ["Limp", "Some Flexion", "Active"] },
  { key: "custom.apgarRespiration", label: "Respiration", choices: ["Absent", "Weak / Irregular", "Strong Cry"] },
];

function sumOf(row: EmsRow, keys: string[]): string {
  const values = keys.map((key) => asText(row[key]));
  return values.every(Boolean) ? String(values.reduce((total, value) => total + Number(value), 0)) : "";
}

const deriveVitals = (row: EmsRow): Partial<EmsRow> => {
  const flacc = asText(row["eVitals.28"]) === PAIN_FLACC ? sumOf(row, FLACC_ITEMS.map((item) => item.key)) : undefined;
  return {
    "eVitals.23": gcsTotal(row),
    "eVitals.33": revisedTrauma(row),
    "eVitals.32": sumOf(row, APGAR_ITEMS.map((item) => item.key)),
    "custom.ptsTotal": sumOf(row, PTS_ITEMS.map((item) => item.key)),
    ...(flacc !== undefined ? { "eVitals.27": flacc } : {}),
  };
};

const scored = (key: string) => fieldOptions({ key }).map((option) => (/^\d$/.test(option.value) ? { ...option, label: `${option.value} – ${option.label}` } : option));
const choice = (labels: string[]) => labels.map((label) => ({ value: label, label }));

const F: Record<string, EmsFieldDef> = {
  avpu: { key: "eVitals.26", label: "AVPU", dropdown: true },
  side: { key: "custom.vitalsSide", label: "Side", kind: "select", options: choice(["Left", "Right"]), dropdown: true },
  position: { key: "custom.vitalsPosition", label: "Position", kind: "select", options: choice(["Sitting", "Supine", "Standing", "Prone", "Lateral", "Fowler's"]), dropdown: true },
  bpMethod: { key: "eVitals.08", label: "Method", quick: ["3308007", "3308009"], quickLabels: { "3308007": "Manual Cuff", "3308009": "Palpated" } },
  rhythm: { key: "eVitals.13", label: "Rhythm", quick: ["3313003"], quickLabels: { "3313003": "Regular" } },
  strength: { key: "custom.pulseStrength", label: "Strength", kind: "select", options: choice(["Strong", "Weak", "Thready", "Bounding", "Absent"]), quick: ["Strong", "Weak"] },
  hrMethod: { key: "eVitals.11", label: "Method", quick: ["3311011", "3311005"], quickLabels: { "3311011": "Palpated", "3311005": "Monitor" } },
  respQuality: { key: "eVitals.15", label: "Quality", kind: "multi", quick: ["3315007", "3315003"] },
  respRhythm: { key: "custom.respRhythm", label: "Rhythm", kind: "select", options: choice(["Regular", "Irregular", "Agonal", "Cheyne-Stokes"]), quick: ["Regular", "Irregular"] },
  tempMethod: { key: "eVitals.25", label: "Method", quick: ["3325013", "3325007"] },
  eye: { key: "eVitals.19", label: "Eyes", kind: "select", options: scored("eVitals.19"), dropdown: true },
  verbal: { key: "eVitals.20", label: "Verbal", kind: "select", options: scored("eVitals.20"), dropdown: true },
  motor: { key: "eVitals.21", label: "Motor", kind: "select", options: scored("eVitals.21"), dropdown: true },
  qualifier: { key: "eVitals.22", label: "Qualifiers", kind: "multi", dropdown: true },
  ecgType: { key: "eVitals.04", label: "Type", quick: ["3304003", "3304007"], quickLabels: { "3304003": "4-Lead", "3304007": "12-Lead" } },
  ecgRhythm: { key: "eVitals.03", label: "Rhythm", kind: "multi", dropdown: true },
  ecgMethod: { key: "eVitals.05", label: "Method of ECG Interpretation", kind: "multi", dropdown: true },
  ecgNotes: { key: "custom.ecgNotes", label: "Notes", kind: "textarea" },
  stemi: { key: "custom.stemiSuspected", label: "MI Suspected", kind: "select", options: choice(["Yes", "No"]) },
  painType: { key: "eVitals.28", label: "Type", quick: ["3328003", "3328007", "3328001"], quickLabels: { "3328003": "Numeric", "3328007": "Faces", "3328001": "FLACC" } },
  strokeType: { key: "eVitals.30", label: "Stroke Scale Type", quick: ["3330001", "3330021"], quickLabels: { "3330001": "CPSS", "3330021": "RACE" } },
  strokeResult: { key: "eVitals.29", label: "Result" },
  reperfusion: { key: "eVitals.31", label: "Reperfusion Checklist", dropdown: true },
};

function cleanNumber(raw: string): string {
  const kept = raw.replace(/[^0-9.]/g, "");
  const dot = kept.indexOf(".");
  return (dot === -1 ? kept : kept.slice(0, dot + 1) + kept.slice(dot + 1).replace(/\./g, "")).slice(0, 7);
}

function summaryOf(category: Category, row: EmsRow): string {
  const text = (key: string) => asText(row[key]);
  switch (category) {
    case "bp":
      return text("eVitals.06") ? `${text("eVitals.06")}/${text("eVitals.07") || "P"}` : "";
    case "pulse":
      return text("eVitals.10");
    case "resp":
      return text("eVitals.14");
    case "spo2":
      return text("eVitals.12") ? `${text("eVitals.12")}%` : text("eVitals.16");
    case "temp":
      return [text("custom.tempF") ? `${text("custom.tempF")}°F` : "", text("eVitals.18") || text("custom.glucoseFlag")].filter(Boolean).join(" · ");
    case "scoring":
      return text("eVitals.23") ? `GCS ${text("eVitals.23")}` : "";
    case "ecg":
      return asList(row["eVitals.03"]).length ? optionLabel("eVitals.03", asList(row["eVitals.03"])[0]) : "";
    case "pain":
      return text("eVitals.27");
    case "stroke":
      return text("eVitals.29") ? optionLabel("eVitals.29", text("eVitals.29")) : "";
  }
}

function ScoreCircle({ label, value }: { label: string; value: string }) {
  return (
    <div className="ems-score-circle" aria-label={`${label} ${value || "not scored"}`}>
      <strong>{value || "–"}</strong>
      <span>{label}</span>
    </div>
  );
}

function PointButtons({ item, row, ctx, points }: { item: { key: string; label: string; choices: [string, string, string] }; row: EmsRow; ctx: EmsFieldContext; points: string[] }) {
  const value = asText(row[item.key]);
  return (
    <div className="ems-field">
      <span className="ems-field-label">{item.label}</span>
      <div className="neris-single-choice-row">
        {item.choices.map((label, index) => (
          <button
            key={label}
            type="button"
            className={`neris-single-choice-button${value === points[index] ? " selected" : ""}`}
            disabled={ctx.disabled}
            onClick={() => ctx.patch({ [item.key]: value === points[index] ? "" : points[index] })}
          >
            {points[index]} – {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function VitalsEditor({
  context,
  rowId,
  total,
  onClose,
  onDelete,
}: {
  context: EmsFieldContext;
  rowId: string;
  total: number;
  onClose: () => void;
  onDelete: () => void;
}) {
  const [category, setCategory] = useState<Category>("bp");
  const [scoreTab, setScoreTab] = useState<"gcs" | "rts" | "pts" | "apgar">("gcs");
  const [active, setActive] = useState("eVitals.06");
  const [utoOpen, setUtoOpen] = useState(false);
  const ctx = rowContext(context, VITALS_GROUP, rowId, deriveVitals);
  const row = ctx.payload as EmsRow;
  const disabled = ctx.disabled;
  const uto = utoVitals(row);
  const required = new Set<string>(
    effectiveRequiredVitals(context.settings?.requiredVitals, context.settings?.requiredVitalsWhen, (key) => {
      const value = context.payload[key];
      if (Array.isArray(value)) return value.map(String);
      const text = asText(value).trim();
      return text ? [text] : [];
    }),
  );
  const pta = asText(row["eVitals.02"]) === "9923003";
  const current = CATEGORIES.find((entry) => entry.id === category) ?? CATEGORIES[0];
  const strokeType = asText(row["eVitals.30"]);

  // CPSS and RACE answers live once on the chart (Forms tab); this vital set takes its result from them.
  const root = context.payload;
  const cpss = cincinnatiResult(root);
  const race = raceScore(root);
  const reperfusion = asText(root["custom.strokeReperfusion"]);
  // Pain Scale Type starts as Numeric unless the crew picks Faces or FLACC.
  useEffect(() => {
    if (disabled || asText(row["eVitals.28"])) return;
    ctx.patch({ "eVitals.28": PAIN_NUMERIC });
  }, [disabled, row, ctx]);

  useEffect(() => {
    if (disabled || (strokeType !== CPSS && strokeType !== RACE)) return;
    const result = strokeType === CPSS ? (cpss === "Positive" ? "3329005" : cpss === "Negative" ? "3329001" : "") : race === null ? "" : race >= 5 ? "3329005" : "3329001";
    const score = strokeType === RACE && race !== null ? String(race) : "";
    const changes: Record<string, string> = {};
    if (asText(row["eVitals.29"]) !== result) changes["eVitals.29"] = result;
    if (asText(row["eVitals.34"]) !== score) changes["eVitals.34"] = score;
    if (reperfusion && asText(row["eVitals.31"]) !== reperfusion) changes["eVitals.31"] = reperfusion;
    if (Object.keys(changes).length) ctx.patch(changes);
  }, [strokeType, cpss, race, reperfusion, disabled, row, ctx]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const setNumber = (key: string, raw: string) => {
    const value = cleanNumber(raw);
    if (key === "custom.tempF") {
      const f = Number(value);
      ctx.patch({ "custom.tempF": value, "eVitals.24": value && Number.isFinite(f) ? String(Math.round(((f - 32) * 5) / 9 * 10) / 10) : "" });
    } else if (key === "eVitals.24") {
      const c = Number(value);
      ctx.patch({ "eVitals.24": value, "custom.tempF": value && Number.isFinite(c) ? String(Math.round((c * 9) / 5 * 10 + 320) / 10) : "" });
    } else if (key === "eVitals.18") {
      ctx.patch({ "eVitals.18": value, ...(value ? { "custom.glucoseFlag": "" } : {}) });
    } else {
      ctx.patch({ [key]: value });
    }
  };

  const press = (keyText: string) => {
    if (!active || disabled) return;
    const now = asText(row[active]);
    setNumber(active, keyText === "C" ? "" : now + keyText);
  };

  const pick = (next: Category) => {
    setCategory(next);
    const first = CATEGORIES.find((entry) => entry.id === next)?.firstNumber;
    if (first) setActive(first);
  };

  const requiredKeys = new Set(required.has(category) ? requiredVitalFields(category, row, root).map((field) => field.key) : []);
  const fieldFilled = (key: string) => {
    if (key === "eVitals.18") return hasValue(row, "eVitals.18") || hasValue(row, "custom.glucoseFlag");
    if (key === "custom.ptsTotal") return hasValue(row, "custom.ptsTotal");
    if (key === "eVitals.32") return hasValue(row, "eVitals.32");
    return hasValue(row, key);
  };
  const field = (def: EmsFieldDef) => <EmsField key={def.key} field={def} context={ctx} agencyRequired={requiredKeys.has(def.key)} />;
  const categoryRequiredDone = uto.includes(category) || vitalCategoryFilled(row, category, root);
  const requiredDot = (key: string) => {
    if (!requiredKeys.has(key)) return null;
    return <span className={`ems-required${uto.includes(category) || fieldFilled(key) ? " done" : ""}`} aria-label="required" />;
  };
  const categoryRequiredLabel = (label: string, key?: string) =>
    required.has(category) && (!key || requiredKeys.has(key)) ? (
      <p className="ems-field-label">
        {label}
        <span className={`ems-required${(key ? fieldFilled(key) || uto.includes(category) : categoryRequiredDone) ? " done" : ""}`} aria-label="required" />
      </p>
    ) : null;
  const number = (key: string, label: string, unit = "") => (
    <label className={`ems-num-field${active === key ? " active" : ""}`}>
      <span className="ems-field-label">
        {label}
        {requiredDot(key)}
      </span>
      <span className="ems-num-input">
        <input
          type="text"
          inputMode="decimal"
          value={asText(row[key])}
          disabled={disabled}
          onFocus={() => setActive(key)}
          onChange={(event) => setNumber(key, event.target.value)}
        />
        {unit ? <small>{unit}</small> : null}
      </span>
    </label>
  );
  const calculated = (label: string, value: string, unit = "") => (
    <div className="ems-num-field calculated">
      <span>{label}</span>
      <span className="ems-num-input">
        <output>{value || "—"}</output>
        {unit ? <small>{unit}</small> : null}
      </span>
    </div>
  );
  const toggle = (key: string, values: string[]) => (
    <div className="neris-single-choice-row">
      {values.map((value) => (
        <button
          key={value}
          type="button"
          className={`neris-single-choice-button${asText(row[key]) === value ? " selected" : ""}`}
          disabled={disabled}
          onClick={() => ctx.patch({ [key]: asText(row[key]) === value ? "" : value, ...(key === "custom.glucoseFlag" ? { "eVitals.18": "" } : {}) })}
        >
          {value}
        </button>
      ))}
    </div>
  );

  const etco2 = num(row, "eVitals.16");
  const gcs = asText(row["eVitals.23"]);
  const pain = asText(row["eVitals.27"]);

  const panes: Record<Category, ReactNode> = {
    bp: (
      <>
        <div className="ems-num-grid">
          {number("eVitals.06", "Systolic", "mmHg")}
          {number("eVitals.07", "Diastolic", "mmHg")}
          {calculated("Mean Arterial Pressure", meanArterialPressure(row), "mmHg")}
          {calculated("Shock Index", shockIndex(row))}
        </div>
        {field(F.bpMethod)}
      </>
    ),
    pulse: (
      <>
        <div className="ems-num-grid">
          {number("eVitals.10", "Rate", "bpm")}
          {calculated("Shock Index", shockIndex(row))}
        </div>
        {field(F.rhythm)}
        {field(F.strength)}
        {field(F.hrMethod)}
      </>
    ),
    resp: (
      <>
        <div className="ems-num-grid">{number("eVitals.14", "Rate", "/min")}</div>
        {field(F.respQuality)}
        {field(F.respRhythm)}
      </>
    ),
    spo2: (
      <>
        <div className="ems-num-grid">
          {number("eVitals.12", "SpO2", "%")}
          <div className="ems-field">
            <span className="ems-field-label">
              On
              {requiredDot("custom.spo2Source")}
            </span>
            {toggle("custom.spo2Source", ["Oxygen", "Room Air"])}
          </div>
          {number("eVitals.16", "EtCO2", "mmHg")}
          {calculated("EtCO2", Number.isFinite(etco2) ? (etco2 / 7.6).toFixed(1) : "", "%")}
          {calculated("EtCO2", Number.isFinite(etco2) ? (etco2 * 0.1333).toFixed(1) : "", "kPa")}
          {number("eVitals.17", "CO", "%")}
        </div>
      </>
    ),
    temp: (
      <>
        <div className="ems-num-grid">
          {number("custom.tempF", "Temperature", "°F")}
          {number("eVitals.24", "Temperature", "°C")}
        </div>
        {field(F.tempMethod)}
        <div className="ems-num-grid">
          {number("eVitals.18", "Glucose", "mg/dL")}
          <div className="ems-field">
            <span className="ems-field-label">Meter reads</span>
            {toggle("custom.glucoseFlag", ["High", "Low"])}
          </div>
        </div>
      </>
    ),
    scoring: (
      <>
            <div className="ems-score-tabs" role="tablist">
          {(
            [
              ["gcs", "Glasgow Coma"],
              ["rts", "Revised Trauma"],
              ["pts", "Pediatric Trauma"],
              ["apgar", "APGAR"],
            ] as const
          ).map(([id, label]) => {
            const tabRequired =
              required.has("scoring") &&
              ((id === "gcs" && (requiredKeys.has("eVitals.19") || requiredKeys.has("eVitals.20") || requiredKeys.has("eVitals.21"))) ||
                (id === "pts" && requiredKeys.has("custom.ptsTotal")) ||
                (id === "apgar" && requiredKeys.has("eVitals.32")));
            const tabDone =
              id === "gcs"
                ? ["eVitals.19", "eVitals.20", "eVitals.21"].every((key) => hasValue(row, key))
                : id === "pts"
                  ? hasValue(row, "custom.ptsTotal")
                  : id === "apgar"
                    ? hasValue(row, "eVitals.32")
                    : true;
            return (
              <button key={id} type="button" role="tab" aria-selected={scoreTab === id} className={scoreTab === id ? "active" : ""} onClick={() => setScoreTab(id)}>
                {label}
                {tabRequired ? <span className={`ems-required${uto.includes("scoring") || tabDone ? " done" : ""}`} aria-label="required" /> : null}
              </button>
            );
          })}
        </div>
        {scoreTab === "gcs" ? (
          <div className="ems-score-layout">
            <div className="ems-ehr-fields">
              {field(F.eye)}
              {field(F.verbal)}
              {field(F.motor)}
              {field(F.qualifier)}
            </div>
            <div className="ems-score-side">
              {categoryRequiredLabel("GCS total")}
              <ScoreCircle label="GCS" value={gcs} />
              <div className="ems-score-quick">
                <button type="button" className="secondary-button compact-button" disabled={disabled} onClick={() => ctx.patch({ "eVitals.19": "1", "eVitals.20": "1", "eVitals.21": "1" })}>
                  Min (3)
                </button>
                <button type="button" className="secondary-button compact-button" disabled={disabled} onClick={() => ctx.patch({ "eVitals.19": "4", "eVitals.20": "5", "eVitals.21": "6" })}>
                  Max (15)
                </button>
              </div>
            </div>
          </div>
        ) : null}
        {scoreTab === "rts" ? (
          <div className="ems-score-layout">
            <p className="field-hint">Calculated from GCS, systolic BP and respiratory rate on this vital set.</p>
            <ScoreCircle label="RTS" value={asText(row["eVitals.33"])} />
          </div>
        ) : null}
        {scoreTab === "pts" ? (
          <div className="ems-score-layout">
            <div className="ems-ehr-fields">
              {categoryRequiredLabel("Pediatric Trauma", "custom.ptsTotal")}
              {!isPediatricPatient(root) ? <p className="field-hint">Pediatric Trauma is required when the patient is under 15 years.</p> : null}
              {PTS_ITEMS.map((item) => (
                <PointButtons key={item.key} item={item} row={row} ctx={ctx} points={PTS_POINTS} />
              ))}
            </div>
            <div className="ems-score-side">
              <ScoreCircle label="PTS" value={asText(row["custom.ptsTotal"])} />
            </div>
          </div>
        ) : null}
        {scoreTab === "apgar" ? (
          <div className="ems-score-layout">
            <div className="ems-ehr-fields">
              {categoryRequiredLabel("APGAR", "eVitals.32")}
              {!isInfantPatient(root) ? <p className="field-hint">APGAR is required when the patient is under 1 year.</p> : null}
              {APGAR_ITEMS.map((item) => (
                <PointButtons key={item.key} item={item} row={row} ctx={ctx} points={["0", "1", "2"]} />
              ))}
            </div>
            <div className="ems-score-side">
              <ScoreCircle label="APGAR" value={asText(row["eVitals.32"])} />
            </div>
          </div>
        ) : null}
      </>
    ),
    ecg: (
      <>
        {field(F.ecgType)}
        {field(F.ecgRhythm)}
        {field(F.ecgMethod)}
        {field(F.ecgNotes)}
        {field(F.stemi)}
      </>
    ),
    pain: (
      <>
        <div className="ems-field">
          <span className="ems-field-label">
            Type
            {requiredDot("eVitals.28")}
          </span>
          <div className="neris-single-choice-row">
            {(
              [
                [PAIN_NUMERIC, "Numeric"],
                [PAIN_FACES, "Faces"],
                [PAIN_FLACC, "FLACC"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`neris-single-choice-button${(asText(row["eVitals.28"]) || PAIN_NUMERIC) === value ? " selected" : ""}`}
                disabled={disabled}
                onClick={() => {
                  const clearFlacc = Object.fromEntries(FLACC_ITEMS.map((item) => [item.key, ""]));
                  const currentType = asText(row["eVitals.28"]) || PAIN_NUMERIC;
                  ctx.patch({
                    "eVitals.28": currentType === value ? "" : value,
                    "eVitals.27": "",
                    ...clearFlacc,
                  });
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {asText(row["eVitals.28"]) === PAIN_FLACC ? (
          <div className="ems-score-layout">
            <div className="ems-ehr-fields">
              {categoryRequiredLabel("Pain score", "eVitals.27")}
              {FLACC_ITEMS.map((item) => (
                <PointButtons key={item.key} item={item} row={row} ctx={ctx} points={["0", "1", "2"]} />
              ))}
            </div>
            <div className="ems-score-side">
              <ScoreCircle label="FLACC" value={pain} />
            </div>
          </div>
        ) : asText(row["eVitals.28"]) === PAIN_FACES ? (
          <div className="ems-score-layout">
            <div className="ems-pain-scale">
              {categoryRequiredLabel("Pain score", "eVitals.27")}
              <div className="ems-pain-faces" role="group" aria-label="Wong-Baker faces pain score">
                {FACE_SCORES.map((entry, index) => (
                  <button
                    key={entry.score}
                    type="button"
                    className={`ems-pain-face${pain === entry.score ? " selected" : ""}`}
                    disabled={disabled}
                    aria-label={`Pain ${entry.score}: ${entry.label}`}
                    onClick={() => ctx.patch({ "eVitals.27": pain === entry.score ? "" : entry.score })}
                  >
                    <WongBakerFace mood={index as 0 | 1 | 2 | 3 | 4 | 5} />
                    <strong>{entry.score}</strong>
                    <small>{entry.label}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="ems-score-side">
              <ScoreCircle label="Pain" value={pain} />
            </div>
          </div>
        ) : (
          <div className="ems-score-layout">
            <div className="ems-pain-scale">
              {categoryRequiredLabel("Pain score", "eVitals.27")}
              <div className="ems-pain-bars" role="group" aria-label="Pain score 0 to 10">
                {Array.from({ length: 11 }, (_, score) => (
                  <button
                    key={score}
                    type="button"
                    className={`ems-pain-bar${pain === String(score) ? " selected" : ""}`}
                    style={{ height: `${24 + score * 9}px`, background: `hsl(${120 - score * 12}, 65%, 46%)` }}
                    disabled={disabled}
                    aria-label={`Pain ${score}`}
                    onClick={() =>
                      ctx.patch({
                        "eVitals.27": pain === String(score) ? "" : String(score),
                        ...(!asText(row["eVitals.28"]) ? { "eVitals.28": PAIN_NUMERIC } : {}),
                      })
                    }
                  >
                    {score}
                  </button>
                ))}
              </div>
              <div className="ems-pain-ends">
                <span>No Pain</span>
                <span>Worst Pain</span>
              </div>
            </div>
            <div className="ems-score-side">
              <ScoreCircle label="Pain" value={pain} />
            </div>
          </div>
        )}
      </>
    ),
    stroke:
      strokeType === CPSS || strokeType === RACE ? (
        <>
          {categoryRequiredLabel("Stroke scale")}
          {field(F.strokeType)}
          <p className="field-hint">
            Same questions as the {strokeType === CPSS ? "Cincinnati" : "RACE"} form on the Forms tab. One answer is kept for the chart, and the
            result fills this vital set.
          </p>
          {strokeType === CPSS ? <CincinnatiPanel context={context} embedded /> : <RacePanel context={context} embedded />}
          <p className="ems-stroke-result">
            Result on this vital set: <strong>{strokeText(row) || "answer every question"}</strong>
          </p>
        </>
      ) : (
        <>
          {categoryRequiredLabel("Stroke scale")}
          {field(F.strokeType)}
          {field(F.strokeResult)}
          <div className="ems-num-grid">{number("eVitals.34", "Score")}</div>
          {field(F.reperfusion)}
        </>
      ),
  };

  const allUto = CATEGORIES.every((entry) => uto.includes(entry.id));
  const toggleUto = (category: VitalCategory) =>
    ctx.patch({ [VITALS_UTO_KEY]: uto.includes(category) ? uto.filter((entry) => entry !== category) : [...uto, category], "custom.vitalsUto": "" });
  const avpuChoice = AVPU_CHOICES.find((entry) => entry.value === asText(row["eVitals.26"]));
  const sideValue = asText(row["custom.vitalsSide"]);
  const positionChoice = POSITION_CHOICES.find((entry) => entry.value === asText(row["custom.vitalsPosition"]));

  return (
    <div className="ems-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="ems-vitals-modal" role="dialog" aria-label="Vital signs">
        <header className="ems-vitals-top">
          <button
            type="button"
            className={`ems-toggle-pill${pta ? " on" : ""}`}
            disabled={disabled}
            title="Prior to Arrival — another unit took these vitals"
            onClick={() =>
              ctx.patch(
                pta
                  ? { "eVitals.02": "9923001" }
                  : { "eVitals.02": "9923003", "eVitals.01": "" },
              )
            }
          >
            PTA
          </button>
          <div className="ems-vitals-top-field ems-vitals-time">
            {pta ? (
              <div className="ems-field">
                <span className="ems-field-label">Date / Time</span>
                <p className="ems-pta-time-note">Prior to Arrival — no time needed. Shows just before At Patient on the flowchart.</p>
              </div>
            ) : (
              field({ key: "eVitals.01", label: "Date / Time" })
            )}
          </div>
          <div className="ems-vitals-top-field ems-vitals-visual">
            <VisualMenu
              label="AVPU"
              disabled={disabled}
              summary={
                avpuChoice ? (
                  <span className={`ems-avpu-chip tone-${avpuChoice.tone}`}>
                    <strong>{avpuChoice.letter}</strong>
                    {avpuChoice.label}
                  </span>
                ) : (
                  <span className="ems-visual-placeholder">Choose</span>
                )
              }
            >
              {(close) => (
                <div className="ems-avpu-grid">
                  {AVPU_CHOICES.map((entry) => (
                    <button
                      key={entry.value}
                      type="button"
                      role="option"
                      aria-selected={asText(row["eVitals.26"]) === entry.value}
                      className={`ems-avpu-option tone-${entry.tone}${asText(row["eVitals.26"]) === entry.value ? " selected" : ""}`}
                      disabled={disabled}
                      onClick={() => {
                        ctx.patch({ "eVitals.26": asText(row["eVitals.26"]) === entry.value ? "" : entry.value });
                        close();
                      }}
                    >
                      <strong>{entry.letter}</strong>
                      <span>{entry.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </VisualMenu>
          </div>
          <div className="ems-vitals-top-field ems-vitals-visual">
            <VisualMenu
              label="Side"
              disabled={disabled}
              summary={
                sideValue ? (
                  <span className="ems-side-summary">
                    <HandIcon side={sideValue === "Right" ? "Right" : "Left"} />
                    {sideValue}
                  </span>
                ) : (
                  <span className="ems-visual-placeholder">Choose</span>
                )
              }
            >
              {(close) => (
                <div className="ems-side-grid">
                  {SIDE_CHOICES.map((entry) => (
                    <button
                      key={entry.value}
                      type="button"
                      role="option"
                      aria-selected={sideValue === entry.value}
                      className={`ems-side-option${sideValue === entry.value ? " selected" : ""}`}
                      disabled={disabled}
                      onClick={() => {
                        ctx.patch({ "custom.vitalsSide": sideValue === entry.value ? "" : entry.value });
                        close();
                      }}
                    >
                      <HandIcon side={entry.value} />
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
            </VisualMenu>
          </div>
          <div className="ems-vitals-top-field ems-vitals-visual">
            <VisualMenu
              label="Position"
              disabled={disabled}
              summary={
                positionChoice ? (
                  <span className="ems-pose-summary">
                    <PoseIcon pose={positionChoice.pose} />
                    {positionChoice.value}
                  </span>
                ) : (
                  <span className="ems-visual-placeholder">Choose</span>
                )
              }
            >
              {(close) => (
                <div className="ems-pose-grid">
                  {POSITION_CHOICES.map((entry) => (
                    <button
                      key={entry.value}
                      type="button"
                      role="option"
                      aria-selected={asText(row["custom.vitalsPosition"]) === entry.value}
                      className={`ems-pose-option${asText(row["custom.vitalsPosition"]) === entry.value ? " selected" : ""}`}
                      disabled={disabled}
                      onClick={() => {
                        ctx.patch({ "custom.vitalsPosition": asText(row["custom.vitalsPosition"]) === entry.value ? "" : entry.value });
                        close();
                      }}
                    >
                      <PoseIcon pose={entry.pose} />
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
            </VisualMenu>
          </div>
          <div className="ems-uto-menu">
            <button
              type="button"
              className={`ems-toggle-pill${uto.length ? " on" : ""}`}
              disabled={disabled}
              aria-expanded={utoOpen}
              title="Mark vital boxes Unable to Obtain"
              onClick={() => setUtoOpen((open) => !open)}
            >
              UTO{uto.length ? ` (${uto.length})` : ""}
            </button>
            {utoOpen ? (
              <div className="ems-uto-popup" role="dialog" aria-label="Unable to obtain">
                <strong>Unable to Obtain</strong>
                <p className="field-hint">Tick each vital you could not get.</p>
                <label className="ems-uto-option">
                  <input
                    type="checkbox"
                    checked={allUto}
                    onChange={() => ctx.patch({ [VITALS_UTO_KEY]: allUto ? [] : CATEGORIES.map((entry) => entry.id), "custom.vitalsUto": "" })}
                  />
                  All vitals
                </label>
                {CATEGORIES.map((entry) => (
                  <label key={entry.id} className="ems-uto-option">
                    <input type="checkbox" checked={uto.includes(entry.id)} onChange={() => toggleUto(entry.id)} />
                    {entry.label}
                    {required.has(entry.id) ? <span className="ems-required" aria-label="required" /> : null}
                  </label>
                ))}
                <button type="button" className="primary-button compact-button" onClick={() => setUtoOpen(false)}>
                  Done
                </button>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className="ems-icon-button"
            aria-label="Remove this vital set"
            disabled={disabled}
            onClick={() => {
              if (window.confirm("Remove this vital set?")) onDelete();
            }}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
          <button type="button" className="ems-ok-button" onClick={onClose}>
            <Check size={16} aria-hidden="true" /> OK
          </button>
        </header>
        <div className="ems-vitals-body">
          <nav className="ems-vitals-cats" aria-label="Vital categories">
            {CATEGORIES.map((entry) => {
              const isUto = uto.includes(entry.id);
              const summary = isUto ? "UTO" : summaryOf(entry.id, row);
              const done = isUto || vitalCategoryFilled(row, entry.id, root);
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-tint={entry.tint}
                  className={`ems-vitals-cat${category === entry.id ? " active" : ""}${summary ? " filled" : ""}`}
                  onClick={() => pick(entry.id)}
                >
                  <span className="ems-vitals-cat-icon" aria-hidden="true">
                    {entry.icon}
                  </span>
                  <span>
                    {entry.label}
                    {required.has(entry.id) ? <span className={`ems-required${done ? " done" : ""}`} aria-label="required" /> : null}
                  </span>
                  {summary ? <small>{summary}</small> : null}
                </button>
              );
            })}
            <p className="ems-vitals-total">
              Total {total} Vital{total === 1 ? "" : "s"}
            </p>
          </nav>
          <section className="ems-vitals-pane" aria-label={current.label}>
            <div className="ems-vitals-pane-head">
              <h3>{current.label}</h3>
              <button
                type="button"
                className={`ems-toggle-pill${uto.includes(category) ? " on" : ""}`}
                disabled={disabled}
                title={`Unable to obtain ${current.label.toLowerCase()}`}
                onClick={() => toggleUto(category)}
              >
                UTO
              </button>
            </div>
            {uto.includes(category) ? <p className="ems-ehr-na-message">Unable to obtain. Turn off UTO to record values.</p> : panes[category]}
          </section>
          {!uto.includes(category) && current.firstNumber ? (
            <div className="ems-keypad" aria-label="Number pad">
              {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "C"].map((keyText) => (
                <button key={keyText} type="button" disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={() => press(keyText)}>
                  {keyText}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
