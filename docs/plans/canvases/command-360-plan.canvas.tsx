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
    summary: `Command 360 is the operator's name for a FirstDue-style command board (${NOTES}, Part 1 bullet 1, Part 1 bullet 7, Part 2 bullet 10). Nothing like it exists in the app today.`,
    steps: [
      { n: "0.1", title: "Record the FirstDue notes and open this plan", status: "Done",
        problem: "The command board idea lived only in the operator's meeting notes.",
        why: "It is a large feature that touches the phone app, the schedule, pre-plans, exposures, and NERIS.",
        fix: "This canvas, created December 20, 2026. Each step cites the note it came from.",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None." },
      { n: "0.2", title: "Operator sends the dry-erase board photos and answers Still open", status: "Next",
        problem: "The board layout, benchmarks, PAR rules, and RED BOX contents are not written down.",
        why: "The operator said the Kankakee dry-erase command board is basically the same as FirstDue's. Copying a board crews already know is the fastest path.",
        fix: "Operator sends photos of the dry-erase command board and a RED BOX example (floor plan page, occupant list). Operator answers the Still open table. Agent records answers on the Decisions tab and adjusts Stages 1 to 4.",
        who: "Operator.",
        done: "Photos received and every Still open row marked 'before 1.1' is answered.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Board, templates, and units",
    summary: "One board per incident. Admin templates for the boxes. Units dragged in as they arrive.",
    steps: [
      { n: "1.1", title: "Command 360 page for one incident (P1-1)", status: "New",
        problem: "Command is only an apparatus status (phone plan decision 2026-12-17). There is no board.",
        why: "On FirstDue, tapping Command on scene opens the board on the tablet.",
        fix: "1) A Command 360 page for one incident, laid out for an iPad in landscape and usable on a desktop. 2) Opens from phone plan 5.4 (Command status) and from the incident on the desktop. 3) The board is saved against the incident: boxes, which unit or crew is in each, and a time-stamped log of every move. 4) Only one person 'has command' on the board at a time; command can be transferred, which is logged. 5) Behind the Command 360 menu switch (Shared foundations Stage 4).",
        who: "Operator approves schema; agent builds; operator click-check on an iPad.",
        done: "A test incident on cifpdil staging opens an empty board on an iPad and on a desktop; reloading keeps its state.",
        files: "New src/pages/command360/, new server/modules/command360.mjs, server/modules/registerModuleRoutes.mjs, prisma/schema.prisma (board and log tables, after approval), src/appData.ts, server/auth/accessCatalog.mjs (command360.use).",
        checks: `${VERIFY}. node --test that a second tenant cannot read or move units on the board.`,
        gate: "Schema approval. Depends on 0.2 answers." },
      { n: "1.2", title: "Board templates: Tactical and Divisions (P1-1)", status: "New",
        problem: "Departments organize the fireground differently.",
        why: "From the notes: one template with Primary Fire Attack, Search, RIT, Rehab, Secondary Fire Attack, and On Deck companies; a second divided by divisions Alpha, Bravo, Charlie, Delta. Boxes must be customizable.",
        fix: "Admin screen to build templates: named boxes, order, color, optional required box (for example RIT). Ship the two defaults from the notes. The officer picks a template when opening the board and can add a box on the fly.",
        who: "Agent; operator click-check.",
        done: "Both default templates exist; an admin adds a 'Ventilation' box and it shows on new boards.",
        files: "src/pages/command360/, Admin Functions settings page, department settings (no secrets).",
        checks: `${VERIFY}.`,
        gate: "Depends on 1.1." },
      { n: "1.3", title: "Unit list and drag and drop as units arrive (P1-1)", status: "New",
        problem: "The officer needs every unit on the call in one place.",
        why: "From the notes: drag apparatus into boxes as they arrive; staging fills in automatically if the Staging officer also uses the app.",
        fix: "1) Side list of units on the call: CAD units from the incident, units marked On Scene or Staging in the phone app, and box card units (1.4). 2) Drag a unit into a box; every move is logged with time. 3) A Staging column fills itself from units with the Staging status. 4) Moves show on every open board for that incident within seconds (Shared foundations Stage 10).",
        who: "Agent; operator click-check with two devices.",
        done: "Moving E1 into Primary Fire Attack on one iPad shows on a second iPad and in the log with the time.",
        files: "src/pages/command360/, incident units (apparatusJson), phone status data (phone plan 3.3).",
        checks: `${VERIFY}. Two-device staging test on cifpdil.`,
        gate: "Depends on 1.1, phone plan 3.3, and Shared foundations Stage 10." },
      { n: "1.4", title: "Expected units from box cards (P1-1)", status: "New",
        problem: "Mutual-aid departments that do not use Fire Ultimate never appear in the app.",
        why: "From the notes: the board can fill in apparatus on scene from box cards when they are not using this app.",
        fix: "Department enters its box cards (for each box area and alarm level, the list of units). When a call's address falls in a box area, the board lists the expected units for the current alarm level as 'not on app'; the officer marks them arrived and drags them like any other unit. Box areas can reuse map geofences.",
        who: "Operator supplies box card data; agent builds.",
        done: "A test call in a box area lists the first-alarm units, including mutual-aid units that do not use the app.",
        files: "Box card settings screen, server/modules/maps.mjs geofences (reuse), src/pages/command360/.",
        checks: `${VERIFY}.`,
        gate: "Box card data source (Still open). Schema approval if stored in a table." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Crews, timers, and benchmarks",
    summary: "Show who is on each unit, split crews, run PAR and IDLH clocks, and stamp benchmark times.",
    steps: [
      { n: "2.1", title: "Crews on each unit, and split crews (P1-1)", status: "New",
        problem: "A unit card alone does not say who is inside the building.",
        why: "From the notes: dragging a unit shows its crew, and a crew of 4 can be split, for example 2 to outside ventilation and 2 to primary search.",
        fix: "Each unit card lists its riders: from apparatus sign-in and schedule seats (Shared foundations Stage 5 person record), editable on the board. 'Split' creates sub-crews that can go to different boxes; each sub-crew keeps its own timers and log. Riders can be added or moved by hand.",
        who: "Agent; operator click-check.",
        done: "T1 with 4 riders splits into two crews of 2 in Ventilation and Search, and each shows its own names.",
        files: "src/pages/command360/, schedule assignments API (read).",
        checks: `${VERIFY}.`,
        gate: "Depends on 1.3 and Shared foundations Stage 5." },
      { n: "2.2", title: "PAR timer and time in the IDLH atmosphere (P1-1)", status: "New",
        problem: "Personnel accountability reports (PAR) and time inside an IDLH (immediately dangerous to life or health) atmosphere are tracked on paper today.",
        why: "From the notes: the board starts timers for PAR and for how long crews were in the IDLH atmosphere.",
        fix: "1) PAR clock per incident with an admin default interval (Still open) and a visible and audible alert when due. 2) PAR check: officer confirms each crew; missed crews stay red. 3) Entry and exit buttons per crew record time in IDLH; total shown on the crew. 4) All times from the server clock, 24-hour, saved to the board log.",
        who: "Agent; operator click-check.",
        done: "A crew marked entered shows a running IDLH clock; PAR alerts at the set interval and logs who answered.",
        files: "src/pages/command360/, server/modules/command360.mjs.",
        checks: `${VERIFY}. Unit test timer math with server times.`,
        gate: "Depends on 2.1. PAR interval and alert rules from 0.2." },
      { n: "2.3", title: "Benchmarks along the side (P1-1)", status: "New",
        problem: "Benchmark times (for example primary search all clear, fire under control) are written on the board by hand.",
        why: "From the notes: the board has benchmarks on the side; the times also matter for NERIS.",
        fix: "Side list of benchmarks from a department list (suggested: command established, water supply, primary search all clear, secondary all clear, fire under control, loss stopped, utilities controlled, overhaul complete). Tapping stamps the time; times can be corrected with a logged edit.",
        who: "Agent; operator gives the benchmark list.",
        done: "Tapping 'Fire under control' stamps the time in the log and on the incident.",
        files: "src/pages/command360/.",
        checks: `${VERIFY}.`,
        gate: "Benchmark list from 0.2." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Building information (RED BOX idea)",
    summary: "Kankakee uses a RED BOX with floor plans and occupant lists for high rises. The operator wondered if a Command 360 area could replace it (Part 1 bullet 7). Exploratory.",
    steps: [
      { n: "3.1", title: "Building tab on the board (P1-7)", status: "New",
        problem: "Floor plans, occupant lists, and pre-plan facts are on paper in the RED BOX or in separate screens.",
        why: "The incident commander needs them on the same screen as the units.",
        fix: "A Building tab on the board for the incident address: quick pre-plan summary and markers (Fire Prevention plan Stage 1), floor plan files by floor, occupant or tenant lists for high rises, hazards, Knox box, FACP and shutoff locations, and contacts. Read only on the board. Floor plans and lists are uploaded on the pre-plan (Fire Prevention plan Stage 2 and file storage).",
        who: "Agent after Fire Prevention Stage 1 and Shared foundations Stage 1; operator decides whether it replaces the RED BOX.",
        done: "A high-rise test pre-plan with two floor plans and an occupant list shows on the board's Building tab.",
        files: "src/pages/command360/, Fire Prevention pre-plan API, file storage download route.",
        checks: `${VERIFY}.`,
        gate: "Depends on Fire Prevention plan Stage 1, Shared foundations Stage 1, and the RED BOX answers in 0.2." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Saving, NERIS, and exposures",
    summary: "What happens on the board feeds the incident record, NERIS, and the members' exposure records.",
    steps: [
      { n: "4.1", title: "Command log and printable timeline", status: "New",
        problem: "Once the call clears, the board must still be readable.",
        why: "After-action reviews and legal records need who went where and when.",
        fix: "Read-only timeline of every move, PAR, IDLH entry and exit, benchmark, and command transfer, printable from the incident.",
        who: "Agent.",
        done: "The timeline of a test incident prints with 24-hour times.",
        files: "src/pages/command360/, incident detail page.",
        checks: `${VERIFY}.`,
        gate: "Depends on Stage 1 and 2." },
      { n: "4.2", title: "Fill NERIS from the board (P1-1)", status: "New",
        problem: "Benchmark and unit times are typed into NERIS again by hand.",
        why: "From the notes: everything on the board can also go into NERIS.",
        fix: "Map board data to NERIS fields where NERIS has them (unit arrival and assignment times, tactic times, benchmark times, personnel on units). Follow the phone plan Sync rule: fill empty fields; if a person already edited a field, show the board value as proposed. NERIS field names checked against 1.5 (backlog plan 7.1).",
        who: "Agent; operator click-check on the NERIS report.",
        done: "After a test board, the NERIS report shows the board's times as filled or proposed values.",
        files: "src/pages/NerisReportFormPage.tsx, NERIS draft save in server/neris-proxy.mjs.",
        checks: `${VERIFY}. NERIS export tests unchanged for incidents without a board.`,
        gate: "Depends on backlog plan 7.1. Any NERIS export shape change needs approval." },
      { n: "4.3", title: "Exposures from the board (P2-10)", status: "New",
        problem: "Exposures seen on the fireground are recorded later, if at all.",
        why: "From the notes: exposures are also on the command board, and link back to the member.",
        fix: "A crew or member on the board can get an exposure entry (type, time). It saves to the shared exposure record (Shared foundations Stage 6) with the incident and the other members present, and shows on each member's record (Health and wellness plan).",
        who: "Agent.",
        done: "An exposure added for T1's crew appears on all four members' exposure lists.",
        files: "src/pages/command360/, exposures API.",
        checks: `${VERIFY}.`,
        gate: "Depends on Shared foundations Stage 6." },
    ],
  },
];

const decided = [
  ["2026-12-20", "Name", "The command board feature is called Command 360."],
  ["2026-12-20", "Entry", "Opens when an apparatus taps Command on the tablet on scene (phone plan 5.4)."],
  ["2026-12-20", "Templates", "Customizable boxes. Defaults: Tactical (Primary Fire Attack, Search, RIT, Rehab, Secondary Fire Attack, On Deck) and Divisions (Alpha, Bravo, Charlie, Delta)."],
  ["2026-12-20", "Crews", "Dragging a unit shows its crew; crews can be split."],
  ["2026-12-20", "NERIS", "Board information should feed NERIS."],
  ["2026-12-20", "RED BOX", "Replacing the RED BOX with a Command 360 area is an idea to explore, not a decision."],
];

const stillOpen = [
  ["Board photos (before 1.1)", "Send photos of the Kankakee dry-erase command board."],
  ["Devices (before 1.1)", "iPad on the command apparatus only, or also a desktop at a command post? Phones view only?"],
  ["Who can move units (before 1.3)", "Only the person with command, or also the Staging officer and division supervisors?"],
  ["Box cards (before 1.4)", "Where do box cards come from today (MABAS cards, a spreadsheet, CAD)? Should a department enter them in Fire Ultimate?"],
  ["PAR rules (before 2.2)", "Default PAR interval (10, 15, 20 minutes?) and what triggers a PAR besides the clock."],
  ["Benchmarks (before 2.3)", "Which benchmarks does Kankakee use?"],
  ["RED BOX (before 3.1)", "What is in the RED BOX today, and who keeps it current?"],
];

const dependsOn = [
  ["Phone plan 2.2, 3.3, 5.4", "Apparatus sign-in, statuses, and the Command entry point"],
  ["Shared foundations Stage 10", "Live updates so several devices see the same board"],
  ["Shared foundations Stage 5", "Person record for crews"],
  ["Shared foundations Stage 1", "Floor plan files"],
  ["Shared foundations Stage 6", "Exposure record"],
  ["Shared foundations Stage 4", "Command 360 menu switch"],
  ["Fire Prevention plan Stage 1", "Quick pre-plan data for the Building tab"],
  ["Backlog plan 7.1", "NERIS 1.5 field names before 4.2"],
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
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview mode (board, PAR timer, benchmarks, timeline) → B5 · Earlier: December 21, 2026 (Chicago) · Menu switch noted · Branch feature/demo-modules (planning) · Planning only · Next is Stage 0.2 board photos</Text>
        <H1>Fire Ultimate — Command 360 plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Send photos of the dry-erase command board and a RED BOX example, then answer Still open. No Command 360 code until the phone app has apparatus sign-in and statuses.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Command 360 is a digital version of the dry-erase command board: units dragged into assignments, crews split, PAR and IDLH clocks, benchmark times, building information, and a log that feeds NERIS and members' exposure records.</Text>
          <Text size="small" tone="secondary">Source: {NOTES} (Part 1 bullets 1 and 7, Part 2 bullet 10).</Text>
          <H3>Needs these first</H3>
          <Table headers={["Plan and step", "Why"]} rows={dependsOn} striped />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation on every board read and write. 24-hour server times. No schema, migration, or auth without approval. Never overwrite a NERIS field a person already edited.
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
            ["Tenant isolation", "Boards, logs, and box cards belong to one department. Every read checks the session tenant."],
            ["Log", "The board log is append-only. Corrections add a new logged entry."],
            ["Times", "Server clock, 24-hour. Device clocks are not trusted."],
            ["NERIS", "Fill empty fields only; person edits win and board values show as proposed. No export shape change without approval."],
            ["Exposures", "Personal health data; follows the privacy rule from the Health and wellness plan."],
            ["Schema", "Board and log tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Offline board", "Version 1 needs a live connection, like the phone app."],
            ["Mutual-aid departments viewing the board", "Needs Shared foundations Stage 3 and a sharing decision."],
            ["Mayday workflow", "Not in the notes; worth asking once the board works."],
            ["Accountability tag or passport scanning", "Not in the notes; hardware question."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
