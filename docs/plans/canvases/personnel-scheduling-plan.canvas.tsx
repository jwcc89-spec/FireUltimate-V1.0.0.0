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
    summary: `From the FirstDue meeting (${NOTES}, Part 2 bullets 9 and 17 to 27). The operator: the Kankakee schedule works and is fine for now, but scheduling logic must change to fit all departments, and personnel areas should come together in one Personnel Management section. This is a shared objective.`,
    steps: [
      { n: "0.1", title: "Record the FirstDue notes and open this plan", status: "Done",
        problem: "Personnel and scheduling ideas from the meeting had no plan.",
        why: "They change how the schedule decides who can fill a seat, which also affects trades, payroll, the phone app, and Command 360.",
        fix: "This canvas, created December 20, 2026.",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None." },
      { n: "0.2", title: "Get the FirstDue personnel view and Shift Board on video or screenshots", status: "Next",
        problem: "The operator's recording missed FirstDue's personnel view and the day layout for apparatus assignments.",
        why: "The operator called FirstDue's personnel view 'significantly more built out than ours' and its assignment layout easier for split shifts.",
        fix: "Operator asks FirstDue (or a department using it) for screenshots or a short video of: personnel profile, Shift Board, scheduling deputy, call shifts setup, Job Board, vacation bidding. Agent turns them into a field and screen list.",
        who: "Operator.",
        done: "Screens received and summarized on this canvas.",
        gate: "None." },
      { n: "0.3", title: "Decide which overlapping screens merge", status: "Done",
        problem: "The Shift Board looks like backlog plan 0.1 (command-style month calendar) and 3.2, and payroll plan 1.5 (command month calendar). Payroll 3.2 open-seat reminders were compared with the OT callout (4.1).",
        why: "Building the same screen in two plans wastes work and confuses users.",
        fix: "Decided December 21, 2026. The Shift Board lives on Shared foundations Stage 11 and is built once, when the first of those plans needs it; this plan's 3.1 then points there. Open-seat reminders and the OT callout stay two separate tools. Reminders ask people to open the calendar and sign up. The OT callout (current name 'call shifts', rename later) runs when minimum manning is not met, using qualifications, the hiring equalization list, and the department overtime rules.",
        who: "Operator decided; agent recorded.",
        done: "Each overlap has one owning plan and step.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Personnel Management hub",
    summary: "Everything about one person in one place (P2-9, P2-19). Existing editing screens can stay where they are; the hub links them.",
    steps: [
      { n: "1.1", title: "One page per person with tabs (P2-9, P2-19)", status: "Next",
        problem: "A person is edited in Personnel Management, Scheduler Settings > Personnel, Profile, and EMS Settings crew roster.",
        why: "From the notes: it is nice to have everything related to one person (example: Lukas Gonda) in one section, including the qualifications that link to the schedule.",
        fix: "Operator, December 29, 2026: Personnel Management holds every personnel setting as a second way in (change or reset a password, add users, update schedule qualifications, add information tied to NERIS or the ePCR); the existing screens stay. Sprint batch A4. Personnel Management opens a person page with tabs: Profile, Access, Schedule and assignments, Qualifications and certifications (Shared foundations 5.2), EMS license, Pay rate (payroll 1.2, admins only), Exposures (Health and wellness), Score card (NEMSIS 16.2), Training (later), Time off. Each tab edits the master record chosen in Shared foundations 5.1; old screens keep working.",
        who: "Agent after Shared foundations 5.1; operator click-check.",
        done: "Editing a qualification on the person page shows on the schedule and in Scheduler Settings.",
        files: "src/App.tsx (DepartmentDetailsPage personnelManagement mode), src/pages/personnel/, server/modules/personnel.mjs.",
        checks: `${VERIFY}. node --test that a member cannot read another member's pay or exposures.`,
        gate: "Depends on Shared foundations 5.1. Schema only through 5.2." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Qualifications, staffing, and assignments",
    summary: "Schedule by seat qualifications for every department, define minimum staffing, and make apparatus assignments and split shifts easier.",
    steps: [
      { n: "2.1", title: "Schedule eligibility by seat qualification (P2-19)", status: "Updated",
        problem: "Eligibility is a hierarchy (server/trades/eligibility.mjs): a higher rank can fill a lower seat. Seat rules that exist today are hard-coded.",
        why: "The operator decided December 21, 2026 that every department moves to seat qualifications.",
        fix: "Use Shared foundations 5.2. Admins add qualifications, put them on people, and require them on apparatus seats. The schedule, trades, overrides, and OT callouts only offer people who hold the seat's required qualifications. After migration, current Kankakee assignments keep the same people eligible, then the lists are editable.",
        who: "Agent; operator click-check on Kankakee data and a test department.",
        done: "A person missing a required seat qualification is not offered that seat. Current Kankakee assignments still match after migration.",
        files: "server/trades/eligibility.mjs, src/scheduleUtils.ts, src/PersonnelSchedulePage.tsx.",
        checks: `${VERIFY}.`,
        gate: "Depends on Shared foundations 5.2." },
      { n: "2.2", title: "Minimum staffing rules (P2-22)", status: "New",
        problem: "Eligibility reads a minimumPersonnel value, but departments cannot define staffing minimums by apparatus, station, shift, and qualification.",
        why: "Open-shift detection, OT callouts, and the Shift Board all need to know what 'short' means.",
        fix: "Admin sets minimums: per apparatus (riders and required qualifications), per station, and per shift (for example 2 Paramedics department-wide). The schedule highlights any day below minimum.",
        who: "Agent; operator click-check.",
        done: "Setting Medic 1 to need a Paramedic flags a day where Medic 1 has none.",
        files: "Scheduler Settings, src/scheduleUtils.ts, server/trades/eligibility.mjs.",
        checks: `${VERIFY}.`,
        gate: "No schema if stored with scheduler settings." },
      { n: "2.3", title: "Apparatus assignments and split shifts (P2-20)", status: "New",
        problem: "Setting apparatus assignments and splitting a shift between two people takes several steps in the day block.",
        why: "FirstDue's day view looked like our day block but was easier, especially for split shifts.",
        fix: "Redesign the day block assignment area after 0.2 screenshots: drag people to seats, split a seat by time with one action, show qualification fit and minimum staffing live.",
        who: "Agent after 0.2.",
        done: "A 24-hour seat splits 0700 to 1900 and 1900 to 0700 in one action.",
        files: "src/PersonnelScheduleDayBlockModal.tsx, src/PersonnelSchedulePage.tsx.",
        checks: `${VERIFY}. Kankakee schedule click-check on staging.`,
        gate: "Depends on 0.2." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Shift Board, scheduling deputy, availability",
    summary: "The shift commander's main screen, part-time rules, and who says they are available.",
    steps: [
      { n: "3.1", title: "Shift Board (P2-23)", status: "New",
        problem: "There is no single command screen for today's staffing.",
        why: "FirstDue's Shift Board is where the shift commander spends 90% of the time to add, change, and update the schedule. The operator thinks our current screens work well for Kankakee but the logic must fit all departments.",
        fix: "Do not build a second copy. The screen lives on Shared foundations Stage 11. When this plan reaches 3.1, either build Stage 11 then or point here at the finished Shared foundations step. The view: every apparatus and seat, who fills it, open seats, below-minimum warnings, time off, trades, available people, and actions (assign, move, start an OT callout).",
        who: "Agent after Shared foundations 11.1, or as part of that step; operator click-check.",
        done: "A shift commander fills an open seat from the Shift Board without leaving it. This step points at Shared foundations 11.1.",
        files: "src/PersonnelSchedulePage.tsx (reuse), Shift Board view owned by Shared foundations 11.1.",
        checks: `${VERIFY}.`,
        gate: "Depends on Shared foundations 11.1, 2.1, and 2.2." },
      { n: "3.2", title: "Scheduling deputy for off-roster and part-time personnel (P2-24)", status: "New",
        problem: "There are no work-hour limits for part-timers.",
        why: "From the notes: the scheduling deputy shows violations of preset work limits, for example a part-timer over 30 hours a week.",
        fix: "Rules per person type (for example part-time: maximum hours per week, maximum consecutive hours, minimum rest). Assigning someone who would break a rule shows a violation; admins can override with a reason. Off-roster people (not on a regular shift) are listed for coverage.",
        who: "Agent; operator gives the rules.",
        done: "Assigning a part-timer to a 4th shift that week shows a violation.",
        files: "Scheduler Settings, schedule assignment save path.",
        checks: `${VERIFY}.`,
        gate: "No schema if rules live with scheduler settings." },
      { n: "3.3", title: "Members mark themselves available (P2-25)", status: "New",
        problem: "Nobody can say 'I can work Tuesday'.",
        why: "From the notes: people mark available days; they show on the Shift Board and are called or notified first for an open shift.",
        fix: "Member marks available days or times (desktop and phone). The Shift Board and OT callouts list available people first.",
        who: "Agent.",
        done: "A member marks Tuesday available and appears first on Tuesday's open-seat list.",
        files: "Schedule page, new availability store.",
        checks: `${VERIFY}.`,
        gate: "Schema approval if a table is needed." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Filling open shifts",
    summary: "OT callouts by text and voice (current working name: call shifts; rename later), the smart move suggestion, and the Job Board. Open-seat sign-up reminders stay on the payroll plan.",
    steps: [
      { n: "4.1", title: "OT callout: automatic texts and calls when minimum manning is not met (P2-18, P2-21)", status: "Updated",
        problem: "Open OT seats are filled by phone calls made by hand. Payroll 3.2 reminders are a different tool: they ask people to open the calendar and sign up.",
        why: "From the notes and the operator on December 21, 2026: when minimum manning is not met, the department hires overtime using the qualification list, the hiring equalization list, and the overtime rules. The working name 'call shifts' will change later.",
        fix: "1) When minimum manning is not met, the OT callout builds the list of eligible people (seat qualifications, equalization / hiring list, rest and hour rules, not already working). 2) Sends texts and voice calls in waves with a reply to accept (Shared foundations 8.2). 3) First valid accept fills the seat and stops the callout. 4) Every contact and answer is logged. This does not replace payroll 3.2 sign-up reminders.",
        who: "Agent; operator approves voice calls and costs.",
        done: "On staging in log mode, a callout lists eligible people in order; in a live test the operator's phone accepts and the seat fills.",
        files: "New server/schedule/callShifts.mjs, server/notifications/, src/PersonnelSchedulePage.tsx.",
        checks: `${VERIFY}. node --test for the eligible list and stop-on-accept.`,
        gate: "Depends on 2.1, 2.2, and Shared foundations Stage 8. Separate from payroll 3.2 reminders." },
      { n: "4.2", title: "Smart OT callout: suggest moves to widen the list (P2-21)", status: "New",
        problem: "A Paramedic seat may have nobody to call while a Paramedic sits in an EMT seat.",
        why: "From the notes: before calling, it analyzes the day to see who can be moved to open a lower-qualified seat so more people are eligible.",
        fix: "Before sending, check the day for moves (for example move a qualified member to the open seat and call for the lower seat they left). Show suggested moves; the shift commander accepts one or skips.",
        who: "Agent.",
        done: "A test day with a Paramedic in an EMT seat suggests the move and calls for the EMT seat instead.",
        files: "server/schedule/callShifts.mjs.",
        checks: `${VERIFY}. Unit tests for the move search.`,
        gate: "Depends on 4.1." },
      { n: "4.3", title: "Job Board: pre-posted overtime and comp time (P2-26)", status: "New",
        problem: "Holiday coverage and special events are posted by email or paper.",
        why: "From the notes: admins pre-post scheduled overtime (holidays, PR events) so people volunteer; it can also schedule or show available comp time for the prevention bureau.",
        fix: "Admin posts a job (date, times, seats, qualification, pay code). Members sign up; admin confirms; confirmed jobs land on the schedule. Comp time view depends on payroll (Still open on the payroll plan).",
        who: "Agent; operator click-check.",
        done: "A posted holiday shift gets two sign-ups and the confirmed person shows on the schedule.",
        files: "New Job Board page, schedule assignments.",
        checks: `${VERIFY}.`,
        gate: "Schema approval." },
    ],
  },
  {
    id: "5", name: "Stage 5 — Time off and vacation bidding",
    summary: "Time-off requests (very important, P2-17) and yearly vacation bidding (P2-27).",
    steps: [
      { n: "5.1", title: "Time-off requests and approvals (P2-17)", status: "New",
        problem: "Members cannot request time off in the app. Vacation and Kelly days exist in the schedule, but there is no request and approval flow.",
        why: "The operator called time off from the phone very important (phone plan 5.7 is the phone screen).",
        fix: "Request: type (vacation, sick, personal, comp, admin-defined), dates, full shift or hours, note. Approver by department rule (shift commander or admin). Approved time off shows on the schedule and opens the seat (which can start an OT callout if minimum manning is not met). Balances later with payroll.",
        who: "Agent; operator click-check.",
        done: "A request approved on the desktop shows on the schedule and the seat shows open.",
        files: "src/PersonnelSchedulePage.tsx, new time-off routes, notifications.",
        checks: `${VERIFY}. node --test for tenant scope and approver rights.`,
        gate: "Schema approval. Approver rule is an access decision." },
      { n: "5.2", title: "Vacation bidding (P2-27)", status: "New",
        problem: "Vacation bidding is done on paper or by phone.",
        why: "Kankakee: once a year, most senior first, each picks all their days within a time limit, then the next person. Other departments: everyone has 5 minutes, one day at a time, by seniority, in rounds.",
        fix: "Bid setup: year, eligible people with seniority order, mode (all days per turn or one day per round), time limit per turn, rules (maximum off per day per shift). Live bid page shows whose turn it is, notifies the next person, skips on timeout, and writes picks to the schedule as vacation.",
        who: "Agent; operator gives Kankakee's rules.",
        done: "A test bid with 3 people in Kankakee mode runs in seniority order and fills the schedule.",
        files: "New vacation bid pages, notifications, schedule writes.",
        checks: `${VERIFY}.`,
        gate: "Schema approval. Depends on 5.1 and Shared foundations Stage 8 for turn notices." },
    ],
  },
];

const decided = [
  ["2026-12-20", "Kankakee schedule", "Current scheduling works and is fine for now. Logic must change to fit all departments."],
  ["2026-12-20", "Personnel hub", "Combine personnel areas into one Personnel Management section; the existing screens may stay where they are. Shared objective."],
  ["2026-12-20", "Qualifications", "Qualifications set on the person link to the schedule. Revamp the hierarchy-only model."],
  ["2026-12-20", "Time off", "Requesting time off from the phone is very important."],
  ["2026-12-21", "Seat qualifications", "Every department moves to seat qualifications (Shared foundations 5.2)."],
  ["2026-12-21", "Shift Board", "Owned by Shared foundations Stage 11. This plan's 3.1 points there."],
  ["2026-12-21", "Reminders vs OT callout", "Payroll 3.2 reminders and this plan's 4.1 OT callout stay separate. Rename 'call shifts' later."],
  ["2026-12-29", "Time off approvers", "Admin, Sub Admin, plus approving seats: whoever fills an admin-picked seat (for example Car 6 officer, including OOR) can decide any future request, only during the 0700-to-0700 shift day they work that seat (approved December 29). Types editable and hideable. Sprint A7."],
  ["2026-12-29", "Overtime Equalization", "Callouts follow the Overtime Equalization list and the KFD rules, programmed and published by Fire Ultimate; members view list and rules; admins adjust the list with reasons and set callout waves (default: all eligible, then ineligible). Sprint A8 and A9."],
  ["2026-12-29", "Part-time limits", "None for Kankakee; 3.2 part-time rules parked."],
  ["2026-12-29", "Department Seniority", "Hire date per person in Personnel Management builds the Department Seniority list in File Center (rank, hire date, years; no promotions). Used for vacation bids and the OT tie-break. Sprint A4."],
  ["2026-12-29", "OT hiring rules", "KFD NQ / IE / E rules, front then back half, charges once the day is filled, Contract or Broadcast mode, OT sheet review and publish, editable reply texts. Sprint A8 and A9."],
  ["2026-12-29", "Vacation bidding", "Per shift by Department Seniority; 72 hours per member; shift commander accepts and sends to the next. Sprint A10."],
  ["2026-12-29", "OT charging and seniority fields", "Eligible members are charged on accept, decline or no answer (both modes). Hire date, seniority adjustment and override approved in PersonnelDetails.detailsJson."],
];

const stillOpen = [
  ["FirstDue screens (before 1.1)", "Screenshots or video of the FirstDue personnel view and Shift Board."],
  ["Callout order (before 4.1)", "Hiring equalization list order, available first, seniority, or fewest hours?"],
  ["Part-time rules (before 3.2)", "Which hour limits apply to part-timers and off-roster people?"],
  ["Approvers (before 5.1)", "Who approves time off: shift commander, chief, admin? Different by type?"],
  ["Vacation rules (before 5.2)", "Kankakee time limit per turn, maximum off per day, and what counts for seniority."],
];

const dependsOn = [
  ["Shared foundations Stage 5", "Person record and seat qualifications (5.1, 5.2)"],
  ["Shared foundations Stage 8", "Texts, voice calls, and timed jobs for OT callouts and bidding"],
  ["Shared foundations Stage 4", "Personnel menu and submenu switches"],
  ["Shared foundations Stage 11", "Shift Board; this plan's 3.1 points there"],
  ["Backlog plan Stage 0", "Current schedule refinements; 0.1 points at Shared foundations 11"],
  ["Payroll plan", "Pay rate on the person, comp time, open-seat sign-up reminders (separate from OT callouts)"],
  ["Phone plan 5.7", "Time-off screen on the phone"],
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
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): 1.1 Personnel Management hub → A4; 2.1 → A2, A3; 2.2 and 3.1 → A6; 3.3 and 5.1 → A7; 4.1 and 4.3 → A8; 3.2 and 5.2 → A9 (stretch); 2.3 and 4.2 after the demo · Earlier: December 21, 2026 (Chicago) · Overlaps and seat qualifications recorded · Branch feature/demo-modules (planning) · Planning only · Next is Stage 0.2 FirstDue screens</Text>
        <H1>Fire Ultimate — Personnel and scheduling revamp plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Get the FirstDue personnel and Shift Board screens. Overlaps are recorded: Shift Board lives on Shared foundations 11; OT callouts and sign-up reminders stay separate. Shared foundations Stage 5 comes before any build here.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>One person record with seat qualifications, a Shift Board for the shift commander, part-time rules, availability, OT callouts, the Job Board, time off, and vacation bidding.</Text>
          <Text size="small" tone="secondary">Source: {NOTES} (Part 2 bullets 9 and 17 to 27).</Text>
          <H3>Needs these first</H3>
          <Table headers={["Plan and step", "Why"]} rows={dependsOn} striped />
          <Callout tone="warning" title="Hard rules">
            After the seat-qualification migration, current Kankakee assignments keep the same people eligible, then admins can edit the lists. Click tests only on cifpdil staging (and Kankakee demo data where named). Tenant isolation. 24-hour time. No schema, migration, or auth without approval. Staging stays MESSAGING_MODE=log unless deliberately testing live.
          </Callout>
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
            ["Tenant isolation", "People, schedules, callouts, bids, and requests belong to one department."],
            ["Personal data", "Phone numbers, pay, exposures, and time-off reasons are visible only to the person and users with rights."],
            ["Outbound", "Texts and calls go through the logged delivery helpers; staging uses log mode."],
            ["Existing schedule", "After migration, current Kankakee assignments keep the same people eligible. Trade tests are updated only where they assert the old hierarchy."],
            ["Schema", "New tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Time-off balances and accruals", "Belongs with payroll once pay codes exist."],
            ["Phone schedule layout", "Parked in schedule-mobile-plan."],
            ["Certifications page", "Menu item exists but is not built; folds into the person page Qualifications tab."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
