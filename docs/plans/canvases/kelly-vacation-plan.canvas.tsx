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
    id: "1",
    name: "Batch 1 — Kelly Settings, Set Personnel Rotation, Kelly Personnel",
    summary: "Replace the per-person Kelly rules with one rotation per shift and named slots, and fix the Kelly list on Trades.",
    steps: [
      {
        n: "1.1",
        title: "Per-shift Kelly settings and slot assignments",
        status: "Done",
        problem: "Each person had their own Kelly rule; the department plans Kelly days as one 14-shift rotation per shift with 2 slots, like the Excel sheet.",
        why: "Admins think in rotation days and slots, not per-person rules.",
        fix: "New payload keys kellyShiftSettings (enabled, repeats every, unit, slots per shift, starts on) and kellyAssignments (shift, rotation day, slot, person, start date, end date). Old kellyRotations are no longer read. Shared logic in src/kellyDays.ts with a server copy in server/trades/kellyDays.mjs.",
        who: "Agent",
        done: "Schedule Kelly row, trade checks, and Trades page all read the new layout. Tests pass.",
      },
      {
        n: "1.2",
        title: "Admin Functions > Kelly Rotation page",
        status: "Done",
        problem: "The old editor was a list of per-person rules plus Multi-Add.",
        why: "Matches how the department plans Kelly days.",
        fix: "src/KellyRotationEditor.tsx: Kelly Settings (collapsed by default), Set Personnel Rotation (rows like 1 SAT A, slot pickers, Changes Start On date), Kelly Personnel (start and end dates per person).",
        who: "Agent",
        done: "Admin can fill C Shift and see it on the schedule.",
      },
      {
        n: "1.3",
        title: "Trades shows Kelly days after trades",
        status: "Done",
        problem: "After Jeremy traded his 1/8/27 Kelly day for Chris's 12/30/26, Trades still offered Jeremy 1/8.",
        why: "1/8 belongs to Chris after the trade.",
        fix: "Trades page applies trades in effect (from /api/trades/schedule) to the rotation days. The server checks ownership the same way, so a traded-in day can be traded again. Cancelling a Kelly trade is blocked while a later Kelly trade re-trades one of its days.",
        who: "Agent",
        done: "Jeremy sees 12/30, not 1/8.",
      },
      {
        n: "1.4",
        title: "Staging click check (cifpdil)",
        status: "Done",
        problem: "Old Kelly rotations are not carried over.",
        why: "Kelly days are empty on staging until the slots are filled.",
        fix: "Operator fills Kelly Settings and Set Personnel Rotation for the test shift, checks the schedule Kelly row, checks Trades for Jeremy.",
        who: "Operator",
        done: "Kelly row matches the slots; Trades shows the traded days.",
      },
    ],
  },
  {
    id: "2",
    name: "Batch 2 — Year view (read-only)",
    summary: "The Excel 'Vacation and Kelly' layout in the app, plus a read-only copy from the Schedule page.",
    steps: [
      {
        n: "2.1",
        title: "Year view on the Kelly Rotation page",
        status: "Done",
        problem: "No whole-year picture of Kelly and vacation slots.",
        why: "Shift commanders plan the year from this sheet.",
        fix: "Pick A, B, or C Shift. 12 month columns; each shift date shows K slots (Kelly slots per shift) and V slots (Vacation row Maximum rows). Kelly from the rotation plus trades; vacation and CT from saved schedule days.",
        who: "Agent",
        done: "Matches the 2027 C-Shift Excel sheet for the same names.",
      },
      {
        n: "2.2",
        title: "Vacation/Kelly button on Personnel > Schedule",
        status: "Done",
        problem: "Members need to see the year view without admin access.",
        why: "Same sheet, view only.",
        fix: "Button to the left of the month/week switch opens the same year view, read-only.",
        who: "Agent",
        done: "Button opens the view; nothing can be edited there.",
      },
    ],
  },
  {
    id: "3",
    name: "Batch 3 — Year view editing",
    summary: "Two-way editing: what you change in the year view shows on the schedule.",
    steps: [
      {
        n: "3.1",
        title: "Vacation picks",
        status: "New",
        problem: "Vacation is typed into Excel and the schedule separately.",
        why: "One place to enter it.",
        fix: "Click a V cell, pick a member of that shift; it saves to the schedule's Vacation row for that date (and clears when removed).",
        who: "Agent",
        done: "Ritter on 1/14/27 in the year view shows on the schedule as Vacation.",
      },
      {
        n: "3.2",
        title: "Kelly overrides with 'remainder of the year' question",
        status: "New",
        problem: "Kelly changes are one-off or permanent.",
        why: "Both happen.",
        fix: "Pick a person in a K cell. Ask: 'Do you want to override for the remainder of the year?' Yes uses setKellySlotPerson from that date (stays until changed). No saves a one-day change on the schedule.",
        who: "Agent",
        done: "Jorge on 8/12/27 with Yes fills that slot from 8/12 on.",
      },
      {
        n: "3.3",
        title: "Comp time (CT)",
        status: "New",
        problem: "CT is typed into Kelly cells in Excel.",
        why: "Shift commanders draw CT into open Kelly slots.",
        fix: "Mark a K cell pick as CT with optional 24-hour times (07:00–19:00); the person shows off on the schedule.",
        who: "Agent",
        done: "CT shows in the year view and on the schedule.",
      },
    ],
  },
];

const decided = [
  ["2026-12-10", "Old per-person Kelly rotations", "Replaced. Admin re-enters names in Set Personnel Rotation; old rules are ignored."],
  ["2026-12-10", "Starts On", "Date of rotation day 1. Each following shift date is the next row, wrapping after the last."],
  ["2026-12-10", "Vacation slot count", "Vacation row Maximum rows in Schedule Settings > Additional Fields (Kankakee: 2)."],
  ["2026-12-10", "Comp time", "Marked on a Kelly slot pick with optional 24-hour times; person is off on the schedule."],
  ["2026-12-10", "Kelly change in year view", "Popup: override for the remainder of the year? Yes = slot changes from that date and stays; No = one day."],
  ["2026-12-10", "Who edits the year view", "Anyone who can edit the schedule today, any shift."],
  ["2026-12-10", "Read-only copy", "Vacation/Kelly button on Personnel > Schedule, left of the month/week switch."],
  ["2026-12-10", "Storage", "Department settings payload (kellyShiftSettings, kellyAssignments). No Prisma schema change."],
  ["2026-12-10", "Re-trading", "A Kelly day received in a trade can be traded again. Earlier trade cannot be cancelled while a later one re-trades its day."],
];

const stillOpen = [
  ["One-day Kelly change storage", "Batch 3: likely the saved schedule day's Kelly row; confirm when building."],
  ["CT record", "Batch 3: where the CT note and times are saved on the schedule day."],
];

const dataSafety = [
  ["No schema or migration", "Batch 1 stores everything in DepartmentDetails.payloadJson. No auth changes."],
  ["Tenant isolation", "All reads and writes go through request.tenant.id (department-details, trades, schedule)."],
  ["Old data", "kellyRotations stays in old payloads until the next save of Department settings; it is no longer read."],
  ["Staging only", "Click checks on cifpdil.staging. Demo tenant untouched."],
];

const parked = [
  ["Printing / PDF of the year view", "Later, if asked."],
  ["D-Shift (days)", "Kelly Days disabled; supported if a department enables it."],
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
  const tabs = ["Start here", "Batch 1", "Batch 2", "Batch 3", "Decisions", "Data safety", "Parked & future"] as const;
  type Tab = (typeof tabs)[number];
  const [tab, setTab] = useState<Tab>("Start here");
  const stageFor: Record<string, string> = { "Batch 1": "1", "Batch 2": "2", "Batch 3": "3" };
  const stage = stages.find((s) => s.id === stageFor[tab]);

  return (
    <Stack gap={18} style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 10, 2026 (Chicago) · Branch feature/demo-modules · Batch 1 passed on cifpdil; Batch 2 built (src/KellyYearView.tsx), click check next; CT not shown until Batch 3</Text>
        <H1>Kelly Rotation and Vacation/Kelly year view</H1>
      </Stack>
      <Row gap={6} wrap>
        {tabs.map((t) => (
          <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>
        ))}
      </Row>
      <Divider />
      {tab === "Start here" ? (
        <Stack gap={12}>
          <Callout tone="info" title="Next">
            Batch 2 step 2.1: read-only Vacation/Kelly year view on the Kelly Rotation page (then 2.2: same view from Personnel &gt; Schedule). Groups Stage 10 waits unless the operator switches plans.
          </Callout>
          <Callout tone="warning" title="Hard rules">
            No schema, migration, or auth changes without approval. 24-hour time. Tenant isolation. Staging-only click checks.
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
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      ) : null}
      {tab === "Data safety" ? (
        <Stack gap={12}>
          <H2>Data safety</H2>
          <Table headers={["Rule", "How"]} rows={dataSafety} striped />
        </Stack>
      ) : null}
      {tab === "Parked & future" ? (
        <Stack gap={12}>
          <H2>Parked & future</H2>
          <Table headers={["Item", "Note"]} rows={parked} striped />
        </Stack>
      ) : null}
    </Stack>
  );
}
