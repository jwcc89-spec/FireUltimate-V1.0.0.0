import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2, H3,
  Pill, Row, Stack, Table, Text, useHostTheme, useState,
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
  files?: string;
  checks?: string;
  gate?: string;
}

interface StageDef { id: string; name: string; summary: string; steps: Step[] }

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0 && npm run lint && npm run build && npm test";
const NOTES = "docs/meetings/2026-12-17-firstdue-demo-notes.md";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: `From the FirstDue meeting (${NOTES}, Part 2 bullets 8, 10, 30). An exposure is something a firefighter is exposed to or injured by, linked to a call, incident, inspection, or training, and listed on the person.`,
    steps: [
      { n: "0.1", title: "Record the FirstDue notes and open this plan", status: "Done",
        problem: "Exposure and health ideas had no plan.",
        why: "Exposures are entered in many places and must end up on one person record.",
        fix: "This canvas, created December 20, 2026. The shared exposure record itself is Shared foundations Stage 6.",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None." },
      { n: "0.2", title: "Exposure types and privacy rule", status: "Done",
        problem: "No exposure type list or read rule exists.",
        why: "Exposure records are personal health data.",
        fix: "Decided December 21, 2026. Starting types include back injury, needle stick, OPIM in the mouth, and bed bugs; admins can add more. By default the member and admins can read a member's exposures. A company officer, or anyone attached to that exposure report, can read that report. A health/safety officer can read when an admin grants that permission.",
        who: "Operator decided; agent recorded.",
        done: "Types and read rule recorded; Shared foundations 6.1 can be designed.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Where exposures are entered",
    summary: "Each report type gets a 'Personnel exposures' section that writes to the shared record. Named so it is not confused with NERIS 'exposures' (nearby property exposed to fire).",
    steps: [
      { n: "1.1", title: "EMS chart (P2-8)", status: "New",
        problem: "The EMS chart has work-related exposure fields (eOther.05, eOther.06) but nothing links to the member.",
        why: "Blood and body fluid exposures happen on EMS calls.",
        fix: "Personnel exposures section on the chart: member(s), type, time, note. Saves to the shared record with the chart as source. Pre-fills the crew and times from the chart. Keeps the NEMSIS eOther fields as they are.",
        who: "Agent after Shared foundations 6.1.",
        done: "An exposure on a made-up chart shows on the member's exposure list.",
        files: "src/pages/ems/, server/modules/exposures.mjs.",
        checks: `${VERIFY}. NEMSIS export unchanged.`,
        gate: "Depends on Shared foundations 6.1." },
      { n: "1.2", title: "NERIS report (P2-8)", status: "New",
        problem: "NERIS casualties cover injuries for NERIS; nothing writes member exposures.",
        why: "Smoke and products-of-combustion exposures happen on fires.",
        fix: "Personnel exposures section on the NERIS report (outside the NERIS payload, like department custom fields). Pre-fills personnel on units and times. NERIS export unchanged.",
        who: "Agent.",
        done: "An exposure on a test NERIS report shows on each named member.",
        files: "src/pages/NerisReportFormPage.tsx, server/modules/exposures.mjs.",
        checks: `${VERIFY}. NERIS export tests unchanged.`,
        gate: "Depends on Shared foundations 6.1." },
      { n: "1.3", title: "Fire inspections (P2-8)", status: "New",
        problem: "Inspectors can be exposed too, and inspections have no section for it.",
        why: "The notes list inspections as an exposure source.",
        fix: "Personnel exposures section on the inspection screen.",
        who: "Agent.",
        done: "An inspection exposure shows on the inspector's list.",
        files: "src/pages/prevention/InspectionScreen.tsx.",
        checks: `${VERIFY}.`,
        gate: "Depends on Shared foundations 6.1." },
      { n: "1.4", title: "Command 360 and training (P2-10, P2-30)", status: "New",
        problem: "Command 360 and the future Training module will also produce exposures.",
        why: "From the notes: exposures are also on the command board, and health and wellness links to training.",
        fix: "Command 360 4.3 writes exposures from the board. Training writes them when a Training module exists.",
        who: "Agent with those plans.",
        done: "Board and training exposures land on the same person list.",
        gate: "Depends on Command 360 Stage 4 and a Training module." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Person record and the health and wellness module",
    summary: "All exposures listed on the person; a module for the health or safety officer (P2-30).",
    steps: [
      { n: "2.1", title: "Exposures tab on the person page", status: "New",
        problem: "There is no exposure history per member.",
        why: "From the notes: in the personnel view all exposures are listed.",
        fix: "Exposures tab on the Personnel Management person page (Personnel and scheduling 1.1): date, type, source with link, other personnel present. Read rule from 0.2.",
        who: "Agent.",
        done: "A member sees their own list; a member without rights cannot see another's.",
        files: "src/pages/personnel/, server/modules/exposures.mjs.",
        checks: `${VERIFY}. node --test for the read rule.`,
        gate: "Depends on Personnel and scheduling 1.1." },
      { n: "2.2", title: "Health and wellness module", status: "New",
        problem: "No place for the health or safety officer to see exposures across the department.",
        why: "From the notes: the health and wellness module is based on exposures and exposure types, and fills in times and other personnel automatically.",
        fix: "Module page: exposures by type, date, station, and person; follow-up status; export for the member's records. PPE exposure events from Logistics 5.1 feed it. Reports through Analytics (Injuries and exposures dashboard, Analytics 3.1).",
        who: "Agent; operator click-check.",
        done: "The health officer filters smoke exposures for last quarter and exports them.",
        files: "New src/pages/health/, server/modules/exposures.mjs.",
        checks: `${VERIFY}.`,
        gate: "Health and wellness menu switch (Shared foundations Stage 4)." },
    ],
  },
];

const decided = [
  ["2026-12-20", "One record", "Exposures from EMS, NERIS, inspections, Command 360, and training all link to the person."],
  ["2026-12-20", "Name", "Screens say 'Personnel exposures' so they are not confused with NERIS exposures (nearby property)."],
  ["2026-12-21", "Types", "Starting examples: back injury, needle stick, OPIM in the mouth, bed bugs. Admins can add more types."],
  ["2026-12-21", "Who can read", "The member and admins by default. A company officer or anyone attached to that exposure report can read that report. A health/safety officer can read when an admin grants that permission."],
];

const stillOpen = [
  ["Follow-up (before 2.2)", "Track medical follow-up (for example post-exposure testing) or only the record?"],
];

const dependsOn = [
  ["Shared foundations Stage 6", "The exposure record"],
  ["Shared foundations Stage 4", "Health and wellness menu switch"],
  ["Personnel and scheduling 1.1", "Person page with an Exposures tab"],
  ["Logistics plan 5.1", "PPE exposure events feed the same record"],
];

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <Text size="small" tone="secondary"><Text as="span" weight="semibold">{label}: </Text>{value}</Text>;
}

function StepCard({ s }: { s: Step }) {
  return (
    <Card collapsible defaultOpen={s.status === "Next" || s.status === "Updated" || s.status === "New"}>
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next"}>{s.status ? `Step ${s.n} · ${s.status}` : `Step ${s.n}`}</Pill>}>{s.title}</CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">The fix: </Text>{s.fix}</Text>
          <Divider />
          <Line label="Files to touch" value={s.files} />
          <Line label="Checks" value={s.checks} />
          <Line label="Gate" value={s.gate} />
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
          </Row>
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", ...stages.map((s) => `Stage ${s.id}`), "Decisions", "Data safety", "Parked & future"];
  const [tab, setTab] = useState<string>("Start here");
  const st = stages.find((s) => `Stage ${s.id}` === tab);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview mode (exposure list and person tab) → B4; real tables wait for Shared foundations 6.1 · Earlier: December 21, 2026 (Chicago) · Types and privacy recorded · Branch feature/demo-modules (planning) · Planning only · Next waits on Shared foundations 6.1</Text>
        <H1>Fire Ultimate — Exposures and health and wellness plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Shared foundations 6.1">
        Types and the read rule are recorded. Shared foundations 6.1 designs the exposure record. Follow-up tracking is still open before Stage 2.2.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Exposures entered on EMS charts, NERIS reports, inspections, Command 360, and training all land on one record per member, and a health and wellness module reports on them.</Text>
          <Text size="small" tone="secondary">Source: {NOTES} (Part 2 bullets 8, 10, 30).</Text>
          <H3>Needs these first</H3>
          <Table headers={["Plan and step", "Why"]} rows={dependsOn} striped />
        </Stack>
      )}
      {st && (
        <Stack gap={10}>
          <H2>{st.name}</H2>
          <Text tone="secondary">{st.summary}</Text>
          {st.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["Personal health data", "Read by the member, admins, people attached to that exposure report, and a health/safety officer the admin grants. Access is logged."],
            ["Tenant isolation", "Exposures belong to one department."],
            ["Reports untouched", "NERIS and NEMSIS exports do not change."],
            ["Schema", "The exposure table waits for approval (Shared foundations 6.1). Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app with made-up data."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Medical surveillance and annual physicals", "Not in the notes; possible later module."],
            ["Training exposures", "Needs a Training module."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
