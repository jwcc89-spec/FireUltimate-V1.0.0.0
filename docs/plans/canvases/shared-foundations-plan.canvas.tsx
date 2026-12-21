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

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 && npm run lint && npm run build && npm test";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: "Three pieces are needed by more than one plan and had no owner. This canvas owns them. The other plans point here instead of building their own copy.",
    steps: [
      { n: "0.1", title: "Open the Shared foundations plan", status: "Done",
        problem: "File storage, a superadmin screen, and mutual-aid department links were each assumed by two or more plans, and no plan built them.",
        why: "If each plan builds its own version, the app ends up with two storage systems or two mutual-aid lists that disagree.",
        fix: "This canvas, created December 17, 2026 evening. Each stage below names the plans that depend on it.",
        who: "Agent.",
        done: "Plan exists. Dependent plans link to these stage numbers.",
        gate: "None. Planning only." },
      { n: "0.2", title: "Answer the Still open questions", status: "Next",
        problem: "Storage provider and mutual-aid responder rules are not chosen yet.",
        why: "Stage 1 cannot start without a storage account. Stage 3 needs the IaR comparison.",
        fix: "Operator answers the Still open table. Agent records answers on the Decisions tab.",
        who: "Operator.",
        done: "Storage provider chosen and mutual-aid responder visibility rule written down.",
        gate: "None." },
      { n: "0.3", title: "Add the FirstDue meeting foundations (Stages 4 to 10)", status: "New",
        problem: "The FirstDue meeting notes (docs/meetings/2026-12-17-firstdue-demo-notes.md) added features that share the same building blocks: module packages, one person record with qualifications, exposures, field rules, background jobs, an AI service, and live screen updates.",
        why: "The operator asked that work affecting several areas be noted so it is done first. If each plan builds its own copy, the app ends up with two of everything.",
        fix: "Stages 4 to 10 below, added December 20, 2026. Each names the plans that depend on it. The FirstDue intake canvas (firstdue-intake-plan.canvas.tsx) holds the proposed order. Nothing here is approved for build yet; the operator answers the new Still open rows first.",
        who: "Agent (planning). Operator answers Still open.",
        done: "Operator confirms or changes Stages 4 to 10 and their order.",
        gate: "None. Planning only." },
    ],
  },
  {
    id: "1", name: "Stage 1 — File storage",
    summary: "One tenant-scoped file store for audio clips, Logistics photos, and later attachments. Today the app has no file storage; images sit as base64 inside JSON.",
    steps: [
      { n: "1.1", title: "Storage account, server upload and download helpers, retention delete", status: "New",
        problem: "There is no S3, R2, or blob storage. src/pages/prevention/preventionUtils.ts stores images as base64 in JSON until storage exists.",
        why: "Dispatch audio (30-second clips, 90-day keep) and Logistics photos cannot be built without a file store. Base64 in JSON bloats rows and cannot expire.",
        fix: "1) Operator creates the storage bucket (Cloudflare R2 suggested; S3-compatible). 2) Keys go in Render env only (for example STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, STORAGE_ENDPOINT). Never in payloadJson or the browser. 3) Add a server helper module (for example server/storage/fileStore.mjs) with putObject, getSignedUrl (short expiry), deleteObject. 4) Every object key starts with the tenantId: <tenantId>/<module>/<id>. 5) Downloads go through a server route that checks the session tenant before returning a signed URL. 6) A daily job deletes objects past their module's retention (dispatch audio: 90 days). 7) A file metadata table (tenantId, module, key, size, contentType, createdAt, deleteAfter) needs schema approval.",
        who: "Operator creates the bucket and env vars; operator approves the schema; agent builds.",
        done: "A test upload from one tenant can be downloaded by that tenant only, a second tenant gets 403/404, and an object past deleteAfter is removed by the job.",
        files: "New server/storage/fileStore.mjs; route registration in server/modules/registerModuleRoutes.mjs; prisma/schema.prisma (after approval); render.yaml or Render dashboard env.",
        checks: `${VERIFY}. Add a node --test file for tenant prefix and signed URL tenant check. Staging: 1) Merge to staging/staging-checks. 2) Apply the approved migration after a Neon backup branch named backup-YYYY-MM-DD-file-storage. 3) Agent runs a targeted API check (upload, download as cifpdil, download attempt from another tenant host fails).`,
        gate: "Operator account and env vars; schema approval for the metadata table." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Superadmin console",
    summary: "A Fire Ultimate HQ-only screen. Today platform work uses the X-Platform-Admin-Key header on /api/admin/* by hand.",
    steps: [
      { n: "2.1", title: "Superadmin-only page and server guard", status: "New",
        problem: "The superadmin role exists (src/roleHierarchy.ts), but there is no superadmin screen. Platform routes in server/neris-proxy.mjs (around L1780) need the PLATFORM_ADMIN_KEY header.",
        why: "Dispatch audio tone setup must live on a screen only Fire Ultimate HQ can open, not inside department Admin Functions.",
        fix: "1) Add a /platform route and page, hidden from the department menu. 2) Server guard: the session user must have role superadmin on the HQ tenant (operator confirms which tenant is HQ). 3) First panel: tenant list (read only). 4) Later panels are added by other plans (dispatch audio tones first). 5) Every platform write is logged with actor and time. Do not expose PLATFORM_ADMIN_KEY to the browser.",
        who: "Operator approves the auth change; agent builds.",
        done: "A superadmin on the HQ tenant opens /platform and sees the tenant list. A department admin gets 403 on the page and its API.",
        files: "src/App.tsx (route), new src/pages/platform/PlatformPage.tsx, server/auth/permissions.mjs, server/auth/accessCatalog.mjs, src/roleHierarchy.ts (read only), server/neris-proxy.mjs (platform routes).",
        checks: `${VERIFY}. Staging click steps: 1) Sign in as the HQ superadmin, open /platform, see tenants. 2) Sign in on https://cifpdil.staging.fireultimate.app as a department admin, open /platform, get access denied.`,
        gate: "Auth approval. Still open: which tenant counts as HQ." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Mutual-aid department links",
    summary: "One list of partner departments, set by each department admin. Phone map sharing, mutual-aid responders, and mutual-aid audio all read this list.",
    steps: [
      { n: "3.1", title: "Mutual-aid link table and admin screen", status: "New",
        problem: "No table records which departments are mutual-aid partners. Three plans need it.",
        why: "Without one source, cross-department reads risk leaking data to a department that was never linked.",
        fix: "1) Link table: tenantId (owner), partnerTenantId, createdBy, createdAt. One-way: the owner chooses whom it shares with; the other department does not have to accept (decided for maps 2026-12-17). 2) Admin Functions screen to add or remove partners, picking from Fire Ultimate departments by name. 3) A server helper canShareWith(ownerTenantId, viewerTenantId) used by every cross-tenant read. 4) No cross-tenant read anywhere without that helper returning true, or the item being marked public.",
        who: "Operator approves the schema; agent builds.",
        done: "cifpdil can add a partner; the partner can read only items cifpdil marked mutual-aid or public; an unlinked department reads nothing.",
        files: "prisma/schema.prisma (after approval), new server/mutualAid/links.mjs, src/appData.ts (Admin Functions item), server/auth/accessCatalog.mjs.",
        checks: `${VERIFY}. Add node --test for canShareWith. Staging: migration after a Neon backup branch; click steps on cifpdil: Admin Functions > Mutual Aid, add a partner, remove it.`,
        gate: "Schema approval. Depends on answer for responder visibility (Still open)." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Module packages per department",
    summary: "What each department bought decides which modules it sees. From the FirstDue notes (P1-3): quick pre-plan comes with the basic package (CAD, map view); the full pre-plan is in a Fire Prevention package.",
    steps: [
      { n: "4.1", title: "Decide the package list", status: "New",
        problem: "Every department on a deploy sees the same modules. Access is trimmed only by permissions and the menu isBuilt flag (src/appData.ts). There is no per-department module switch.",
        why: "Every new plan (Fire Prevention, Command 360, AI, Health and wellness, Analytics, Logistics, payroll) needs to know which package it belongs to before its menu items are built.",
        fix: "Operator writes the package list. Starting suggestion to react to: Basic (incidents, CAD, map view, quick pre-plan, NERIS, schedule, Groups), EMS (charts, NEMSIS, QM), Fire Prevention (full pre-plans, inspections, organizer, permits later), Operations (Logistics, Maintenance), Personnel and payroll (scheduling revamp, call shifts, time clock, payroll), Analytics (dashboards, report builder, scheduled reports), Command 360, AI assistant, Health and wellness. Record which menu items and permission keys each package owns.",
        who: "Operator decides; agent records the table on this canvas.",
        done: "Every current menu group and every planned module is assigned to one package.",
        gate: "None. Planning only." },
      { n: "4.2", title: "Department module switches, set only by Fire Ultimate HQ", status: "New",
        problem: "No storage or check exists for which modules a department has.",
        why: "A department admin must not be able to switch on a module it did not buy, so the switch cannot live in DepartmentDetails.payloadJson, which department admins edit.",
        fix: "1) Store enabled modules per tenant on the Tenant record or a TenantModule table (schema approval). 2) Set them on the superadmin console (Stage 2). 3) The menu hides items of disabled modules. 4) A server guard returns 403 for API routes of a disabled module, next to the existing permission check. 5) Every existing department starts with the modules it has today, so nothing disappears on release day.",
        who: "Operator approves schema and auth-adjacent guard; agent builds.",
        done: "Turning off Fire Prevention for a test tenant hides its menu and its API returns 403; cifpdil is unchanged.",
        files: "prisma/schema.prisma (after approval), server/auth/permissions.mjs, server/auth/accessCatalog.mjs, server/modules/registerModuleRoutes.mjs, src/appData.ts, platform page from Stage 2.",
        checks: `${VERIFY}. node --test for the module guard with an enabled and a disabled tenant.`,
        gate: "Schema and auth approval. Depends on 4.1 and Stage 2." },
    ],
  },
  {
    id: "5", name: "Stage 5 — One person record and qualifications",
    summary: "From the FirstDue notes (P2-9, P2-19): everything about one person in one place, and qualifications that the schedule, call shifts, Command 360, and payroll can all read.",
    steps: [
      { n: "5.1", title: "List every place a person is edited today and pick the master record", status: "New",
        problem: "Person data is split: Personnel Management (users, PersonnelDetails, access), Scheduler Settings > Personnel (schedulerPersonnel in DepartmentDetails.payloadJson, with qualifications), Profile, EMS Settings crew roster, and schedule assignments.",
        why: "The Personnel Management hub, qualification-based scheduling, call shifts, exposures, score cards, and pay rates all need one answer to 'who is this person and what are they qualified for'.",
        fix: "Agent writes a field-by-field table (field, where stored, who edits, who reads) and proposes the master record for each field. No code. The existing screens can stay where they are (operator, P2-19); the hub links to them.",
        who: "Agent; operator reviews.",
        done: "Operator approves the table and the master record for each field.",
        files: "Read only: src/pages/personnel/, src/App.tsx DepartmentDetailsPage, server/modules/personnel.mjs, src/scheduleUtils.ts, server/trades/eligibility.mjs, prisma/schema.prisma PersonnelDetails.",
        gate: "None. Planning only." },
      { n: "5.2", title: "Qualifications a person holds, with expiry", status: "New",
        problem: "Qualifications are an ordered list on scheduler personnel. Eligibility works as a hierarchy (server/trades/eligibility.mjs): a higher rank can fill a lower seat.",
        why: "That fits Kankakee. FirstDue schedules by the exact qualifications a person holds, which fits more departments. Call shifts and the smart move (Personnel and scheduling plan Stage 4) need it.",
        fix: "1) Department defines its qualification list (Firefighter, Driver/Engineer, Officer, Paramedic, EMT, and so on) with optional expiry tracking. 2) A person holds any number of them, each with optional issued and expiry dates. 3) Eligibility mode per department: Hierarchy (today, default for Kankakee) or Exact qualifications. 4) Migrate today's lists without changing who is eligible in Hierarchy mode.",
        who: "Operator approves schema; agent builds.",
        done: "Kankakee eligibility is unchanged after migration; a test department in Exact mode only offers a seat to people holding that qualification.",
        files: "prisma/schema.prisma (after approval), server/trades/eligibility.mjs, src/scheduleUtils.ts, Personnel screens.",
        checks: `${VERIFY}. Existing trade eligibility tests must pass unchanged; add tests for Exact mode.`,
        gate: "Schema approval. Depends on 5.1." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Shared exposure record",
    summary: "From the FirstDue notes (P2-8, P2-10, P2-30): one exposure record that EMS charts, NERIS reports, inspections, Command 360, training, and PPE events all write to, listed on the person.",
    steps: [
      { n: "6.1", title: "Exposure types and the exposure record", status: "New",
        problem: "Exposures exist only as report fields: NERIS exposures (which in NERIS means nearby property exposed to the fire), NERIS casualties, and EMS work-related exposure (eOther.05 and eOther.06). Logistics plans a PPE exposure event. Nothing ties an exposure to the member.",
        why: "A member's exposure history must be complete for health and wellness and cancer presumption records, no matter where it was entered.",
        fix: "1) Department exposure type list (smoke and products of combustion, blood or body fluid, hazardous materials, noise, heat, injury, and so on). 2) Exposure record: tenantId, person, type, date and times, source kind and id (incident, EMS chart, inspection, training, Command 360, PPE event), other personnel present, notes. 3) Call it 'Personnel exposure' on screens so it is not confused with NERIS exposures. 4) Read access is limited to the person, their officers, and a health permission (Health and wellness plan decides).",
        who: "Operator approves schema and the privacy rule; agent builds.",
        done: "An exposure saved from an EMS chart and one from an inspection both list on the member's record.",
        files: "prisma/schema.prisma (after approval), new server/modules/exposures.mjs, server/auth/accessCatalog.mjs.",
        checks: `${VERIFY}. node --test: another tenant and a member without health rights cannot read exposures.`,
        gate: "Schema approval. Privacy rule from the Health and wellness plan 0.2." },
    ],
  },
  {
    id: "7", name: "Stage 7 — Field rules shared by NERIS and EMS",
    summary: "From the FirstDue notes (P2-3, P2-6): admins write rules like 'when the call type is Chest Pain, require these fields and these procedures'. One rule format for both reports.",
    steps: [
      { n: "7.1", title: "One rule format and engine", status: "New",
        problem: "EMS Edit Fields already has hide, require, and conditionally require (NEMSIS plan Stage 12). NERIS has only an always-required list and the planned but unbuilt docs/plans/CONDITIONAL_REQUIRED_FIELDS_MULTI_LAYER_PLAN.md.",
        why: "Two rule systems would behave differently and confuse admins.",
        fix: "1) Rule: when (one or more conditions on any field, such as call type or impression) then require fields, hide fields, show fields, or require procedures or medications. 2) Start from the EMS Edit Fields rule format so existing rules keep working. 3) NERIS adopts the same engine (replaces the separate nerisConditionalRules idea). 4) Rules live in department settings (no secrets). 5) Admin-hidden fields stay hidden even when the Required Fields toggle is off (P2-4).",
        who: "Agent; operator approves the rule format.",
        done: "A Chest Pain rule makes a 12-lead procedure required on the EMS chart, and a NERIS rule with the same format works on the NERIS form.",
        files: "src/pages/ems/EmsEditFields.tsx, server/modules/ems.mjs (agency settings), src/pages/NerisReportFormPage.tsx, src/nerisMetadata.ts.",
        checks: `${VERIFY}. Unit tests for rule evaluation; existing EMS Edit Fields rules unchanged.`,
        gate: "No schema expected. Used by NEMSIS plan 15.6 and NERIS rules." },
    ],
  },
  {
    id: "8", name: "Stage 8 — Background jobs and outbound delivery",
    summary: "One place to run scheduled work and send email, text, voice calls, and SFTP files. Needed by scheduled reports, call shifts, open-seat reminders, due alerts, and storage retention.",
    steps: [
      { n: "8.1", title: "Job runner", status: "New",
        problem: "Each plan assumes its own 'daily job' (storage retention 1.1, payroll 3.2 open-seat reminders, Logistics due alerts). FirstDue scheduled reports (Analytics 5.1) and call shifts (Personnel and scheduling 4.1) need timed and triggered jobs too.",
        why: "One runner with a log is easier to watch and safer than many hidden timers.",
        fix: "A job table or Render cron that calls a protected server route. Each job is tenant-scoped, logged with start, end, result, and error, and safe to rerun. Times in the department time zone, 24-hour.",
        who: "Operator approves schema and any Render cron service; agent builds.",
        done: "A test job runs on schedule on staging and its log shows one row per run per tenant.",
        files: "New server/jobs/, render.yaml or Render dashboard, prisma/schema.prisma (after approval).",
        checks: `${VERIFY}. node --test for next-run times and tenant scoping.`,
        gate: "Schema approval; Render plan cost if a cron service is added." },
      { n: "8.2", title: "Delivery channels: email, text, voice call, SFTP", status: "New",
        problem: "Email (Resend) and text (Twilio) exist for messaging. Voice calls (FirstDue 'robo call' for call shifts) and SFTP file drops (scheduled reports, maybe a CAD feed) do not.",
        why: "Call shifts need a phone call that reads the open shift and takes a reply. Scheduled reports may need to land in another system's folder.",
        fix: "Add a voice-call sender (Twilio Voice) with press-1-to-accept, and an SFTP sender. Credentials in Render env or a secret store, never payloadJson or the browser. Every send is logged per tenant. Staging keeps MESSAGING_MODE=log unless deliberately testing live.",
        who: "Operator sets up accounts and approves costs; agent builds.",
        done: "On staging with live mode switched on for a test, a voice call reaches the operator's phone and an SFTP test file lands on a test server.",
        files: "server/notifications/ (existing providers), new voice and SFTP providers.",
        checks: `${VERIFY}. Log mode by default on staging.`,
        gate: "Accounts, costs, and secret storage approval." },
    ],
  },
  {
    id: "9", name: "Stage 9 — AI service",
    summary: "From the FirstDue notes (P1-4, P2-1, P2-13, P2-15): voice narratives that fill report fields, and AI pre-review for QM. Both send report text, which can include patient data, to an outside AI vendor.",
    steps: [
      { n: "9.1", title: "Pick the AI vendor and sign a BAA", status: "New",
        problem: "There is no AI code or vendor. EMS narratives are protected health information.",
        why: "HIPAA requires a Business Associate Agreement with any vendor that receives patient data (NEMSIS plan Stage 9). The vendor must not train on our data.",
        fix: "Operator chooses a vendor that signs a BAA and offers zero data retention (for example OpenAI, Anthropic, Google, or Microsoft Azure under their healthcare terms). Record cost per report estimate. Department switch through the AI package (Stage 4).",
        who: "Operator.",
        done: "Signed BAA on file and vendor recorded on this canvas.",
        gate: "Operator contract. Nothing with patient data is sent before this." },
      { n: "9.2", title: "Server AI helper with audit log", status: "New",
        problem: "No shared helper exists.",
        why: "Every AI call must stay server-side, be logged, and be limited per department.",
        fix: "One server module: speech-to-text and text-to-fields calls, the API key only in Render env, a log row per call (tenant, user, feature, time, size, no report text stored in the log), and a monthly limit per department.",
        who: "Agent after 9.1.",
        done: "A test call from staging is logged and the key never reaches the browser.",
        files: "New server/ai/, Render env.",
        checks: `${VERIFY}. Check the built browser bundle does not contain the key.`,
        gate: "Depends on 9.1. Schema approval for the log table." },
    ],
  },
  {
    id: "10", name: "Stage 10 — Live updates to open screens",
    summary: "Push changes to open screens without reloading. Needed by Command 360 (several iPads on one board), the phone call screens, and the display board.",
    steps: [
      { n: "10.1", title: "Server push channel per department", status: "New",
        problem: "Screens poll or reload today. Server-Sent Events or WebSocket is parked on the backlog plan.",
        why: "On a fire, the command officer and the staging officer must see the same board within seconds (FirstDue notes P1-1).",
        fix: "A tenant-scoped push channel (Server-Sent Events first, simpler on Render). The server checks the session tenant before subscribing. Messages carry ids, and the screen re-fetches the data through normal API checks.",
        who: "Agent; operator approves.",
        done: "Moving a unit on one Command 360 screen shows on a second screen within 2 seconds; another tenant receives nothing.",
        files: "server/neris-proxy.mjs or a new server/live/ module, client hook in src/.",
        checks: `${VERIFY}. Two-browser staging test on cifpdil.`,
        gate: "Render connection limits; operator approval." },
    ],
  },
];

const decided = [
  ["2026-12-17 evening", "Owner", "Shared pieces (file storage, superadmin console, mutual-aid links) live on this canvas. Other plans point here."],
  ["2026-12-17", "Map sharing rule", "View only. Admins pick mutual-aid departments. The other town does not accept. Each item is private, mutual-aid only, or public. Public means every Fire Ultimate department."],
  ["2026-12-17 afternoon", "Superadmin tones", "Dispatch audio tone setup is a platform superadmin screen only Fire Ultimate HQ can open."],
  ["2026-12-17 afternoon", "Mutual-aid audio", "Mutual-aid departments hear all related 30-second clips."],
  ["2026-12-20", "FirstDue foundations", "Stages 4 to 10 added from the FirstDue meeting notes (docs/meetings/2026-12-17-firstdue-demo-notes.md). Operator: work that affects several areas is done first. Quick pre-plan is in the basic package; the full pre-plan is in the Fire Prevention package. Personnel Management hub is a shared objective. Existing personnel screens may stay where they are."],
];

const stillOpen = [
  ["Storage provider", "Cloudflare R2 (suggested, low egress cost) or AWS S3? Who creates the account?"],
  ["HQ tenant", "Which tenant is Fire Ultimate HQ for the superadmin guard?"],
  ["Mutual-aid responders", "How should a partner's on-duty and responding units appear in the phone app? Check IaR's setup."],
  ["Package list (4.1)", "Which packages, and which modules in each? Is CAD plus map view plus quick pre-plan the basic package for every department?"],
  ["Eligibility mode (5.2)", "Keep Kankakee on the hierarchy and offer exact-qualification matching to other departments, or move everyone to exact qualifications?"],
  ["Exposure privacy (6.1)", "Who may read a member's exposures: the member, officers, a health officer role, admins?"],
  ["Voice calls and SFTP (8.2)", "OK to add Twilio Voice for call shifts? Is SFTP needed in version 1 of scheduled reports?"],
  ["AI vendor (9.1)", "Which vendor, and is a BAA acceptable on cost? Which departments get AI first?"],
];

const dependents = [
  ["Stage 1 File storage", "Dispatch audio 1.3 (clips), Logistics journal and inspection photos, phone 5.5 quick add photos, Fire Prevention pre-plan photos and floor plans, Command 360 building tab, later attachments"],
  ["Stage 2 Superadmin console", "Dispatch audio 1.4 (tone setup), Stage 4.2 module switches"],
  ["Stage 3 Mutual-aid links", "Phone plan 5.3 (map sharing) and mutual-aid responders, dispatch audio 2.3 (mutual-aid clips)"],
  ["Stage 4 Module packages", "Every new module: Fire Prevention, Command 360, AI assistant, Health and wellness, Analytics, Logistics, Personnel and scheduling, payroll"],
  ["Stage 5 Person record and qualifications", "Personnel and scheduling (all stages), payroll 1.2 rate, Command 360 crews, Health and wellness, Analytics score cards"],
  ["Stage 6 Exposure record", "Health and wellness, NEMSIS chart, NERIS report, Fire Prevention inspections, Command 360, Logistics 5.1 PPE"],
  ["Stage 7 Field rules", "NEMSIS 15.6 call-type rules, NERIS conditional rules"],
  ["Stage 8 Jobs and delivery", "Analytics 5.1 and 5.2, Personnel and scheduling 4.1 call shifts, payroll 3.2 reminders, Stage 1 retention, Logistics alerts"],
  ["Stage 9 AI service", "AI assistant plan (voice narrative, AI QA)"],
  ["Stage 10 Live updates", "Command 360, phone call screens, display board"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1 — Storage", "Stage 2 — Superadmin", "Stage 3 — Mutual aid", "Stage 4 — Packages", "Stage 5 — Person record", "Stage 6 — Exposures", "Stage 7 — Field rules", "Stage 8 — Jobs and delivery", "Stage 9 — AI service", "Stage 10 — Live updates", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0", "Stage 1 — Storage": "1", "Stage 2 — Superadmin": "2", "Stage 3 — Mutual aid": "3",
    "Stage 4 — Packages": "4", "Stage 5 — Person record": "5", "Stage 6 — Exposures": "6", "Stage 7 — Field rules": "7",
    "Stage 8 — Jobs and delivery": "8", "Stage 9 — AI service": "9", "Stage 10 — Live updates": "10",
  };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 20, 2026 (Chicago) · FirstDue foundations added as Stages 4 to 10 · Branch features/worktree-3 · Planning only · Next is Stage 0.2 questions</Text>
        <H1>Fire Ultimate — Shared foundations plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2 and the new Still open rows">
        Pick the storage provider, name the HQ tenant, and check IaR for mutual-aid responders. Then answer the FirstDue foundation questions (packages, eligibility mode, exposure privacy, voice and SFTP, AI vendor). Build each stage only when the first dependent plan reaches it.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>These pieces are built once and reused. Build a stage just before the first plan that needs it, not all at once. Stages 4 to 10 came from the FirstDue meeting (December 20, 2026); the proposed order is on the FirstDue intake canvas.</Text>
          <H3>Who depends on what</H3>
          <Table headers={["Stage", "Needed by"]} rows={dependents} striped />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation. No secrets in payloadJson or the browser. No schema, migration, or auth without approval. Neon backup branch before any approved staging migration.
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
            ["Tenant prefix", "Every stored file key starts with tenantId. Downloads check the session tenant first."],
            ["Secrets", "Storage keys and PLATFORM_ADMIN_KEY stay in Render env. Never in payloadJson or the browser."],
            ["Cross-tenant reads", "Only through canShareWith or a public flag. Default is private."],
            ["Module switches", "Only Fire Ultimate HQ sets them. Never stored where a department admin can edit."],
            ["Patient data to AI", "Nothing with patient data goes to an AI vendor without a signed BAA and zero retention."],
            ["Exposures", "Personal health data. Read rights limited by the rule in 6.1."],
            ["Outbound secrets", "Voice, SFTP, and AI keys in Render env or a secret store only."],
            ["Retention", "Files carry a delete-after date. The cleanup job removes them."],
            ["Schema", "Metadata and link tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Enterprise multi-department groups", "Dispatch audio notes a later enterprise setup for tied departments. Mutual-aid links cover version 1."],
            ["Superadmin billing and tenant creation UI", "Not needed until more departments onboard."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
