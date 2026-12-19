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
    summary: "Analytics is the name for saved incident reports, council printouts, and simple usage facts. Admin Functions > Reports is a placeholder (src/appData.ts around L654, isBuilt false).",
    steps: [
      { n: "0.1", title: "Open the Analytics plan", status: "Done",
        problem: "Incident counts, saved searches, last login, and last report pull have no home.",
        why: "Council and officers need the same numbers without rebuilding the filters each time.",
        fix: "This canvas. Maintenance keeps its own Analytics tab (src/pages/maintenance/MaintenanceReportTabs.tsx). This plan is department incident and usage Analytics.",
        who: "Agent.",
        done: "Plan exists.",
        gate: "None." },
      { n: "0.2", title: "Council list, definitions, and menu placement", status: "Next",
        problem: "Kenny's council printouts, the meaning of 'average time for a call', ALS/BLS source, what counts as a report pull, and where Analytics sits in the menu are not decided.",
        why: "A count is only useful if everyone agrees what it measures.",
        fix: "Operator gets Kenny's list or copies and answers Still open. Agent records answers.",
        who: "Operator.",
        done: "Still open rows marked 'before 1.1' and 'before 2.2' are answered.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Incident Analytics and saved templates",
    summary: "Run a search over incidents, save it as a shared template, and print or export it.",
    steps: [
      { n: "1.1", title: "Analytics page with filters and counts", status: "New",
        problem: "There is no incident Analytics page.",
        why: "Officers should not rebuild 'how many ambulance calls' each month.",
        fix: "Data sources: Incident (receivedAt, type, address, apparatusJson), NerisDraft.payload (incident type, unit times), EmsReport.payload (level of care for ALS/BLS, eTimes). Filters: date range, hours of day, incident type, EMS vs fire, station or district, apparatus. Hours criteria: call length, clock window, or unit hours on scene. First numbers: number of calls, number of each call type, ALS vs BLS, average time for a call (definition is Still open). All queries filter by tenantId on the server. Times 24-hour.",
        who: "Agent; operator click-check.",
        done: "On cifpdil staging, the counts for a chosen month match a hand count of the incident list for the same filters.",
        files: "src/appData.ts (menu item and accessKey), server/auth/accessCatalog.mjs (analytics.view), server/auth/permissions.mjs, new server/analytics/ query module, new src/pages/analytics/AnalyticsPage.tsx.",
        checks: `${VERIFY}. Add node --test for the count queries with two tenants (no cross-tenant rows). Operator: pick last month on cifpdil staging; compare total to the incident list.`,
        gate: "No schema for 1.1. Needs Still open definitions and menu placement." },
      { n: "1.2", title: "Saved report templates", status: "New",
        problem: "Filters cannot be saved.",
        why: "Council numbers should rerun the same way every month.",
        fix: "Save the current filters as a named template. Any admin can create; anyone with analytics.view can view and run. Template stores only filter settings (JSON), never results.",
        who: "Agent; operator click-check.",
        done: "A saved template reruns the same filters next month.",
        files: "prisma/schema.prisma (ReportTemplate, after approval), server/analytics/, src/pages/analytics/.",
        checks: `${VERIFY}. Operator: save 'Ambulance calls last month', reload, run it.`,
        gate: "Schema approval." },
      { n: "1.3", title: "Print and export", status: "New",
        problem: "Council gets printouts; there is no print layout.",
        why: "Kenny prints these for council meetings.",
        fix: "Print-friendly view (browser print) and CSV export of the result table. Header shows department, filters, date range, and printed-at time (24-hour). Each export counts as a report pull (2.2).",
        who: "Agent; operator click-check.",
        done: "A template prints cleanly on one page and exports CSV.",
        files: "src/pages/analytics/ (print CSS), export helper.",
        checks: `${VERIFY}. Operator prints to PDF from cifpdil staging.`,
        gate: "None." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Usage facts",
    summary: "Last desktop and last app sign-in, and a history of report pulls.",
    steps: [
      { n: "2.1", title: "Last desktop and last app sign-in columns", status: "New",
        problem: "Session.lastActiveAt exists, but User has no lastLogin. Desktop and app sessions are not told apart.",
        why: "Admins want to see who uses the website and who uses the app.",
        fix: "On each successful login, record the time and source (desktop or app). Personnel Management shows two columns: Last desktop sign-in and Last app sign-in. Admins only. The app source depends on the phone plan Stage 2.1 mobile session type; until then only the desktop column fills.",
        who: "Operator approves (touches login); agent builds.",
        done: "After signing in on the website and the app, both columns show the right times.",
        files: "server/neris-proxy.mjs (POST /api/auth/login around L6428), server/auth/sessions.mjs, prisma/schema.prisma (two columns or a login log, after approval), Personnel Management page under src/pages/personnel/.",
        checks: `${VERIFY}. Operator: sign in on https://cifpdil.staging.fireultimate.app, open Personnel Management, see today's desktop time.`,
        gate: "Auth-adjacent and schema approval. App column depends on phone plan 2.1." },
      { n: "2.2", title: "Report-pull log and admin history view", status: "New",
        problem: "Report downloads are not logged.",
        why: "Admins want to see who last pulled a report.",
        fix: "Log each download the operator lists (Still open; suggested: NERIS export, EMS export, Analytics print/CSV, payroll CSV, personnel/hydrant CSV exports) with user, time, report type, and filters. Personnel Management shows Last report pull; an admin opens the row to see that user's pull history. Admins only.",
        who: "Agent; operator click-check.",
        done: "Downloading an Analytics CSV shows as that user's latest pull, and the history lists it.",
        files: "prisma/schema.prisma (ReportPullLog, after approval), each download route, Personnel Management page.",
        checks: `${VERIFY}. Operator: export a CSV, then open Personnel Management and the user's pull history.`,
        gate: "Schema approval. Needs the download list." },
    ],
  },
];

const decided = [
  ["2026-12-16", "Name", "Call this work Analytics, not Reports."],
  ["2026-12-16", "Order", "After NEMSIS, the phone app, Logistics, and payroll. Before dispatch audio."],
  ["2026-12-16 evening", "Templates", "Any admin can create a saved template."],
  ["2026-12-16 evening", "First filters", "Date range, hours of day, incident type, EMS vs fire, station or district, and apparatus."],
  ["2026-12-16 evening", "Who sees pulls", "Admins only."],
  ["2026-12-17", "First numbers", "Number of calls, number of each call type, ALS or BLS, and average time for a call. Admins run reports for all Analytics."],
  ["2026-12-17", "EMS MC", "EMS Management & Consultants (emsmc.com). Billing comes from the EMS chart. No public API docs found."],
  ["2026-12-17 afternoon", "Templates", "Anyone can view a saved template. Pull history stays with the individual. FirstDue-style pinned dashboard is later."],
  ["2026-12-17 afternoon", "Hours criteria", "Call length, clock window, or unit hours on scene."],
  ["2026-12-17 afternoon", "Last login", "Two columns: last desktop sign-in and last app sign-in."],
  ["2026-12-17 afternoon", "Report pull", "Any report download counts. Admin can open a user's pull history."],
  ["2026-12-17 afternoon", "EMS MC customers", "Kankakee and CI EMS already send to EMS MC. Format not known yet."],
];

const stillOpen = [
  ["Council list (before 1.1)", "Kenny's current council printouts: which numbers and layout?"],
  ["Average time for a call (before 1.1)", "Received to last unit clear? Dispatch to first on scene? Per unit or per call?"],
  ["ALS / BLS (before 1.1)", "Take it from the EMS chart level of care? What about fire calls with no chart?"],
  ["Menu placement (before 1.1)", "Replace the Admin Functions > Reports placeholder, or a new top-level Analytics menu?"],
  ["Pull list (before 2.2)", "Which downloads count? Suggested: NERIS export, EMS export, Analytics print/CSV, payroll CSV, personnel and hydrant CSV."],
  ["FirstDue dashboard screenshots", "Operator will send screenshots of pinned reports and dashboards."],
  ["EMS MC format", "What do Kankakee and CI EMS send today: NEMSIS file, portal upload, or something else?"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1", "Stage 2", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1": "1", "Stage 2": "2" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 17, 2026 evening (Chicago) · Branch features/worktree-3 · Planning only · Next is Stage 0.2 definitions</Text>
        <H1>Fire Ultimate — Analytics plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Get Kenny's council list, define 'average time for a call' and ALS/BLS, pick the menu placement, and list which downloads count as a pull. No Analytics code in this pass.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Analytics saves search filters as report templates, prints the council numbers, and shows last sign-ins and report pulls. Maintenance Cost and Downtime stays on the Maintenance page.</Text>
          <Table
            headers={["Stage", "Purpose", "Schema or auth?"]}
            rows={[
              ["0", "Council list, definitions, menu placement", "None."],
              ["1", "Analytics page, saved templates, print/export", "1.1 none. 1.2 schema."],
              ["2", "Last sign-ins, report-pull log", "Schema. 2.1 touches login; needs approval."],
            ]}
          />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Every query filters by tenantId on the server. 24-hour time. No schema, migration, or auth without approval.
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
            ["Tenant isolation", "Templates, counts, and usage facts stay inside one department. Filter by tenantId in the query, not after."],
            ["Patient data", "Analytics shows counts and averages, not patient names or chart text."],
            ["Usage facts", "Sign-in times and pull history are admin-only in the API."],
            ["Schema", "Template, login, and pull-log tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["FirstDue-style pinned dashboard", "Waiting for the operator's screenshots."],
            ["EMS MC", "Billing company. Send format unknown; billing work, not a chart field."],
            ["Conditionally required vitals", "Belongs on the NEMSIS plan after Stage 11.5's required-vitals setting."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
