import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Check, Trash2, X, ZoomIn, ZoomOut } from "lucide-react";
import { asText } from "../../ems/emsForm";
import { INJURY_TYPES, affectedArea, canMark, injuryType, marksPatch, withNote, type BodyMark } from "../../ems/emsAnatomy";
import type { EmsFieldContext } from "./EmsFields";
import { newRowId } from "./emsRows";

const COMMENT_KEY = "custom.assessmentComments";

type View = "front" | "back" | "left" | "right";
type Model = "male" | "female";

type Shape = { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number } | { kind: "rect"; x: number; y: number; w: number; h: number; r: number };

interface Zone {
  id: string;
  label: string;
  shape: Shape;
  areas: string[];
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({ kind: "ellipse", cx, cy, rx, ry });
const rect = (x: number, y: number, w: number, h: number, r = 6): Shape => ({ kind: "rect", x, y, w, h, r });

/** Arms and legs; `viewerLeft` is the patient side that shows on the viewer's left. */
function limbZones(viewerLeft: "L" | "R"): Zone[] {
  return (["L", "R"] as const).flatMap((s) => {
    const left = s === viewerLeft;
    const name = s === "L" ? "Left" : "Right";
    return [
      { id: `shoulder${s}`, label: `${name} Shoulder`, shape: ellipse(left ? 64 : 136, 90, 14, 11), areas: [`shoulder${s}`, `arm${s}`] },
      { id: `upperArm${s}`, label: `${name} Upper Arm`, shape: rect(left ? 48 : 136, 98, 16, 60, 7), areas: [`upperArm${s}`, `elbow${s}`, `arm${s}`] },
      { id: `lowerArm${s}`, label: `${name} Lower Arm`, shape: rect(left ? 42 : 142, 160, 16, 58, 7), areas: [`elbow${s}`, `lowerArm${s}`, `wrist${s}`, `arm${s}`] },
      { id: `hand${s}`, label: `${name} Hand`, shape: ellipse(left ? 48 : 152, 232, 9, 13), areas: [`hand${s}`, `handPalm${s}`, `handDorsal${s}`, `thumb${s}`, `wrist${s}`] },
      { id: `upperLeg${s}`, label: `${name} Upper Leg`, shape: rect(left ? 76 : 101, 224, 23, 86, 9), areas: [`upperLeg${s}`, `hip${s}`, `leg${s}`] },
      { id: `knee${s}`, label: `${name} Knee`, shape: ellipse(left ? 87 : 113, 318, 11, 9), areas: [`knee${s}`, `leg${s}`] },
      { id: `lowerLeg${s}`, label: `${name} Lower Leg`, shape: rect(left ? 78 : 103, 326, 19, 74, 8), areas: [`lowerLeg${s}`, `ankle${s}`, `leg${s}`] },
      { id: `foot${s}`, label: `${name} Foot`, shape: ellipse(left ? 86 : 114, 410, 13, 8), areas: [`foot${s}`, `ankle${s}`] },
    ];
  });
}

/** Front: the patient faces you, so the patient's right is on your left. */
const FRONT: Zone[] = [
  { id: "head", label: "Head / Face", shape: ellipse(100, 36, 22, 28), areas: ["head", "face", "eyeR", "eyeL"] },
  { id: "neck", label: "Neck", shape: rect(90, 62, 20, 18, 4), areas: ["neck"] },
  { id: "chestR", label: "Right Chest", shape: rect(72, 80, 28, 58), areas: ["chestRA", "chestGA", "chestRS"] },
  { id: "chestL", label: "Left Chest", shape: rect(100, 80, 28, 58), areas: ["chestLA", "chestGA", "chestLS"] },
  { id: "abdRU", label: "Right Upper Abdomen", shape: rect(74, 138, 26, 30, 2), areas: ["abdRUQ", "abdEpi", "abdGen"] },
  { id: "abdLU", label: "Left Upper Abdomen", shape: rect(100, 138, 26, 30, 2), areas: ["abdLUQ", "abdEpi", "abdGen"] },
  { id: "abdRL", label: "Right Lower Abdomen", shape: rect(74, 168, 26, 30, 2), areas: ["abdRLQ", "abdPeri", "abdGen"] },
  { id: "abdLL", label: "Left Lower Abdomen", shape: rect(100, 168, 26, 30, 2), areas: ["abdLLQ", "abdPeri", "abdGen"] },
  { id: "pelvis", label: "Pelvis", shape: rect(74, 198, 52, 26, 8), areas: ["pelvis", "hipR", "hipL"] },
  ...limbZones("R"),
];

/** Back: you see the patient's back, so the patient's left is on your left. */
const BACK: Zone[] = [
  { id: "head", label: "Head", shape: ellipse(100, 36, 22, 28), areas: ["head"] },
  { id: "neck", label: "Neck (Cervical)", shape: rect(90, 62, 20, 18, 4), areas: ["cervL", "cervM", "cervR", "neck"] },
  { id: "upperBackL", label: "Left Upper Back", shape: rect(72, 80, 28, 58), areas: ["thorL", "thorM", "chestLP", "chestGP"] },
  { id: "upperBackR", label: "Right Upper Back", shape: rect(100, 80, 28, 58), areas: ["thorR", "thorM", "chestRP", "chestGP"] },
  { id: "lowerBackL", label: "Left Lower Back", shape: rect(74, 138, 26, 40, 2), areas: ["lumbL", "lumbM", "flankL", "backGen"] },
  { id: "lowerBackR", label: "Right Lower Back", shape: rect(100, 138, 26, 40, 2), areas: ["lumbR", "lumbM", "flankR", "backGen"] },
  { id: "sacral", label: "Sacral", shape: rect(74, 178, 52, 20, 2), areas: ["sacL", "sacM", "sacR"] },
  { id: "buttocks", label: "Buttocks / Pelvis", shape: rect(74, 198, 52, 26, 8), areas: ["pelvis", "hipL", "hipR"] },
  ...limbZones("L"),
];

/** Left side: the patient's left side, facing your left. The arm is drawn last so it sits over the body. */
const LEFT: Zone[] = [
  { id: "head", label: "Head / Face", shape: ellipse(100, 36, 22, 28), areas: ["head", "face", "eyeL"] },
  { id: "neck", label: "Neck", shape: rect(92, 62, 18, 18, 4), areas: ["neck", "cervL"] },
  { id: "chestFront", label: "Chest (side)", shape: rect(84, 80, 22, 58, 8), areas: ["chestLS", "chestLA"] },
  { id: "upperBack", label: "Upper Back", shape: rect(106, 80, 18, 58, 8), areas: ["thorL", "chestLP"] },
  { id: "abdomen", label: "Abdomen (side)", shape: rect(84, 138, 22, 60, 4), areas: ["abdLUQ", "abdLLQ", "abdGen"] },
  { id: "lowerBack", label: "Lower Back / Flank", shape: rect(106, 138, 18, 60, 4), areas: ["lumbL", "flankL", "sacL"] },
  { id: "hip", label: "Hip", shape: rect(86, 198, 38, 28, 10), areas: ["hipL", "pelvis"] },
  { id: "upperLeg", label: "Upper Leg", shape: rect(90, 224, 26, 86, 10), areas: ["upperLegL", "legL"] },
  { id: "knee", label: "Knee", shape: ellipse(103, 318, 12, 9), areas: ["kneeL", "legL"] },
  { id: "lowerLeg", label: "Lower Leg", shape: rect(93, 326, 20, 74, 8), areas: ["lowerLegL", "ankleL", "legL"] },
  { id: "foot", label: "Foot", shape: ellipse(94, 410, 18, 8), areas: ["footL", "ankleL"] },
  { id: "arm", label: "Arm", shape: rect(96, 86, 14, 132, 7), areas: ["shoulderL", "upperArmL", "elbowL", "lowerArmL", "wristL", "armL"] },
  { id: "hand", label: "Hand", shape: ellipse(103, 228, 8, 12), areas: ["handL", "handPalmL", "handDorsalL", "thumbL"] },
];

function swapSide(areaId: string): string {
  const quadrant = areaId.match(/^abd([LR])(UQ|LQ)$/);
  if (quadrant) return `abd${quadrant[1] === "L" ? "R" : "L"}${quadrant[2]}`;
  const chest = areaId.match(/^chest([LR])([APS])$/);
  if (chest) return `chest${chest[1] === "L" ? "R" : "L"}${chest[2]}`;
  const last = areaId.slice(-1);
  if (last !== "L" && last !== "R") return areaId;
  const swapped = `${areaId.slice(0, -1)}${last === "L" ? "R" : "L"}`;
  return affectedArea(swapped) ? swapped : areaId;
}

function mirror(shape: Shape): Shape {
  return shape.kind === "ellipse" ? { ...shape, cx: 200 - shape.cx } : { ...shape, x: 200 - shape.x - shape.w };
}

const RIGHT: Zone[] = LEFT.map((zone) => ({ ...zone, shape: mirror(zone.shape), areas: zone.areas.map(swapSide) }));

const VIEWS: { id: View; label: string; zones: Zone[] }[] = [
  { id: "front", label: "Front", zones: FRONT },
  { id: "back", label: "Back", zones: BACK },
  { id: "left", label: "Left Side", zones: LEFT },
  { id: "right", label: "Right Side", zones: RIGHT },
];

/** Female model: narrower shoulders and arms, wider pelvis and hips (front and back only). */
function shapeFor(zone: Zone, view: View, model: Model): Shape {
  if (model === "male" || view === "left" || view === "right") return zone.shape;
  const shape = zone.shape;
  const towardCenter = (x: number) => (x < 100 ? x + 4 : x - 4);
  if (/^(shoulder|upperArm|lowerArm|hand)[LR]$/.test(zone.id)) {
    return shape.kind === "ellipse" ? { ...shape, cx: towardCenter(shape.cx) } : { ...shape, x: towardCenter(shape.x + shape.w / 2) - shape.w / 2 };
  }
  if ((zone.id === "pelvis" || zone.id === "buttocks") && shape.kind === "rect") return { ...shape, x: shape.x - 5, w: shape.w + 10, r: 14 };
  if (/^upperLeg[LR]$/.test(zone.id) && shape.kind === "rect") return { ...shape, x: shape.x < 100 ? shape.x - 3 : shape.x, w: shape.w + 3 };
  return shape;
}

const COLORS = ["#dc2626", "#2563eb", "#16a34a", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#65a30d", "#ea580c", "#4f46e5"];
const colorFor = (injuryId: string) => COLORS[Math.max(0, INJURY_TYPES.findIndex((injury) => injury.id === injuryId)) % COLORS.length];

function ShapeEl({ shape, className }: { shape: Shape; className: string }) {
  return shape.kind === "ellipse" ? (
    <ellipse className={className} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />
  ) : (
    <rect className={className} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} />
  );
}

/**
 * Anatomical Assessment pop-up (ESO-style body picture, simple flat drawing): injury types on the left, front/back/side views,
 * male/female model and zoom. Pick an injury type, click the body, pick the affected area; OK adds the findings to the assessment.
 */
export function AnatomicalDialog({ context, onClose }: { context: EmsFieldContext; onClose: () => void }) {
  const [view, setView] = useState<View>("front");
  const [model, setModel] = useState<Model>("male");
  const [zoom, setZoom] = useState(false);
  const [injuryId, setInjuryId] = useState("");
  const [marks, setMarks] = useState<BodyMark[]>([]);
  const [pending, setPending] = useState<{ zone: Zone; x: number; y: number } | null>(null);
  const [hint, setHint] = useState("");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zones = VIEWS.find((entry) => entry.id === view)?.zones ?? FRONT;
  const counts = useMemo(() => {
    const result = new Map<string, number>();
    for (const mark of marks) result.set(mark.injuryId, (result.get(mark.injuryId) ?? 0) + 1);
    return result;
  }, [marks]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (pending) setPending(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const clickZone = (zone: Zone, event: MouseEvent<SVGElement>) => {
    if (context.disabled) return;
    if (!injuryId) {
      setHint("Pick an injury type on the left first.");
      return;
    }
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    setHint("");
    setPending({ zone, x: point.x, y: point.y });
  };

  const placeMark = (areaId: string) => {
    if (!pending) return;
    setMarks((current) => [...current, { id: newRowId(), view, x: pending.x, y: pending.y, injuryId, areaId }]);
    setPending(null);
  };

  const save = () => {
    if (marks.length > 0) {
      const { patch, note } = marksPatch(context.payload, marks);
      context.patch({ ...patch, ...(note ? { [COMMENT_KEY]: withNote(asText(context.payload[COMMENT_KEY]), note) } : {}) });
    }
    onClose();
  };

  const injury = injuryType(injuryId);

  return (
    <div className="ems-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="ems-anat-modal" role="dialog" aria-label="Anatomical Assessment">
        <header className="ems-picker-header">
          <h2>Anatomical Assessment</h2>
          <button type="button" className="ems-icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-anat-body">
          <ul className="ems-anat-injuries" aria-label="Injury types">
            {INJURY_TYPES.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className={`ems-anat-injury${entry.id === injuryId ? " selected" : ""}`}
                  disabled={context.disabled}
                  onClick={() => {
                    setInjuryId(entry.id);
                    setHint("");
                  }}
                >
                  <span className="ems-anat-swatch" style={{ background: colorFor(entry.id) }} aria-hidden="true" />
                  <span>{entry.label}</span>
                  {counts.get(entry.id) ? <strong className="ems-anat-count">{counts.get(entry.id)}</strong> : null}
                </button>
              </li>
            ))}
          </ul>
          <div className="ems-anat-stage">
            <div className="ems-anat-toolbar">
              <div className="neris-single-choice-row" role="group" aria-label="View">
                {VIEWS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`neris-single-choice-button${entry.id === view ? " selected" : ""}`}
                    onClick={() => {
                      setView(entry.id);
                      setPending(null);
                    }}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
              <div className="neris-single-choice-row" role="group" aria-label="Model">
                {(["male", "female"] as const).map((entry) => (
                  <button key={entry} type="button" className={`neris-single-choice-button${entry === model ? " selected" : ""}`} onClick={() => setModel(entry)}>
                    {entry === "male" ? "Male" : "Female"}
                  </button>
                ))}
              </div>
              <button type="button" className="secondary-button compact-button maintenance-icon-button" onClick={() => setZoom((current) => !current)}>
                {zoom ? <ZoomOut size={14} aria-hidden="true" /> : <ZoomIn size={14} aria-hidden="true" />} {zoom ? "Zoom Out" : "Zoom In"}
              </button>
            </div>
            <p className="field-hint ems-anat-hint">
              {hint ||
                (injury
                  ? `Click the body where the ${injury.label.toLowerCase()} is, then pick the area.`
                  : "Pick an injury type, click the body, then pick the affected area.")}
            </p>
            <div className={`ems-anat-canvas${zoom ? " zoomed" : ""}`}>
              <svg ref={svgRef} viewBox="0 0 200 440" className="ems-anat-svg" role="img" aria-label={`${model} body, ${view} view`}>
                {model === "female" && (view === "front" || view === "back") ? <ellipse className="ems-anat-hair" cx={100} cy={40} rx={27} ry={34} /> : null}
                {zones.map((zone) => (
                  <g key={zone.id} onClick={(event) => clickZone(zone, event)}>
                    <title>{zone.label}</title>
                    <ShapeEl shape={shapeFor(zone, view, model)} className="ems-anat-zone" />
                  </g>
                ))}
                {view === "front" ? (
                  <>
                    <circle className="ems-anat-feature" cx={92} cy={32} r={2} />
                    <circle className="ems-anat-feature" cx={108} cy={32} r={2} />
                  </>
                ) : null}
                {marks
                  .filter((mark) => mark.view === view)
                  .map((mark) => (
                    <circle key={mark.id} className="ems-anat-mark" cx={mark.x} cy={mark.y} r={4} fill={colorFor(mark.injuryId)}>
                      <title>
                        {injuryType(mark.injuryId)?.label}: {affectedArea(mark.areaId)?.label}
                      </title>
                    </circle>
                  ))}
                {pending ? <circle className="ems-anat-pending" cx={pending.x} cy={pending.y} r={5} /> : null}
              </svg>
              <span className="ems-anat-orientation">{view === "front" ? "Patient's right ← → Patient's left" : view === "back" ? "Patient's left ← → Patient's right" : ""}</span>
            </div>
          </div>
          <aside className="ems-anat-side">
            {pending ? (
              <div className="ems-anat-choices">
                <h3>{pending.zone.label}</h3>
                <p className="field-hint">Affected area for {injury?.label}:</p>
                {pending.zone.areas.map((areaId) => {
                  const area = affectedArea(areaId);
                  if (!area) return null;
                  const allowed = canMark(areaId, injuryId);
                  return (
                    <button
                      key={areaId}
                      type="button"
                      className="ems-anat-choice"
                      disabled={!allowed}
                      title={allowed ? "" : `NEMSIS has no "${injury?.label}" finding for this area.`}
                      onClick={() => placeMark(areaId)}
                    >
                      {area.label}
                    </button>
                  );
                })}
                <button type="button" className="secondary-button compact-button" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            ) : null}
            <h3>Marked ({marks.length})</h3>
            {marks.length === 0 ? <p className="field-hint">Nothing marked yet.</p> : null}
            <ul className="ems-anat-marks">
              {marks.map((mark) => (
                <li key={mark.id}>
                  <span className="ems-anat-swatch" style={{ background: colorFor(mark.injuryId) }} aria-hidden="true" />
                  <span>
                    {affectedArea(mark.areaId)?.label}: {injuryType(mark.injuryId)?.label}
                  </span>
                  <button
                    type="button"
                    className="secondary-button compact-button ems-row-remove"
                    aria-label="Remove mark"
                    onClick={() => setMarks((current) => current.filter((entry) => entry.id !== mark.id))}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
        <footer className="ems-picker-footer">
          <span className="field-hint">OK adds these findings to the assessment. Counts and &quot;Other&quot; go into the assessment comments.</span>
          <button type="button" className="ems-ok-button" disabled={context.disabled} onClick={save}>
            <Check size={16} aria-hidden="true" /> OK
          </button>
        </footer>
      </div>
    </div>
  );
}
