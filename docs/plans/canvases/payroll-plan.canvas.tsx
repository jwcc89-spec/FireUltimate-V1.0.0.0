import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2,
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

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 && npm run lint && npm run build && npm test";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: "Payroll was parked on 2026-11-29 as its own setup. This canvas holds that plan. No code until NEMSIS, the phone app, and Logistics are ahead of it, unless the operator changes the order.",
    steps: [
      { n: "0.1", title: "Open the payroll plan", status: "Done",
        problem: "Wages, time cards, and clock in/out were parked out of Personnel Management.",
        why: "Pay belongs in one Payroll area. Person details stay in Personnel Management.",
        fix: "This canvas.",
        who: "Agent.",
        done: "Plan exists.",
        gate: "None." },
      { n: "0.2", title: "ESO walkthrough", status: "Done",
        problem: "ESO screens current users like were not in the plan.",
        why: "The first payroll screens should match what users know.",
        fix: "Received December 17: Schedule Grid, Schedule Worksheet, Month View, Time Clock, Schedule Detail By Employee. Recorded on the Decisions tab.",
        who: "Operator shared; agent recorded.",
        done: "Done December 17, 2026 afternoon.",
        gate: "None." },
      { n: "0.3", title: "Answer the remaining payroll rules", status: "Next",
        problem: "Pay period, overtime, rounding, clock sign-in, export lock, CSV columns, and earning codes are not decided.",
        why: "Stage 1 tables and Stage 2 math depend on them. Guessing pay rules is how payroll goes wrong.",
        fix: "Operator answers the Still open table. Agent records answers on the Decisions tab.",
        who: "Operator.",
        done: "Every Still open row is answered or marked 'later'.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Pay setup, rate, schedule mode, and calendars",
    summary: "Department pay setup and codes, an hourly rate on the person, the 24/48 vs Combination/POC schedule choice, the POC month view, and the command month calendar.",
    steps: [
      { n: "1.1", title: "Pay setup and pay codes", status: "New",
        problem: "There is no pay period, pay type, or pay-code list.",
        why: "Hours cannot be paid until the department names the codes and the period.",
        fix: "Admin Functions > Payroll Setup: pay period length and start date, overtime rule, rounding rule, and pay codes. Start with maintenance, POC, station hours, and on-call. Admin can add codes; the call type and shift type can set a default code. Every row is tenant-scoped.",
        who: "Operator approves schema; agent builds.",
        done: "An admin saves the pay period and pay codes for that department only.",
        files: "src/appData.ts (Admin Functions item; accessKey), server/auth/accessCatalog.mjs (payroll keys), server/auth/permissions.mjs, prisma/schema.prisma (PayrollSetup, PayCode, after approval), new src/pages/payroll/.",
        checks: `${VERIFY}. Operator on https://cifpdil.staging.fireultimate.app: Admin Functions > Payroll Setup, add a code, reload, it stays; a second tenant does not see it.`,
        gate: "Schema approval. Needs Stage 0.3 answers on pay period, overtime, rounding." },
      { n: "1.2", title: "Hourly rate on Personnel Management", status: "New",
        problem: "PersonnelDetails has emsLevel and license fields but no pay rate.",
        why: "Estimated pay needs a rate. Crescent pays everyone the same rate, others pay per person.",
        fix: "Department setting: 'same rate for everyone' (one rate in Payroll Setup) or 'per-person rate'. Per-person rate shows on Personnel Management, admins only; members never see others' rates. Certification and flat combination rates wait. This is a person field: operator already OK'd it 2026-12-17 afternoon; the column still needs schema approval.",
        who: "Operator approves schema; agent builds.",
        done: "An admin sets a rate on a member; a non-admin cannot read it from the API.",
        files: "prisma/schema.prisma (PersonnelDetails rate column or payroll rate table, after approval), src/pages/personnel/, server personnel routes in server/neris-proxy.mjs.",
        checks: `${VERIFY}. Targeted API check: GET personnel as a non-admin does not include rates.`,
        gate: "Schema approval." },
      { n: "1.3", title: "Schedule setup mode: Full time 24/48 or Combination / POC", status: "New",
        problem: "The schedule only knows the 24/48 layout. Volunteer on-call and station hours do not fit it.",
        why: "Crescent has no set shifts. Volunteers and POC need their own schedule shape.",
        fix: "Add a setting in Schedule Settings: Full time 24/48 (today's layout, unchanged) or Combination / POC. Store it in the department schedule settings in DepartmentDetails.payloadJson next to the existing shift settings (no secrets there). Full time 24/48 behaves exactly as today.",
        who: "Agent; operator click-check.",
        done: "Switching the setting on cifpdil changes which schedule view opens; a 24/48 department is unchanged.",
        files: "src/PersonnelSchedulePage.tsx, Schedule Settings page under Admin Functions, DepartmentDetails payload readers.",
        checks: `${VERIFY}. Operator: on cifpdil staging set Combination / POC; schedule opens the POC month view (1.4). Check watsekademo still shows 24/48.`,
        gate: "None if stored in existing schedule settings." },
      { n: "1.4", title: "POC month view (ESO-style shift rows)", status: "New",
        problem: "There is no month view of volunteer coverage rows.",
        why: "Users know ESO's Month View: Weekday Station Coverage, On Call Nights, Weekend AM/PM with names and open slots.",
        fix: "When the mode is Combination / POC: a month grid with admin-defined shift rows (start with Weekday Station Coverage, On Call Nights, Weekend AM, Weekend PM), each with start/end times (24-hour) and seat count. Members sign up or admins assign; open seats show as Open. Reuse ScheduleAssignments if the shape fits; otherwise ask for schema approval.",
        who: "Agent; operator click-check.",
        done: "cifpdil shows a month with those rows, names in filled seats, and Open in empty seats.",
        files: "src/PersonnelSchedulePage.tsx, GET/POST /api/schedule-assignments in server/neris-proxy.mjs, ScheduleAssignments in prisma/schema.prisma (read).",
        checks: `${VERIFY}. Operator: assign two people to On Call Nights on cifpdil staging; reload; open seats still show.`,
        gate: "Schema approval only if ScheduleAssignments cannot hold POC rows." },
      { n: "1.5", title: "Command month calendar of people and times", status: "New",
        problem: "Command cannot see a month of individuals with their hours in one view.",
        why: "Decided 2026-12-16 evening as the main extra view.",
        fix: "A read-only month calendar listing each person and their scheduled and clocked times per day, filterable by person and group. Uses schedule rows plus approved time cards (after Stage 2). If this plan is the first to need a command staffing board, build Shared foundations 11.1 then and point this step's command view at that screen. Do not build a second Shift Board here.",
        who: "Agent; operator click-check.",
        done: "A command user opens the month and sees each person's times per day.",
        files: "new src/pages/payroll/CommandCalendar.tsx, schedule and time card APIs.",
        checks: `${VERIFY}. Operator click-check on cifpdil staging.`,
        gate: "Depends on 1.4; clocked times depend on Stage 2. Command staffing board is Shared foundations 11.1." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Time clock, time cards, export",
    summary: "An ESO-style time clock page, member time cards with after-the-fact entry and admin approval, and a pay-period CSV export.",
    steps: [
      { n: "2.1", title: "Time clock page (IN, OUT, CLEAR, Note)", status: "New",
        problem: "There is no clock-in page.",
        why: "ESO's Time Clock is a separate sign-in page with IN, OUT, CLEAR, and a Note. Station computers and phones both need it.",
        fix: "A /time-clock page per tenant. Sign-in method is Still open (website login, or the Logistics member PIN on a shared station computer). IN starts a punch with optional pay code and note; OUT ends it; CLEAR resets the form. Times 24-hour, server clock only (the device clock is never trusted).",
        who: "Agent; operator click-check.",
        done: "A member clocks in and out on cifpdil staging from a desktop and a phone; the punch shows on their time card.",
        files: "new src/pages/payroll/TimeClockPage.tsx, src/App.tsx (route), prisma/schema.prisma (TimePunch, after approval).",
        checks: `${VERIFY}. Operator: open https://cifpdil.staging.fireultimate.app/time-clock, IN, wait, OUT.`,
        gate: "Schema approval. Auth approval if the PIN or a kiosk sign-in is chosen." },
      { n: "2.2", title: "Time card, after-the-fact entry, admin approval", status: "New",
        problem: "There is no time card and no way to fix a missed punch.",
        why: "Members forget to punch. Admins must approve corrections.",
        fix: "Member sees only their own card; admins see everyone's. A member adds an after-the-fact entry (date, start, end, code, note); it is Pending until an admin approves or rejects. Show estimated pay (hours x rate); deductions later. Every approval stores who and when.",
        who: "Agent; operator click-check.",
        done: "A member enters a missed shift; the admin approves it; estimated pay updates; another member cannot see it.",
        files: "new src/pages/payroll/TimeCardPage.tsx, payroll routes.",
        checks: `${VERIFY}. Targeted API check: a member GET of another member's card returns 403.`,
        gate: "Depends on 2.1 schema." },
      { n: "2.3", title: "Pay-period close and CSV export", status: "New",
        problem: "There is no export for the payroll company.",
        why: "CSV is enough for now; the payroll company is not known.",
        fix: "Admin closes a pay period and downloads a CSV with the columns the operator approves (Still open). Whether a closed period locks edits is Still open. The download counts as a report pull for Analytics 2.2.",
        who: "Agent; operator click-check.",
        done: "An admin downloads a CSV for the period with only approved hours.",
        files: "payroll routes, new export helper.",
        checks: `${VERIFY}. Operator downloads the CSV on cifpdil staging and opens it in a spreadsheet.`,
        gate: "Still open: CSV columns and lock rule." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Call pay, extra personnel, schedule time",
    summary: "Call hours from reports, additional NERIS personnel, education and on-call entries, meeting and training rosters, and open-seat sign-up reminders. OT hiring callouts stay on the Personnel and scheduling plan.",
    steps: [
      { n: "3.1", title: "Call pay and additional NERIS personnel", status: "New",
        problem: "People who respond off a unit have no payroll path.",
        why: "Call pay should follow who actually responded. Crescent pays everyone attached to an apparatus for the call by hours at one rate.",
        fix: "Add additional personnel on the NERIS call for people not on a unit, without changing the official NERIS export shape. Call pay sources (all allowed): NERIS crew times, phone status stamps (phone plan Stage 3.3; which statuses count is Still open there), and a member claim an admin approves.",
        who: "Agent.",
        done: "Additional personnel can be named on the call, and approved call pay rows are created by the chosen rule.",
        files: "src/pages/NerisReportFormPage.tsx, NerisDraft.payload (resource_units_json), payroll routes. NERIS XML export code must stay unchanged.",
        checks: `${VERIFY}. Run the existing NERIS export tests; export output must be byte-identical for a call without extra personnel.`,
        gate: "NERIS export shape unchanged unless approved. Depends on phone plan 3.3 for stamps." },
      { n: "3.2", title: "Education, on-call, meetings, trainings, open seats", status: "New",
        problem: "Education, on-call, meetings, and trainings have no roster or pay path. Open seats send no reminder.",
        why: "Payroll needs those hours, and members need a nudge to open the calendar and sign up for an open seat. That is separate from an OT callout when minimum manning is not met.",
        fix: "Education and on-call are payroll entries first and can also show in the schedule Info section (src/App.tsx around L939). Meetings and trainings get a roster an admin marks (members later, with approval). Open-seat sign-up reminders start 7 days out (admin can change), repeat daily until filled, and go to the audience the admin picks (Scheduling Group, all members, or members not scheduled) by text and bell, respecting each user's notification settings. They do not hire overtime and do not replace Personnel 4.1.",
        who: "Agent; operator click-check.",
        done: "An education entry pays and shows in Info, a training keeps a roster, and an open seat sends the daily reminder.",
        files: "src/pages/groups/GroupsPage.tsx (Scheduling Groups), server/notifications/smsProvider.mjs, src/pages/notifications/NotificationBell.tsx, a daily job.",
        checks: `${VERIFY}. Operator: leave a seat open 7 days out on cifpdil staging; receive the bell and text next morning.`,
        gate: "Schema approval for rosters if a new table is needed." },
    ],
  },
];

const decided = [
  ["2026-11-29", "Where pay lives", "Payroll is its own setup, not Personnel Management. Ask before adding a person field."],
  ["2026-12-16", "Order", "After NEMSIS, the phone app, and Logistics. Before Analytics and dispatch audio."],
  ["2026-12-16", "Name", "This plan is Payroll. Reports are planned under Analytics."],
  ["2026-12-16 evening", "ESO pieces", "No particular order. Calendar views, time cards, clock in/out, and pay codes all need to be done."],
  ["2026-12-16 evening", "Command calendar", "Main extra view: a command month calendar of individuals and their times. Volunteers and POC need a secondary schedule for on-call, station hours, and standby."],
  ["2026-12-16 evening", "Clock-in", "Clock-in on a shared station computer and on a phone. Anyone may clock. After-the-fact entry is allowed and an admin approves it."],
  ["2026-12-16 evening", "Who sets codes", "Admin. The call type and the shift type can also set the code."],
  ["2026-12-16 evening", "Call pay sources", "NERIS crew times, phone stamps, and an admin-approved member claim."],
  ["2026-12-16 evening", "Pay math", "Show estimated pay. Deductions can come later."],
  ["2026-12-16 evening", "Who sees pay", "Members see only their own time card. Admins see everyone's."],
  ["2026-12-16 evening", "Crescent call pay", "No set shifts. Anyone attached to an apparatus for that call is paid by hours at the same rate. Others may pay by certification or a flat rate for scheduled hours."],
  ["2026-12-16 evening", "Roster", "Initially an admin marks the roster. Members may mark later, with admin approval."],
  ["2026-12-16 evening", "Open seats", "Remind people in a Scheduling Group. Text and bell; each user can change channels."],
  ["2026-12-17", "ESO screens", "Received: Schedule Grid, Schedule Worksheet, Month View, and QM reviews (QM belongs on the NEMSIS plan)."],
  ["2026-12-17", "Schedule setup", "Schedule setup chooses Full time 24/48 (current) or Combination / POC. Volunteer on-call and station hours stay off the 24/48 schedule."],
  ["2026-12-17", "Pay codes", "Start with maintenance, POC, station hours, and on-call."],
  ["2026-12-17", "Export", "CSV is enough for now. Payroll company is not known."],
  ["2026-12-17", "Education and on-call", "Payroll entry first. Can also show in the schedule Info section."],
  ["2026-12-17", "Open-seat timing", "Starts 7 days out (admin can change), repeats daily until filled. Admin picks the audience."],
  ["2026-12-17 afternoon", "POC schedule shape", "Copy ESO's rows: Weekday Station Coverage, On Call Nights, Weekend AM/PM, with names and open shifts."],
  ["2026-12-17 afternoon", "Pay on personnel", "Add an hourly rate for now, unless the department pays everyone the same (Crescent). Larger pay dashboard later."],
  ["2026-12-17 afternoon", "ESO time clock", "Separate sign-in page with IN, OUT, CLEAR, and a Note. Worksheet shows vehicle, shift, Emp ID, name, qualification, times, duration. Detail By Employee shows earning codes (ONW, OCPM, R) and cost centers."],
  ["2026-12-20", "FirstDue notes", "The FirstDue meeting added a Personnel and scheduling plan (Shift Board, call shifts, Job Board, time off, vacation bidding, part-time hour limits) and a Personnel Management hub (Shared foundations Stage 5). Payroll keeps pay setup, time clock, time cards, and export. See Still open for the overlaps. Source: docs/meetings/2026-12-17-firstdue-demo-notes.md."],
  ["2026-12-21", "Shift Board", "Command staffing board lives on Shared foundations Stage 11. Payroll 1.5 keeps the pay-oriented month of people and times, and points at Stage 11 if a Shift Board is needed."],
  ["2026-12-21", "Reminders vs OT callout", "3.2 reminders ask people to open the calendar and sign up. OT callouts (Personnel 4.1) hire overtime when minimum manning is not met. They stay separate."],
];

const stillOpen = [
  ["Pay period (before 1.1)", "Weekly, every two weeks, twice a month, or monthly? What date does the first period start?"],
  ["Overtime (before 1.1)", "No overtime for volunteers/POC, standard 40 hours, or the fire-service FLSA 207(k) cycle for full-time?"],
  ["Rounding (before 1.1)", "Exact minutes, or round punches to 6 / 15 minutes?"],
  ["Clock sign-in (before 2.1)", "On a shared station computer: website username/password, or the Logistics member PIN (Logistics 1.3)?"],
  ["Period lock (before 2.3)", "Once a period is closed and exported, are edits blocked (admin reopen only)?"],
  ["CSV columns (before 2.3)", "Suggested: Emp ID, name, date, pay code, hours, rate, estimated pay, cost center. Add or remove?"],
  ["Earning codes", "Should Fire Ultimate pay codes map 1:1 to ESO-style codes such as R, ONW, and OCPM?"],
  ["Personnel pay dashboard", "Larger profile later: certifications list layout and qualifications. Hourly rate only for now?"],
  ["Comp time (before 1.1)", "The FirstDue Job Board can show comp time for the prevention bureau. Does a comp time balance belong in payroll pay codes?"],
  ["Rate location (before 1.2)", "Hourly rate goes on the new Personnel Management hub (Shared foundations Stage 5). Same column, new screen. OK?"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1", "Stage 2", "Stage 3", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1": "1", "Stage 2": "2", "Stage 3": "3" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview mode (time clock, time cards, CSV) → B4; real payroll after the demo · Earlier: December 21, 2026 (Chicago) · FirstDue overlaps recorded · Branch features/worktree-3 · Planning only · Next is Stage 0.3 pay rules</Text>
        <H1>Fire Ultimate — Payroll plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.3">
        Answer pay period, overtime, rounding, clock sign-in, period lock, CSV columns, and earning codes. No payroll code until NEMSIS, the phone app, and Logistics are ahead of it.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Payroll covers pay setup and codes, an hourly rate, the schedule mode choice and POC month view, the command calendar, the time clock, time cards, CSV export, call pay, additional NERIS personnel, education and on-call time, rosters, and open-seat reminders.</Text>
          <Table
            headers={["Stage", "Purpose", "Schema or auth?"]}
            rows={[
              ["0", "Plan, ESO screens, pay rules", "None."],
              ["1", "Pay setup, rate, schedule mode, POC month, command calendar", "Schema for pay setup and rate."],
              ["2", "Time clock, time card, export", "Schema for punches. Auth if PIN or kiosk sign-in."],
              ["3", "Call pay, extra personnel, schedule time, reminders", "Schema for rosters if needed. NERIS export unchanged."],
            ]}
          />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation. 24-hour time. No secrets in payloadJson. Ask before any person field. No schema, migration, or auth without approval. Neon backup branch before each approved migration.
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
            ["Tenant isolation", "Pay setup, punches, and time cards stay inside one department."],
            ["Who sees pay", "Members see their own card; admins see all. Rates are admin-only in the API, not just hidden on screen."],
            ["Person fields", "Hourly rate is the only approved person field. Ask before adding more."],
            ["Server time", "Punch times come from the server clock, never the device."],
            ["Approval trail", "Every approval or rejection stores who and when."],
            ["Schema", "Pay tables wait for approval. Neon backup branch first."],
            ["NERIS export", "Additional personnel must not change the official NERIS file unless approved."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Deductions and net pay", "Version 1 shows estimated gross pay only."],
            ["Certification and flat combination rates", "Hourly or same-rate first."],
            ["Payroll company integration", "Company not known; CSV first."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
