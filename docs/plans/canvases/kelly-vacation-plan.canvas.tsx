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
        status: "Updated",
        problem: "Vacation is typed into Excel and the schedule separately.",
        why: "One place to enter it.",
        fix: "BUILT. Click an open V cell, pick a member of that shift; it saves to the schedule's Vacation row for that date and takes the person off their apparatus seats that day. Click a filled V to remove it (the seat stays open). Editing works inside the Schedule page's Vacation/Kelly window for anyone who can manage the schedule; the Kelly Rotation page copy stays read only.",
        who: "Agent",
        done: "Ritter on 1/14/27 in the year view shows on the schedule as Vacation. (Click check on kankakee staging pending.)",
      },
      {
        n: "3.2",
        title: "Kelly slot changes",
        status: "Updated",
        problem: "Kelly changes were planned as one-off or permanent in the year view.",
        why: "Kankakee never replaces a Kelly person for one day. Permanent changes belong in Set Personnel Rotation.",
        fix: "CHANGED 2026-12-10: no override popup. Rotation changes are made in Set Personnel Rotation (already built). The year view K cell only takes Comp Time (3.3) when the slot is open.",
        who: "Agent",
        done: "Nothing to build. Set Personnel Rotation covers permanent changes.",
      },
      {
        n: "3.3",
        title: "Comp time (CT)",
        status: "Updated",
        problem: "CT is typed into Kelly cells in Excel.",
        why: "Shift commanders draw CT into open Kelly slots.",
        fix: "BUILT. Click an open K cell (CT only fits an open Kelly slot), pick the person, enter required 24-hour start and end (end earlier than start runs into the next morning). The person fills that Kelly slot on the schedule as 'WICJ CT 7A-7P'. Their own apparatus seat splits: CT hours open, the rest of the shift stays theirs; a full-shift CT opens the whole seat. Exact start/end minutes are stored on the Kelly row's comp_time piece for hours reporting. Click a CT to remove it and the seat is restored. A person with CT on a date cannot be traded on or off that date.",
        who: "Agent",
        done: "CT shows in the year view and on the schedule; seat splits and restores. Click check 2026-12-11 passed in the year view and calendar; day block issues fixed in 3.4.",
      },
      {
        n: "3.4",
        title: "Click-check fixes: CT in the day block, seat conflicts, staging reset",
        status: "Done",
        problem: "Click check 2026-12-11 (Heid CT 07:00-19:00): the day block showed only Heid's 19:00-07:00 piece on Car6, not the open 07:00-19:00 piece; the Kelly Day slot was not split; Wulff could be double-booked from E6 into Car6 after the qualification 'Place in seat' prompt; Heid could not go back into his 19:00-07:00 piece because the Kelly row blocked him all day. Testing left the staging schedule cluttered.",
        why: "Comp time and seat fills must agree everywhere, and a person can never be in two places at once.",
        fix: "BUILT 2026-12-11 (no schema, no migration, no auth change). Day block fills the hours nobody holds on a split apparatus seat as open pieces, in time order. The Kelly slot with CT shows as pieces: 'HEIA CT 07:00-19:00' plus an open remainder that takes another person's CT (drag or dropdown; their own seat splits the same way); trash on a CT piece removes it. Two CT people can share one Kelly slot (names joined with ||OT||, which the server already splits). Seat conflicts are checked before the qualification prompt, for every piece including OT: other apparatus seats, Apparatus override rows (Kelly Day, Vacation, Sick, ...; timed pieces such as CT block only their hours), and pending trades the person would work. Error: '[user] already on [apparatus], remove or segment first'. Segment editor treats a time before shift start as next morning. Staging-only 'Reset Schedule (staging)' button for superadmins (POST /api/schedule/staging-reset): deletes the department's saved schedule days, trades and qualification override requests; refused outside *.staging.fireultimate.app, on the demo tenant, and for non-superadmins; writes an account audit row. Apparatus override hover text reworded.",
        who: "Agent",
        done: "Operator click check passed on kankakee staging (2026-12-11).",
      },
      {
        n: "3.5",
        title: "Schedule/Kelly polish: Info dedup, compact time, 24h green tracking, non-required segments, auto-segment prompt",
        status: "Done",
        problem: "Non-OT segmented apparatus seats duplicated in Info (e.g., HEIA: 7P-7A); seat times showed 19:00-07:00 instead of compact 7p-7a / 1030 / 1930; right-side green status read unsegmented slots instead of total covered hours (so 12h+12h was not green and removing someone from a segment left them green); additional non-required apparatus seats could not be segmented; assigning someone from an unsegmented seat into a partial segment required manual unassign/segment.",
        why: "Shift commanders need clean compact seats, accurate 24-hour coverage indicators, and fast one-click auto-segmenting.",
        fix: "BUILT 2026-12-11 (no schema, no migration, no auth change). Info dedup, compact clock, and 24h green tracking passed click check. 3 follow-up fixes BUILT 2026-12-11: (1) setSegmentsForSlot uses a functional state update, so auto-segment keeps the person on 19:00-07:00 of their original seat; (2) the day block shows segments on extra (non-required) apparatus seats once the checkbox is ticked; (3) auto-segment into a seat the person is under-qualified for shows the normal 'Place in seat' prompt first, and the original seat is split only after they are placed (cancel leaves everything as it was). Round 2: an extra seat stays visible on the calendar while anyone holds it (including only in a timed piece); open time on an extra seat shows '--'; the light red day-block background no longer counts approved out-of-rank placements as a gap. Round 3: clicking an open Kelly slot on the calendar or dropping someone on one in the day block opens the same Comp Time prompt as the year view; empty required seats show HIRE / HIRE when scheduled overtime is allowed (OPEN / OPEN when it is not).",
        who: "Agent",
        done: "Operator click check passed for all 3 rounds on kankakee staging (2026-12-11).",
      },
      {
        n: "3.6",
        title: "Admin / Shift Commander Manual Trade Entry",
        status: "Updated",
        problem: "Kankakee may not go live until May 2027 due to budget, so asking every firefighter to retroactively submit their own trades is impractical.",
        why: "Shift commanders/admins need to manually enter trades (both regular shift trades and Kelly trades) on behalf of personnel so the schedule stays accurate ahead of go-live.",
        fix: "BUILT 2026-12-11 (no schema, no migration, no auth change). New Trades page panel 'Enter a Trade for Members' (sub admin and above only): pick Requested By and Trade With from Personnel, then Hours (date, 24-hour start/end or whole shift, payback date if the department requires it, reason) or Kelly Days (requester's Kelly day, other person's Kelly day). New tenant-scoped route POST /api/trades/admin-entry reuses the member trade checks (shared hoursTradeFieldError, schedule block reasons, Kelly day rules, same-shift Kelly rule) and saves the trade as approved right away through the same apply-to-schedule code that accepted trades use. History marks it 'admin_entered' by the admin. No trade alert is sent yet (later). Both people need a sign-in account, as member trades already do.",
        who: "Agent",
        done: "Pending: operator click check on kankakee staging (2026-12-11 build; lint, build, and tests green except the 2 known local-Postgres tests).",
      },
    ],
  },
];

const decided = [
  ["2026-12-10", "Old per-person Kelly rotations", "Replaced. Admin re-enters names in Set Personnel Rotation; old rules are ignored."],
  ["2026-12-10", "Starts On", "Date of rotation day 1. Each following shift date is the next row, wrapping after the last."],
  ["2026-12-10", "Vacation slot count", "Vacation row Maximum rows in Schedule Settings > Additional Fields (Kankakee: 2)."],
  ["2026-12-10", "Comp time", "Marked on a Kelly slot pick with optional 24-hour times; person is off on the schedule."],
  ["2026-12-10", "Kelly change in year view", "No popup. Kankakee never replaces a Kelly person for one day. Permanent changes are made in Set Personnel Rotation."],
  ["2026-12-10", "Comp time storage", "Saved on the schedule day: person on the Kelly row, one comp_time piece on that Kelly slot with exact start/end minutes (24-hour entry, shown 7A-7P style), plus a split of their own apparatus seat. Segments live in slotSegments, so no schema change."],
  ["2026-12-10", "Comp time rules", "Only fits an open Kelly slot. Times required. Overnight allowed. Cannot be traded on or off that date. Counts toward hours if anything."],
  ["2026-12-10", "Who edits the year view", "Anyone who can edit the schedule today, any shift."],
  ["2026-12-10", "Read-only copy", "Vacation/Kelly button on Personnel > Schedule, left of the month/week switch."],
  ["2026-12-10", "Storage", "Department settings payload (kellyShiftSettings, kellyAssignments). No Prisma schema change."],
  ["2026-12-10", "Re-trading", "A Kelly day received in a trade can be traded again. Earlier trade cannot be cancelled while a later one re-trades its day."],
  ["2026-12-11", "Removing a vacation", "Leaves the seat open for now; a refill rule may come later."],
  ["2026-12-11", "Kelly slot with CT", "Split into pieces; someone else can take the remainder with CT. The CT person counts as CT for those hours and on duty for the rest."],
  ["2026-12-11", "Seat conflicts", "Never two overlapping seats. Block on: same seat overlap, another apparatus seat, Kelly/Vacation/Sick or other Apparatus override row, pending trade. Message: '[user] already on [apparatus], remove or segment first'."],
  ["2026-12-11", "Filling an open Kelly slot", "Always Comp Time. Calendar click and day block drop open the same prompt as an open K in the year view."],
  ["2026-12-11", "Empty required seat when everyone is placed", "Shows HIRE / HIRE when Allow scheduled overtime is on; OPEN / OPEN when it is off."],
  ["2026-12-11", "Staging reset", "Superadmin-only, staging hosts only, all dates. Clears trades, override requests, and every saved schedule day; seats rebuild from Schedule Settings > Personnel and the Kelly rotation."],
];

const stillOpen = [
  ["CT on extra seats", "Comp time still refuses a person sitting in an extra (non-required) seat. Now that extra seats can be segmented, should CT split them too?"],
  ["Hours reporting", "CT start/end is stored; any hours report that should count it is later work."],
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
        <Text size="small" tone="tertiary">Updated December 11, 2026 (Chicago) · Branch feature/demo-modules · Batches 1 and 2 done; Batch 3.1–3.5 done (click-checked on kankakee); 3.6 Manual Trade Entry built, click check pending</Text>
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
            Batches 1 and 2 and Batch 3.1–3.5 are done and click-checked on kankakee staging. 3.6 Admin / Shift Commander Manual Trade Entry is built and waits for the staging click check. Groups Stage 10 waits until all Kelly items are done.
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
