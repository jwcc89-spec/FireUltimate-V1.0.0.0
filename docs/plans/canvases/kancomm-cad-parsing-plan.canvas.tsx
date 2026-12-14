import {
  Callout,
  Card,
  CardBody,
  CardHeader,
  Divider,
  H1,
  H2,
  Pill,
  Row,
  Stack,
  Table,
  Text,
  useHostTheme,
  useState,
} from "cursor/canvas";

interface Step {
  n: string;
  title: string;
  status?: "Done" | "Next" | "Updated" | "New";
  problem: string;
  why: string;
  fix: string;
  who: string;
  done: string;
}

interface StageDef {
  id: string;
  name: string;
  summary: string;
  steps: Step[];
}

const stages: StageDef[] = [
  {
    id: "A",
    name: "Stage A — Lock the KANCOMM format from real samples",
    summary:
      "Fixtures and field map from the three Dec 7, 2026 R&R emails for call 2026-00007418.",
    steps: [
      {
        n: "A1",
        title: "Normalize the three sample emails into plain-text fixtures",
        status: "Done",
        problem: "Jammed and spaced HTML variants for the same call.",
        why: "Parser must accept both shapes.",
        fix: "Added kancommFixtures.ts (jammed, spaced, duplicate).",
        who: "Agent",
        done: "Fixtures load in unit tests.",
      },
      {
        n: "A2",
        title: "Write the exact field map for this email shape",
        status: "Done",
        problem: "KANCOMM is not semicolon-section mail.",
        why: "Wrong mapping creates unusable drafts.",
        fix: "parseKancommDispatch: dispatch 2026-00007418 → incident 26-00007418; type Fire; address + occupancy; receivedAt 24h; KB211 match-only.",
        who: "Agent",
        done: "Unit tests pass for jammed and spaced.",
      },
    ],
  },
  {
    id: "B",
    name: "Stage B — Profile switch: ICOMM vs KANCOMM",
    summary: "Admin picks ICOMM or KANCOMM. Crescent stays ICOMM. Occupancy column added.",
    steps: [
      {
        n: "B1",
        title: "ICOMM / KANCOMM profile control + Occupancy field",
        status: "Done",
        problem: "Need selectable profiles and a place for Edison School.",
        why: "Operator wants click ICOMM or KANCOMM; occupancy is a real field.",
        fix: "dispatchProfile + kancommCallSign in incidentNumberExtractJson (no profile schema). Incident.occupancy migration. Create/detail UI + API.",
        who: "Agent",
        done: "Profile UI on Incident Parsing; occupancy on incidents.",
      },
      {
        n: "B2",
        title: "KANCOMM tolerant parser",
        status: "Done",
        problem: "Jammed city/place and bracket variants.",
        why: "Duplicate R&R fan-out must parse.",
        fix: "Client + server kancommParse; jammed-first city/occupancy split.",
        who: "Agent",
        done: "Jammed and spaced fixtures parse identically.",
      },
    ],
  },
  {
    id: "C",
    name: "Stage C — One call, many emails",
    summary: "Same dispatch number → one Draft; KANCOMM skips Crescent renumber series.",
    steps: [
      {
        n: "C1",
        title: "Merge by CAD dispatch number; incident yy-########",
        status: "Done",
        problem: "Three emails one call; number format yy-8digits.",
        why: "No duplicate incidents; correct Kankakee number.",
        fix: "cadIngestApplyKancommIncident + saveMatchedKancommIncident sets incidentNumber and does not run Crescent renumber.",
        who: "Agent",
        done: "Ingest path wired for dispatchProfile=kancomm.",
      },
      {
        n: "C2",
        title: "Update path overwrites mapped fields",
        status: "Done",
        problem: "Nothing must stay locked for KANCOMM updates.",
        why: "Duplicate/later R&R should refresh Draft fields.",
        fix: "KANCOMM update writes address, occupancy, type, receivedAt, numbers, and dispatcher notes. KB211 is not stored as a unit.",
        who: "Agent",
        done: "Update path implemented in saveMatchedKancommIncident.",
      },
    ],
  },
  {
    id: "D",
    name: "Stage D — Verification and operator click-check",
    summary: "Tests + PR to submenu/neris-golive-cifpd for operator push and click check.",
    steps: [
      {
        n: "D1",
        title: "Regression fixtures",
        status: "Done",
        problem: "Crescent must not change.",
        why: "Cross-center risk.",
        fix: "kancommParse.test.ts; existing ICOMM ruleEngine tests still run.",
        who: "Agent",
        done: "KANCOMM + ICOMM unit tests green.",
      },
      {
        n: "D1b",
        title: "Clean sample text for HTML-only emails",
        status: "Done",
        problem: "Kankakee sends a single text/html quoted-printable body, so Incident Parsing showed the whole raw email.",
        why: "Admins could not see or check the dispatch lines.",
        fix: "Client and server extractors fall back to the text/html part (decoded, tags stripped) only when no text/plain part exists. KANCOMM profile hides the semicolon mapper and shows the clean dispatch text.",
        who: "Agent",
        done: "Kankakee sample reduces to the two dispatch lines; Crescent text/plain tests unchanged.",
      },
      {
        n: "D1c",
        title: "Parse R&R bodies with dispatcher notes",
        status: "Done",
        problem: "Live emails can put note lines between the address and the [CAD KB211] line, so Preview stayed red.",
        why: "Short two-line samples worked; longer Automatic R&R bodies did not.",
        fix: "Find ALARM address line and KB211 bracket line separately; keep middle lines as notes; ignore ***date*** markers and trailing phone after the bracket.",
        who: "Agent",
        done: "Sherwin Williams sample parses; short Edison fixtures still pass.",
      },
      {
        n: "D1d",
        title: "Raw Email saved notice vs live parse",
        status: "Done",
        problem: "Raw Email kept the old red failure after Incident Parsing Preview was already correct.",
        why: "That line is the result stamped when the email first arrived.",
        fix: "Label it as the saved result. POST /api/cad/emails/:id/reprocess plus a Reprocess button refreshes it.",
        who: "Agent",
        done: "Merged as PR #65. Operator still clicks Reprocess on old rows.",
      },
      {
        n: "D2",
        title: "Operator click-check on shared staging",
        status: "Done",
        problem: "No separate Kankakee staging host.",
        why: "Operator merges/pushes and verifies on staging.",
        fix: "Merged to submenu/neris-golive-cifpd; Preview + Reprocess verified on kankakee.staging (2026-12-09), including MENTAL CASE, multi-bracket KB211, and intersection BATTERY.",
        who: "Operator",
        done: "Checklist passed on staging for kankakee tenant.",
      },
      {
        n: "D3",
        title: "Live variance follow-ups after click-check",
        status: "Done",
        problem: "Real emails used FIRE:STRUCTURE, MENTAL CASE, and intersection addresses the first parser shapes missed.",
        why: "Unrecognized body blocked Reprocess and incident create.",
        fix: "Exact Initial Dispatch Code; multi-word codes; pick KB211 when not first bracket; intersection lines with no house number.",
        who: "Agent + Operator",
        done: "Unit fixtures + staging Reprocess green for the sample set.",
      },
    ],
  },
];

const decided = [
  ["Occupancy", "New Incident.occupancy column (migration 20261207180000). Edison School goes here."],
  ["Incident number", "26-00007418 (yy-########) from 2026-00007418."],
  ["KB211", "Match-only agency call sign. Not apparatus, not notes."],
  ["Initial Dispatch Code", "Shown exactly as in the email (FIRE:STRUCTURE, MENTAL CASE, BATTERY, ALARM:FIRE)."],
  ["Staging", "No separate kankakee host; PR to submenu/neris-golive-cifpd; operator click-checks."],
  ["Schema for profile", "dispatchProfile stored in incidentNumberExtractJson — no CadParsingSettings column."],
  ["Crescent", "ICOMM path unchanged when profile is icomm/default."],
  ["HTML-only emails", "Use the text/html body only when no text/plain part exists, so Crescent's text/plain mail reads the same as before."],
  ["Notes body", "Dispatcher lines between address and CAD bracket become dispatchNotes. Trailing phone after the bracket is ignored for now."],
  ["Raw Email notice", "headersJson._fuIngest is the saved ingest result. Reprocess updates it. Preview does not."],
  ["Multi-word / intersection", "MENTAL CASE and no-house-number intersections (BATTERY E COURT ST @ …) are valid first lines. Prefer KB211 bracket when several agencies share the line."],
  ["Incidents table", "CAD code column is Initial Dispatch Code. NERIS queue keeps Incident Type as the NERIS primary type."],
];

const stillOpen = [
  ["Occupancy migration", "Apply 20261207180000 on staging Neon if Incidents still shows Unexpected incidents list error."],
  ["Callback phone", "Trailing phone after the CAD bracket, such as (877) 206-9141, is ignored. Map it to callback later if wanted."],
  ["Header label parsing", "Optional later: Subject and Date headers. KANCOMM already reads the body."],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card>
      <CardHeader trailing={s.status ? <Pill active={s.status === "Next"}>{s.status}</Pill> : null}>
        {s.n}. {s.title}
      </CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">Problem: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">Fix: </Text>{s.fix}</Text>
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Stage A", "Stage B", "Stage C", "Stage D", "Decisions"] as const;
  type Tab = (typeof tabs)[number];
  const [tab, setTab] = useState<Tab>("Start here");
  const stageFor: Record<string, string> = { "Stage A": "A", "Stage B": "B", "Stage C": "C", "Stage D": "D" };
  const stage = stages.find((s) => s.id === stageFor[tab]);

  return (
    <Stack gap={18} style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated Dec 9, 2026 (America/Chicago) — Stage D click-check passed on kankakee.staging; live variance fixes merged.</Text>
        <H1>Fire Ultimate — KANCOMM CAD parsing plan</H1>
      </Stack>
      <Row gap={6} wrap>
        {tabs.map((t) => (
          <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>
        ))}
      </Row>
      <Divider />
      {tab === "Start here" ? (
        <Stack gap={12}>
          <Callout tone="info" title="Status">
            Stage D complete. Preview, Reprocess, Initial Dispatch Code, and Incidents/NERIS ModuleTable verified on kankakee.staging. Apply occupancy migration only if Incidents is still red. Parked: callback phone after the CAD bracket.
          </Callout>
          <Callout tone="warning" title="Hard constraints">
            Crescent/ICOMM unchanged. Migration required for occupancy before staging works.
          </Callout>
        </Stack>
      ) : null}
      {stage ? (
        <Stack gap={10}>
          <H2>{stage.name}</H2>
          <Text tone="secondary">{stage.summary}</Text>
          {stage.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      ) : null}
      {tab === "Decisions" ? (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      ) : null}
    </Stack>
  );
}
