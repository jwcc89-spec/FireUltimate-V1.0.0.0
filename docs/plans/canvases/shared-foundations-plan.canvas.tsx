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
      { n: "0.2", title: "Answer the Still open questions", status: "Done",
        problem: "Storage and mutual-aid responder rules were not chosen.",
        why: "Stage 1 needed a storage provider. Stage 3 needed the IaR comparison.",
        fix: "December 22, 2026: Amazon S3 chosen; Superadmin reserved for Fire Ultimate HQ; department Admin gets Edit Access, person overrides, and Who has access now; staging schedule reset stays Superadmin. Mutual-aid responders follow the IaR Dashboard: a My Agency / Mutual Aid toggle on Now Responding and On Duty, partner people grouped by department (screenshots in docs/meetings/assets/2026-12-22-iar-dashboard/).",
        who: "Operator answered; agent recorded.",
        done: "Storage provider and mutual-aid responder layout written down.",
        gate: "None." },
      { n: "0.3", title: "Add the FirstDue meeting foundations (Stages 4 to 11)", status: "Updated",
        problem: "The FirstDue meeting notes (docs/meetings/2026-12-17-firstdue-demo-notes.md) added features that share the same building blocks: module packages, one person record with qualifications, exposures, field rules, background jobs, an AI service, and live screen updates.",
        why: "The operator asked that work affecting several areas be noted so it is done first. If each plan builds its own copy, the app ends up with two of everything.",
        fix: "Stages 4 to 10 added December 20, 2026. Stage 11 (Shift Board) added December 21, 2026 because several plans name the same screen. Each names the plans that depend on it. The FirstDue intake canvas (firstdue-intake-plan.canvas.tsx) holds the proposed order. Operator goal: finish this plan first where possible. If a feature plan reaches a shared screen first, build that screen then and point the other plans at the finished step.",
        who: "Agent (planning). Operator answers the remaining Still open rows.",
        done: "Operator confirms or changes Stages 4 to 11 and their order.",
        gate: "None. Planning only." },
    ],
  },
  {
    id: "1", name: "Stage 1 — File storage",
    summary: "One tenant-scoped file store for audio clips, Logistics photos, and later attachments. Today the app has no file storage; images sit as base64 inside JSON.",
    steps: [
      { n: "1.1", title: "Storage account, server upload and download helpers, retention delete", status: "Updated",
        problem: "There is no S3, R2, or blob storage. src/pages/prevention/preventionUtils.ts stores images as base64 in JSON until storage exists.",
        why: "Dispatch audio (30-second clips, 90-day keep) and Logistics photos cannot be built without a file store. Base64 in JSON bloats rows and cannot expire.",
        fix: "Decided December 22, 2026: Amazon S3. Chosen so file storage is set up once, including later patient files. The AWS BAA is accepted in AWS Artifact at no extra BAA fee; S3 is on the AWS HIPAA-eligible list. Sign the BAA before any real patient file is stored. Staging keeps made-up data until then. 1) Operator creates a private S3 bucket and an AWS account for Fire Ultimate HQ. 2) Keys go in Render env only (STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, STORAGE_REGION). Never in payloadJson or the browser. 3) Add a server helper module (for example server/storage/fileStore.mjs) with putObject, getSignedUrl (short expiry), deleteObject. 4) Every object key starts with the tenantId: <tenantId>/<module>/<id>. 5) Downloads go through a server route that checks the session tenant before returning a signed URL. The bucket stays private. 6) A daily job deletes objects past their module's retention (dispatch audio: 90 days). 7) A file metadata table (tenantId, module, key, size, contentType, createdAt, deleteAfter) needs schema approval.",
        who: "Operator creates the S3 bucket, AWS BAA, and env vars; operator approves the schema; agent builds.",
        done: "A test upload from one tenant can be downloaded by that tenant only, a second tenant gets 403/404, and an object past deleteAfter is removed by the job.",
        files: "New server/storage/fileStore.mjs; route registration in server/modules/registerModuleRoutes.mjs; prisma/schema.prisma (after approval); render.yaml or Render dashboard env.",
        checks: `${VERIFY}. Add a node --test file for tenant prefix and signed URL tenant check. Staging: 1) Merge to staging/staging-checks. 2) Apply the approved migration after a Neon backup branch named backup-YYYY-MM-DD-file-storage. 3) Agent runs a targeted API check (upload, download as cifpdil, download attempt from another tenant host fails).`,
        gate: "Approval packet written December 23, 2026 (card below this step). Operator creates the S3 bucket and env vars; schema approval for the metadata table. AWS BAA before any real patient file." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Superadmin console",
    summary: "A Fire Ultimate HQ-only screen. Today platform work uses the X-Platform-Admin-Key header on /api/admin/* by hand.",
    steps: [
      { n: "2.1", title: "Superadmin-only page and server guard", status: "Done",
        problem: "The superadmin role exists (src/roleHierarchy.ts), but there is no superadmin screen. Platform routes in server/neris-proxy.mjs (around L1780) need the PLATFORM_ADMIN_KEY header.",
        why: "Dispatch audio tone setup and department menu switches must live on a screen only Fire Ultimate HQ can open.",
        fix: "Decided December 22, 2026: Superadmin is reserved for Fire Ultimate HQ company staff. Each department gets a superadmin account, default username superadmin, used only by Fire Ultimate HQ. Department users are Admin and below. Department staff cannot see the Superadmin role, the SuperAdmin menu, or that account. More HQ usernames can be added later. Department Admin gets Edit Access, person overrides, and Who has access now on Admin Functions > Personnel Management > Access/Restrictions. The staging schedule reset stays Superadmin. 1) Add a SuperAdmin menu under Admin Functions, visible only when the signed-in user is superadmin. 2) Server guard: the session user must have role superadmin. 3) First panel: tenant list (read only). 4) Menu-switch list for each department (Stage 4.2). 5) Later panels are added by other plans (dispatch audio tones). 6) Every platform write is logged with actor and time. Do not expose PLATFORM_ADMIN_KEY to the browser. Built December 23, 2026 as 2.1a (click-check passed December 23, 2026): admin and above get Edit Access, person overrides, and Who has access now; group and person overrides only for permissions the admin holds; superadmin accounts, their overrides, and the Super Admin user type are hidden from admin and below in Users, Who has access now, groups, personnel, message recipients, notification rules, and policy people; a Department Details save by an admin keeps the superadmin names, labels, and schedule records it could not see. Follow-up fixes built December 23, 2026: superadmin-only permissions (NERIS debug tools, the SuperAdmin page key) are hidden from admin and below on every access screen and API; admins pick User, Sub Admin, or Admin on Add/Edit User and multi-add (custom user types stay superadmin-only). 2.1b built December 23, 2026 (HQ department hq set up and click-check passed December 24, 2026): Render env PLATFORM_HQ_TENANT_SLUG names the HQ department; Admin Functions > SuperAdmin shows a read-only list of every department only to a superadmin signed in on that department; /api/platform/tenants returns 403 everywhere else. Platform writes and audit logging come with the first write panel (4.2). Fixed December 24, 2026: a page a superadmin raises to superadmin-only in a department is now denied to admins (before, the hidden key fell back to the old admin rule and the page still showed); for a superadmin, those pages show in red in the side menu. Click-check passed December 24, 2026; 2.1 is Done.",
        who: "Operator approves the auth change; agent builds.",
        done: "The HQ superadmin sees Admin Functions > SuperAdmin and the tenant list. A department admin does not see that menu, and opening the page or its API returns 403. A department admin can use Edit Access, person overrides, and Who has access now.",
        files: "src/App.tsx (route), new src/pages/platform/PlatformPage.tsx, server/auth/permissions.mjs, server/auth/accessCatalog.mjs, src/roleHierarchy.ts (read only), server/neris-proxy.mjs (platform routes), Access/Restrictions person-override and who-has-access checks.",
        checks: `${VERIFY}. Staging click steps: 1) Sign in as the HQ superadmin, open Admin Functions > SuperAdmin, see tenants. 2) Sign in on https://cifpdil.staging.fireultimate.app as a department admin; SuperAdmin is not in Admin Functions, and opening the page is access denied. 3) As that department admin, open Access/Restrictions, set a person override, and open Who has access now.`,
        gate: "Approval packet written December 23, 2026 (card below this step). Written auth approval given December 23, 2026. HQ department setup (operator step) before the SuperAdmin page click test." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Mutual-aid department links",
    summary: "One list of partner departments, set by each department admin. Phone map sharing, mutual-aid responders, and mutual-aid audio all read this list.",
    steps: [
      { n: "3.1", title: "Mutual-aid link table and admin screen", status: "New",
        problem: "No table records which departments are mutual-aid partners. Three plans need it.",
        why: "Without one source, cross-department reads risk leaking data to a department that was never linked.",
        fix: "1) Link table: tenantId (owner), partnerTenantId, createdBy, createdAt. One-way: the owner chooses whom it shares with; the other department does not have to accept (decided for maps 2026-12-17). 2) Admin Functions screen to add or remove partners, picking from Fire Ultimate departments by name. 3) A server helper canShareWith(ownerTenantId, viewerTenantId) used by every cross-tenant read. 4) No cross-tenant read anywhere without that helper returning true, or the item being marked public. 5) Phone Dashboard Mutual Aid toggle (phone plan 3.1): Now Responding and On Duty list the people of each department that shares with the viewer, grouped by department with a count. Only name, rank, where (Station or Work), role, status, and 'Until' time cross over; no other personnel details.",
        who: "Operator approves the schema; agent builds.",
        done: "cifpdil can add a partner; the partner can read only items cifpdil marked mutual-aid or public; an unlinked department reads nothing.",
        files: "prisma/schema.prisma (after approval), new server/mutualAid/links.mjs, src/appData.ts (Admin Functions item), server/auth/accessCatalog.mjs.",
        checks: `${VERIFY}. Add node --test for canShareWith. Staging: migration after a Neon backup branch; click steps on cifpdil: Admin Functions > Mutual Aid, add a partner, remove it.`,
        gate: "Schema approval. Responder layout decided December 22, 2026 (IaR Dashboard)." },
    ],
  },
  {
    id: "4", name: "Stage 4 — SuperAdmin menu switches per department",
    summary: "What each department can see is set by Fire Ultimate HQ. Custom packages and pricing wait. For now the SuperAdmin menu lists every main menu and submenu with a checkbox. From the FirstDue notes (P1-3): quick pre-plan belongs with CAD and map view; the full pre-plan is a Fire Prevention submenu.",
    steps: [
      { n: "4.1", title: "Decide how departments are switched on", status: "Done",
        problem: "Every department on a deploy sees the same modules. Access is trimmed only by permissions and the menu isBuilt flag (src/appData.ts). There is no per-department module switch.",
        why: "Every new plan needs to know it can be hidden per department before its menu items are built.",
        fix: "Decided December 21, 2026: skip named packages for now. SuperAdmin sees a list of every main menu and submenu from src/appData.ts, plus items that are not named as menus but still gate a department (CAD ingest, Dispatch Parsing Settings, and Quick Pre-plan once it exists). Unchecking a main menu hides that menu and all of its submenus. Checking one submenu shows that submenu and its parent menu, and hides the other unchecked submenus. Example: Personnel off hides Schedule, Certifications, Trades, and Notifications. Personnel > Notifications on shows only that submenu.",
        who: "Operator decided; agent recorded.",
        done: "The switch rule is written here. Custom package bundles can be added later on top of the same checkboxes.",
        gate: "None. Planning only." },
      { n: "4.2", title: "Department menu switches, set only by Fire Ultimate HQ", status: "Done",
        problem: "No storage or check exists for which menus a department has.",
        why: "A department admin must not be able to switch on a menu the department was not given, so the switch cannot live in DepartmentDetails.payloadJson, which department admins edit.",
        fix: "1) Store enabled menus and submenus per tenant on the Tenant record or a TenantMenu table (schema approval). 2) Set them on Admin Functions > SuperAdmin (Stage 2), superadmin only. 3) The sidebar hides unchecked menus and submenus. 4) A server guard returns 403 for API routes of a hidden menu, next to the existing permission check. Groups permissions still decide which users inside an enabled menu can open a page. 5) Every existing department, including demo and cifpdil, starts with every current menu on, so nothing disappears on release day.",
        who: "Operator approves schema and auth-adjacent guard; agent builds.",
        done: "Turning off Personnel for a test tenant hides Schedule, Certifications, Trades, and Notifications, and those APIs return 403. Turning on only Personnel > Notifications shows that page. cifpdil and demo stay fully on.",
        files: "prisma/schema.prisma (after approval), server/auth/permissions.mjs, server/auth/accessCatalog.mjs, server/modules/registerModuleRoutes.mjs, src/appData.ts, SuperAdmin page from Stage 2.",
        checks: `${VERIFY}. node --test for the menu guard with an enabled and a disabled tenant.`,
        gate: "Approved December 24, 2026. Done December 24, 2026: operator applied the staging column and all click-checks passed; a second Save menus button was added at the top of the HQ list. Built: Tenant.disabledMenusJson (migration 20261224200000_add_tenant_disabled_menus); server/auth/menuSwitches.mjs lists every switchable menu and page with the API routes each owns (the server answers 403 MENU_OFF for a switched-off one); /api/permissions turns switched-off page View keys to no, so the sidebar, cards, and direct addresses drop them; HQ screen Admin Functions > SuperAdmin > Menus per department; each save is logged as platform.menus in the HQ department's audit log. Not switchable: Dashboard, Admin Functions, Training, sign-in, notifications bell. Brand-new modules start OFF for every department until HQ turns them on (list entry '+path'; no module uses it yet). Extra switches for CAD ingest and Dispatch Parsing Settings, and a Staging-only menu list for the platform key, are not built yet." },
    ],
  },
  {
    id: "5", name: "Stage 5 — One person record and qualifications",
    summary: "From the FirstDue notes (P2-9, P2-19): everything about one person in one place, and qualifications that the schedule, OT callouts, Command 360, and payroll can all read.",
    steps: [
      { n: "5.1", title: "List every place a person is edited today and pick the master record", status: "Done",
        problem: "Person data is split: Personnel Management (users, PersonnelDetails, access), Scheduler Settings > Personnel (schedulerPersonnel in DepartmentDetails.payloadJson, with qualifications), Profile, EMS Settings crew roster, and schedule assignments.",
        why: "The Personnel Management hub, qualification-based scheduling, OT callouts, exposures, score cards, and pay rates all need one answer to 'who is this person and what are they qualified for'.",
        fix: "Agent writes a field-by-field table (field, where stored, who edits, who reads) and proposes the master record for each field. No code. The existing screens can stay where they are (operator, P2-19); the hub links to them. Draft written December 23, 2026: see the 'Stage 5.1 person-field table' section on this tab. Main finding: account and contact fields use the account id, but everything on the schedule side (scheduler personnel, Kelly rotation, saved schedule days, trades, overrides, EMS crew, checklists) finds a person by matching the display-name text.",
        who: "Agent drafted; operator approved the proposed master records December 23, 2026.",
        done: "Operator approves the table and the master record for each field.",
        files: "Read only: src/pages/personnel/, src/App.tsx DepartmentDetailsPage, server/modules/personnel.mjs, src/scheduleUtils.ts, server/trades/eligibility.mjs, prisma/schema.prisma PersonnelDetails.",
        gate: "None. Planning only." },
      { n: "5.2", title: "Seat qualifications for every department", status: "Next",
        problem: "Qualifications are an ordered list on scheduler personnel. Eligibility works as a hierarchy (server/trades/eligibility.mjs): a higher rank can fill a lower seat. The seat rules that exist today are hard-coded.",
        why: "The hierarchy does not fit every department. The operator decided December 21, 2026 that every department, including Kankakee, moves to seat qualifications. OT callouts and the smart move (Personnel and scheduling plan Stage 4) need the same lists.",
        fix: "1) A department admin adds and edits the department qualification list. 2) Qualifications are added to each person, with optional issued and expiry dates. 3) Each apparatus seat lists the qualifications required to fill it. 4) The schedule, trades, overrides, and OT callouts only offer people who hold the seat's required qualifications. 5) Migrate today's hard-coded lists and assignments so current Kankakee seats keep the same people eligible on release day, then the lists are editable. 6) Follow the approved 5.1 master records: link people by userId and store the userId next to each name on scheduler personnel, Kelly slots, and saved schedule days. 7) Fix the two rename gaps found in 5.1 in the same batch (operator, December 23, 2026): names inside split shifts and ||OT|| pairs, and qualification renames that leave old names on people, seats, and override rules. Before any code, the agent writes the proposed tables and the migration steps for operator schema approval.",
        who: "Operator approves schema; agent builds.",
        done: "An admin can add a qualification, put it on a person, and require it on a seat. After migration, current Kankakee assignments still match; a person missing a required seat qualification is not offered that seat.",
        files: "prisma/schema.prisma (after approval), server/trades/eligibility.mjs, src/scheduleUtils.ts, Personnel screens, Scheduler Settings.",
        checks: `${VERIFY}. Add tests for seat qualification matching. Existing trade tests are updated only where they assert the old hierarchy.`,
        gate: "Approved December 24, 2026. Built in four batches, each checked before the next: 5.2a tables plus a dry-run report (applied on staging December 25, 2026), 5.2b copy the data (Done on staging December 29, 2026: 19 qualifications and 96 person rows, 644 person-and-seat checks, 0 differences between the old and new rule), 5.2c (Next) switch on the new seat rules and the per-seat accepts list in Scheduler Settings, 5.2d expiry dates, warnings and red flags through the job runner plus the rename fixes." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Shared exposure record",
    summary: "From the FirstDue notes (P2-8, P2-10, P2-30): one exposure record that EMS charts, NERIS reports, inspections, Command 360, training, and PPE events all write to, listed on the person.",
    steps: [
      { n: "6.1", title: "Exposure types and the exposure record", status: "Updated",
        problem: "Exposures exist only as report fields: NERIS exposures (which in NERIS means nearby property exposed to the fire), NERIS casualties, and EMS work-related exposure (eOther.05 and eOther.06). Logistics plans a PPE exposure event. Nothing ties an exposure to the member.",
        why: "A member's exposure history must be complete for health and wellness and cancer presumption records, no matter where it was entered.",
        fix: "1) Department exposure type list. Starting examples: back injury, needle stick, OPIM in the mouth, bed bugs. Admins can add more. 2) Exposure record: tenantId, person, type, date and times, source kind and id (incident, EMS chart, inspection, training, Command 360, PPE event), other personnel present, notes. 3) Call it 'Personnel exposure' on screens so it is not confused with NERIS exposures. 4) Read rule from Health and wellness 0.2: the member and admins by default; a company officer or anyone attached to that exposure report can read that report; a health/safety officer can read when an admin grants that permission.",
        who: "Operator approves schema and the privacy rule; agent builds.",
        done: "An exposure saved from an EMS chart and one from an inspection both list on the member's record.",
        files: "prisma/schema.prisma (after approval), new server/modules/exposures.mjs, server/auth/accessCatalog.mjs.",
        checks: `${VERIFY}. node --test: another tenant cannot read exposures; a member who is not the subject, not an admin, not attached to the report, and not granted health/safety rights cannot read them.`,
        gate: "Approval packet written December 23, 2026 (card below this step). Schema approval. Privacy rule recorded on Health and wellness 0.2 (December 21, 2026)." },
    ],
  },
  {
    id: "7", name: "Stage 7 — Field rules shared by NERIS and EMS",
    summary: "From the FirstDue notes (P2-3, P2-6): admins write rules like 'when the call type is Chest Pain, require these fields and these procedures'. One rule format for both reports.",
    steps: [
      { n: "7.1", title: "One rule format and engine", status: "Updated",
        problem: "EMS Edit Fields already has hide, require, and conditionally require (NEMSIS plan Stage 12). Found December 23, 2026: NERIS Edit Fields also exists (payloadJson.nerisFieldLayout) with the same shape. Both allow only one condition per field and cannot require procedures or medications.",
        why: "Two rule systems would behave differently and confuse admins.",
        fix: "1) Rule: when (one or more conditions on any field, such as call type or impression) then require fields, hide fields, show fields, or require procedures or medications. 2) Start from the EMS Edit Fields rule format so existing rules keep working. 3) NERIS adopts the same engine (replaces the separate nerisConditionalRules idea). 4) Rules live in department settings (no secrets). 5) Admin-hidden fields stay hidden even when the Required Fields toggle is off (P2-4).",
        who: "Agent; operator approves the rule format.",
        done: "A Chest Pain rule makes a 12-lead procedure required on the EMS chart, and a NERIS rule with the same format works on the NERIS form.",
        files: "src/pages/ems/EmsEditFields.tsx, server/modules/ems.mjs (agency settings), src/pages/NerisReportFormPage.tsx, src/nerisMetadata.ts.",
        checks: `${VERIFY}. Unit tests for rule evaluation; existing EMS Edit Fields rules unchanged.`,
        gate: "Approval packet written December 23, 2026 (card below this step). No schema expected. Used by NEMSIS plan 15.6 and NERIS rules." },
    ],
  },
  {
    id: "8", name: "Stage 8 — Background jobs and outbound delivery",
    summary: "One place to run scheduled work and send email, text, voice calls, and SFTP files. Needed by scheduled reports, OT callouts, open-seat sign-up reminders, due alerts, and storage retention. Reminders and OT callouts stay two separate tools.",
    steps: [
      { n: "8.1", title: "Job runner", status: "Done",
        problem: "Each plan assumes its own 'daily job' (storage retention 1.1, payroll 3.2 open-seat reminders, Logistics due alerts). FirstDue scheduled reports (Analytics 5.1) and OT callouts (Personnel and scheduling 4.1) need timed and triggered jobs too.",
        why: "One runner with a log is easier to watch and safer than many hidden timers.",
        fix: "A job table or Render cron that calls a protected server route. Each job is tenant-scoped, logged with start, end, result, and error, and safe to rerun. Times in the department time zone, 24-hour. Built December 24, 2026. Operator applied the JobRun table on staging at about 4:10 p.m. (Chicago); first check found the runner working (7 heartbeat rows, a pmDueScan row, a cleanup row). One more check after two hourly runs, then Done. server/jobs/runner.mjs ticks every minute inside the web service; each run claims a unique JobRun slot (jobKey, tenantId, scheduledFor) so it runs once even with two server copies. Jobs: pmDueScan (hourly, moved out of the text-outbox worker unchanged), heartbeat (hourly, one row per department with a staging web address), jobRunCleanup (daily, keeps 90 days). Whole-platform jobs store tenantId as an empty value, because Postgres treats empty (null) values as different and the unique slot would not hold. Until the JobRun table exists, the PM scan keeps running hourly without a lock (today's behavior) and the other jobs wait. Later: daily-at-HH:MM schedules in the department time zone arrive with the first job that needs them; SuperAdmin > Jobs list.",
        who: "Operator approves schema and any Render cron service; agent builds.",
        done: "A test job runs on schedule on staging and its log shows one row per run per tenant.",
        files: "New server/jobs/, render.yaml or Render dashboard, prisma/schema.prisma (after approval).",
        checks: `${VERIFY}. node --test for next-run times and tenant scoping.`,
        gate: "Approval packet written December 23, 2026 (card below this step). Schema approval; Render plan cost if a cron service is added." },
      { n: "8.2", title: "Delivery channels: email, text, voice call, SFTP", status: "New",
        problem: "Email (Resend) and text (Twilio) exist for messaging. Voice calls and SFTP file drops do not.",
        why: "OT callouts need a phone call that reads the open seat and takes a reply. Open-seat reminders stay a separate text/bell notice. Scheduled reports may need to land in another system's folder.",
        fix: "Operator OK December 21, 2026. Add a voice-call sender (Twilio Voice) with press-1-to-accept, and an SFTP sender. Credentials in Render env or a secret store, never payloadJson or the browser. Every send is logged per tenant. Staging keeps MESSAGING_MODE=log unless deliberately testing live.",
        who: "Operator sets up accounts and approves costs; agent builds.",
        done: "On staging with live mode switched on for a test, a voice call reaches the operator's phone and an SFTP test file lands on a test server.",
        files: "server/notifications/ (existing providers), new voice and SFTP providers.",
        checks: `${VERIFY}. Log mode by default on staging.`,
        gate: "Accounts, costs, and secret storage approval. Operator already OK'd adding Twilio Voice and SFTP." },
    ],
  },
  {
    id: "9", name: "Stage 9 — AI service",
    summary: "From the FirstDue notes (P1-4, P2-1, P2-13, P2-15): voice narratives that fill report fields, and AI pre-review for QM. Both send report text, which can include patient data, to an outside AI vendor.",
    steps: [
      { n: "9.1", title: "Pick the AI vendor and sign a BAA", status: "Updated",
        problem: "There is no AI code or vendor. EMS narratives are protected health information.",
        why: "HIPAA requires a Business Associate Agreement with any vendor that receives patient data (NEMSIS plan Stage 9). The vendor must not train on our data. AI is later in the build, not needed up front.",
        fix: "Operator reviews the comparison on the Decisions tab when AI work starts, then chooses a vendor that signs a BAA and offers zero data retention. Recheck each vendor's current BAA page before signing; coverage changes. Record cost per report estimate. Hide AI per department with the Stage 4 menu switch.",
        who: "Operator, later.",
        done: "Signed BAA on file and vendor recorded on this canvas.",
        gate: "Operator contract. Nothing with patient data is sent before this. Not a blocker for earlier stages." },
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
  {
    id: "11", name: "Stage 11 — Shift Board (one command staffing screen)",
    summary: "Personnel and scheduling 3.1, backlog 0.1 and 3.2, and payroll 1.5 all describe a command view of who is on which seat. One screen lives here. Feature plans point at this step after it is built.",
    steps: [
      { n: "11.1", title: "Build the Shift Board once, when the first plan needs it", status: "New",
        problem: "Three plans named the same command calendar or Shift Board.",
        why: "Building it in two plans wastes work. The operator decided December 21, 2026 that a piece named in several places is built first and lives on this canvas.",
        fix: "One command view for a day or shift: every apparatus and seat, who fills it, open seats, below-minimum warnings, time off, trades, available people, and actions (assign, move, start an OT callout). If payroll 1.5, backlog 0.1, or Personnel 3.1 is the first plan to need this screen, build it in that wave, then mark the other plan steps as pointing here. Seat qualifications (Stage 5.2) and minimum staffing (Personnel 2.2) feed the board when they exist.",
        who: "Agent when the first dependent plan reaches it; operator click-check.",
        done: "A shift commander fills an open seat from the Shift Board without leaving it. Personnel 3.1, backlog 0.1 and 3.2, and payroll 1.5 point at this step.",
        files: "src/PersonnelSchedulePage.tsx (reuse), new Shift Board view.",
        checks: `${VERIFY}. Staging click-check on cifpdil.`,
        gate: "Depends on Stage 5.2 when seat qualifications are required. No second copy on another plan." },
    ],
  },
];

const decided = [
  ["2026-12-17 evening", "Owner", "Shared pieces (file storage, superadmin console, mutual-aid links) live on this canvas. Other plans point here."],
  ["2026-12-17", "Map sharing rule", "View only. Admins pick mutual-aid departments. The other town does not accept. Each item is private, mutual-aid only, or public. Public means every Fire Ultimate department."],
  ["2026-12-17 afternoon", "Superadmin tones", "Dispatch audio tone setup is a platform superadmin screen only Fire Ultimate HQ can open."],
  ["2026-12-17 afternoon", "Mutual-aid audio", "Mutual-aid departments hear all related 30-second clips."],
  ["2026-12-20", "FirstDue foundations", "Stages 4 to 10 added from the FirstDue meeting notes (docs/meetings/2026-12-17-firstdue-demo-notes.md). Operator: work that affects several areas is done first. Quick pre-plan is in the basic package; the full pre-plan is in the Fire Prevention package. Personnel Management hub is a shared objective. Existing personnel screens may stay where they are."],
  ["2026-12-21", "Menu switches", "Custom packages wait. SuperAdmin menu under Admin Functions, superadmin only, lists every main menu and submenu with a checkbox per department. Unchecking Personnel hides Schedule, Certifications, Trades, and Notifications. Checking only Personnel > Notifications shows that submenu."],
  ["2026-12-21", "SuperAdmin location", "The SuperAdmin menu lives under Admin Functions and only superadmin can see it. This replaces the earlier note that the HQ screen stays outside department Admin Functions."],
  ["2026-12-21", "Seat qualifications", "Every department moves to seat qualifications. Admins add qualifications, put them on people, and require them on apparatus seats. Today's logic is hard-coded and will be made editable."],
  ["2026-12-21", "Exposure privacy", "Member and admins by default. Anyone attached to that exposure report, including a company officer on it, can read that report. Health/safety officer reads when an admin grants permission. Admins can add exposure types."],
  ["2026-12-21", "Voice and SFTP", "OK to add Twilio Voice and an SFTP sender."],
  ["2026-12-21", "AI later", "AI vendor choice waits. Comparison table below is for review when that work starts."],
  ["2026-12-21", "Shift Board home", "One Shift Board on Stage 11. Build it when the first of Personnel 3.1, backlog 0.1/3.2, or payroll 1.5 needs it, then point the other plans here."],
  ["2026-12-21", "Reminders vs OT callout", "Open-seat sign-up reminders and the OT callout are separate. The OT callout name will change later."],
  ["2026-12-22", "File storage", "Amazon S3. Set up once, including later patient files. AWS BAA is accepted in AWS Artifact at no extra BAA fee. Sign it before any real patient file is stored. Operator creates the private bucket and puts keys in Render env only."],
  ["2026-12-22", "Superadmin role", "Superadmin is reserved for Fire Ultimate HQ company staff. Each department gets a superadmin account, default username superadmin, used only by Fire Ultimate HQ. Department users are Admin and below and cannot see the Superadmin role, menu, or account. More HQ usernames later if needed."],
  ["2026-12-22", "Admin access tools", "Department Admin gets Edit Access, person overrides, and Who has access now on Admin Functions > Personnel Management > Access/Restrictions. The staging schedule reset stays Superadmin."],
  ["2026-12-22", "Shared foundations order", "Do not walk Stage 0 through 11 in number order. Planning leftovers first (5.1, remaining mutual-aid question), then Stage 2 SuperAdmin, Stage 4 menu switches, Stage 5.2 seat qualifications, Stage 6 exposures, Stage 8.1 jobs, Stage 1 S3 storage, Stage 8.2 voice and SFTP, Stage 7 field rules, Stage 3 mutual aid, Stage 10 live updates, Stage 11 Shift Board when needed. Stage 9 AI stays later."],
  ["2026-12-22", "Mutual-aid responders", "Like the IaR Dashboard. Now Responding and On Duty have a My Agency / Mutual Aid toggle at the top. Mutual Aid lists each linked partner department as its own group with a count. Uses the same one-way link rule as map sharing. Screenshots: docs/meetings/assets/2026-12-22-iar-dashboard/."],
  ["2026-12-23", "Person master records", "Approved the Stage 5.1 table: every person link uses userId; name, contact, Personnel ID, and EMS level and license live in Personnel details; qualifications move to tables in 5.2; schedule records keep shift, station, apparatus, and seats with a userId added. Pay rate, hire date, and rank go in Personnel details when those fields are added."],
  ["2026-12-23", "Exposure packet (6.1)", "Approved as written: ExposureType, PersonnelExposure, and ExposureAccessLog tables; exposures.healthSafety permission; a member adds their own exposure, officers and admins add for crew. Build follows the agreed order (after 2.1, 4.2, 5.2)."],
  ["2026-12-23", "Server EMS Lock check (7.1)", "The server refuses to lock an EMS chart that breaks department field rules, not just the browser. Turned on after a dry run shows which current drafts it would block."],
  ["2026-12-23", "Auth approval (2.1)", "Written OK from the operator for the 2.1 auth change: Admin gets Edit Access, person overrides, and Who has access now (only permissions they hold); superadmin accounts and the Super Admin role are hidden from Admin and below; /api/platform/* routes are superadmin only."],
  ["2026-12-23", "HQ department", "The SuperAdmin department list works only from a dedicated Fire Ultimate HQ department (for example hq.fireultimate.app). Platform routes require a superadmin signed in on that department; its slug is set in Render env (PLATFORM_HQ_TENANT_SLUG)."],
  ["2026-12-23", "Job runner (8.1)", "Approved: JobRun table; jobs run inside the existing web service, no paid Render cron."],
  ["2026-12-24", "Menu switches (4.2)", "Approved: Tenant.disabledMenusJson column. A brand-new module starts OFF for every existing department until Fire Ultimate HQ turns it on (operator chose off for all, not only paid modules)."],
  ["2026-12-24", "Seat qualifications (5.2)", "Approved: Qualification and PersonQualification tables and the QualificationOverrideRequest.personUserId column. Seat rule: each department sets, per apparatus seat, a list of accepted qualifications; a person needs any one of them. Out of Rank stays an approved override (green name) that Payroll can read for OOR pay. Operator examples that fit: Engine 4 seat 1 officer (OOR firefighter by override), seat 2 E4 driver, ambulance seat 1 Paramedic and seat 2 EMT-B or Paramedic."],
  ["2026-12-24", "Qualification expiry (5.2)", "Dates are optional; blank means never expires. Paramedic and EMT-B use the EMS license expiry already on Personnel details, so it is entered once. An expired qualification stops counting the day after it expires, with a warning 30 days before. Shifts already scheduled after the expiry stay on the schedule, the seat is flagged red, and admins are notified so someone swaps the person (operator, December 24, 2026). No seat needs two different qualifications at once, so 'any one of' covers every seat."],
  ["2026-12-24", "5.2 in four batches", "Operator chose the split: 5.2a tables and a read-only dry-run report (no data change), 5.2b copy the data after go, 5.2c switch on the new rules and the per-seat accepts list, 5.2d expiry, warnings and rename fixes. Dry run on staging December 24, 2026: all 64 scheduler people in ciems, kankakee and watsekademo match an account; nothing unmatched. The copied seat lists keep today's ranking (a higher rank still fits a lower seat) until admins trim them in 5.2c."],
  ["2026-12-29", "5.2b data copy", "Operator said go. Only the two new tables were filled on staging. The screens still save to the old lists, so 5.2c must rerun the copy just before it switches over and make edits save to the tables. Writing userId next to names (scheduler personnel, Kelly slots, saved schedule days) and QualificationOverrideRequest.personUserId was not part of the go; ask before doing it in 5.2c."],
  ["2026-12-24", "Build order", "Operator: 8.1 job runner first, then 4.2 department menu switches, then 5.2 seat qualifications. 4.2 and 5.2 packet questions still need answers."],
  ["2026-12-23", "Rename gaps", "Fix the split-shift and qualification rename gaps with Stage 5.2, not as a separate batch now."],
];

const stillOpen = [
  ["Approval packets", "6.1 approved and the 7.1 server Lock question answered (December 23, 2026). Also approved: 2.1 auth (HQ department only), 8.1, 4.2 and 5.2 (December 24, 2026). Still waiting: 1.1 and the rest of 7.1."],
  ["S3 bucket", "Operator creates the Fire Ultimate HQ AWS account and a private S3 bucket before Stage 1 is built."],
];

const personFields = [
  ["Account id (who the person is)", "User.id; username is unique per department", "Personnel Management > Users", "Groups, access, notifications, messages, sessions, maintenance assignee", "User account (userId). Every new table and link uses userId, never the name text."],
  ["Username, password, role", "User.username, User.passwordHash, User.role", "Users form; Profile (password)", "Sign-in, permissions, createdBy columns, trades", "User account (no change)."],
  ["User type label", "User.role plus payloadJson.userTypeLabels[username]; copied again into schedulerPersonnelRecords[].userType", "Users form; bulk edit on Schedule Settings > Personnel", "Users list, schedule", "User account. Schedule reads it from the account instead of keeping its own copy."],
  ["Display name", "payloadJson.userFullNames[username] (main copy); PersonnelDetails first and last name; schedulerPersonnelRecords[].name; kellyAssignments[].personnel; every saved schedule day", "Users form; Profile", "Almost every module", "PersonnelDetails first and last name. userFullNames becomes a copy built from them. Schedule records get a userId so the name is only for display."],
  ["Personnel ID, email, phone, phone verified, text opt-out", "PersonnelDetails", "Users form; Profile (email, phone)", "Notifications, text alerts, EMS state file import", "PersonnelDetails (no change)."],
  ["EMS level and license", "PersonnelDetails; EMS Settings > Crew 'Other crew (no account)'; EMS state file snapshot; each chart's crew", "Users form and EMS Settings > Crew", "EMS charts (matched by name), schedule crew lookup", "PersonnelDetails for members. 'Other crew (no account)' stays for non-members. Chart and state-file copies stay as report history."],
  ["Qualifications a person holds", "schedulerPersonnelRecords[].qualifications (names)", "Schedule Settings > Personnel", "Schedule seats, trades, overrides", "New person-qualification table keyed by userId, with issued and expiry dates (Stage 5.2, schema approval)."],
  ["Department qualification list", "payloadJson.personnelQualifications; list order is the rank (top = highest); colors and override rules in sibling keys", "Schedule Settings > Personnel Qualifications", "Schedule, trades, overrides", "Department qualification table (Stage 5.2). Seat requirements replace 'higher rank can fill a lower seat'."],
  ["Seat requirements", "schedulerApparatusRecords[].personnelRequirements (qualification names)", "Schedule Settings > Scheduler Apparatus", "Schedule, trades", "Same apparatus records, but pointing at qualification ids (Stage 5.2)."],
  ["Shift, station, apparatus, seat role, assignment history", "schedulerPersonnelRecords (only place)", "Schedule Settings > Personnel", "Schedule, trades, display boards, dashboard, EMS schedule crew", "Stays on the schedule record, with a userId added so it no longer depends on the name."],
  ["Kelly rotation slot", "payloadJson.kellyAssignments[].personnel (name)", "Schedule Settings > Kelly Rotation", "Schedule, trades", "Same place, with a userId added."],
  ["Who is on which seat each day", "ScheduleAssignments.assignmentsJson (names; split shifts joined with ||OT||; slotSegments[].personnelName)", "Personnel Schedule", "Schedule, trades, display boards, dashboard On Duty, EMS crew, phone On Duty", "Same rows, with a userId stored next to each name. Biggest change; plan it with Stage 5.2."],
  ["Trade and override people", "TradeRequest usernames plus copied names; QualificationOverrideRequest.personName (name only)", "Trades; override requests", "Trades, schedule", "Username already stored for trades. Overrides add the person's username."],
  ["Assigned-to people in other modules", "ChecklistAssignment.assignedTo (name); maintenance assignedTo (name plus assignedUserId)", "Checklists; Maintenance", "Those modules", "Move assignment fields to userId later, like Maintenance already does."],
  ["Signed-by and author names", "Checklist, inspection and maintenance 'completed by'; comment, QM and EMS author names", "Those modules", "Reports and history", "Keep as written. A signature records the name at that time."],
  ["Hourly pay rate, hire date, rank or title", "Not stored anywhere today", "—", "Payroll 1.2, Personnel hub", "Proposed home: PersonnelDetails, as real columns. Needs operator OK before adding any person field."],
  ["PersonnelDetails.detailsJson", "Column exists, nothing reads or writes it", "—", "—", "Do not use as a catch-all. Add named columns instead."],
];

const personFindings = [
  ["Rename misses split shifts", "When a name changes, server/personnelRename.mjs treats slotSegments[unit] as a list of segments. Saved days store slotSegments[unit][seat] as a list per seat, so names inside split shifts are probably not renamed. Names joined with ||OT|| are also skipped. Not fixed; no code was changed in 5.1."],
  ["Qualification rename is partial", "Renaming a qualification on Schedule Settings moves only its color. People's qualification lists, seat requirements, and override rules keep the old name."],
  ["Schedule records rely on name match", "Schedule Settings rebuilds its personnel list from accounts by matching names. A record with no matching account is dropped on the next save. Nothing in the data links the two."],
  ["Username change", "Changing a username updates the name maps only. Trade requests and createdBy columns keep the old username."],
];

interface PacketTable { name: string; headers: string[]; rows: string[][] }
interface Packet {
  step: string;
  title: string;
  summary: string;
  tables: PacketTable[];
  migration: string[];
  releaseDay: string[];
  clicks: string[];
  questions: string[][];
  approved?: string;
}

const COL = ["Column", "Type", "Notes"];

const packets: Packet[] = [
  {
    step: "1.1",
    title: "Approval packet — Amazon S3 file store",
    summary: "One new table records every stored file. The file itself lives in a private S3 bucket. The browser never sees AWS keys; it gets a short signed link from the server after the tenant check.",
    tables: [
      { name: "New table StoredFile", headers: COL, rows: [
        ["id", "text (cuid)", "Primary key."],
        ["tenantId", "text", "Owning department. Every query filters on it."],
        ["module", "text", "For example dispatchAudio, logistics, prevention."],
        ["objectKey", "text, unique", "<tenantId>/<module>/<id>. Built by the server only."],
        ["originalName", "text", "File name the person uploaded, for display."],
        ["contentType", "text", "Checked against an allow list per module."],
        ["sizeBytes", "integer", "Upper limit per module (for example 25 MB photos)."],
        ["linkedKind, linkedId", "text", "What the file belongs to (incident, maintenance record, pre-plan). Not a foreign key."],
        ["createdByUserId", "text, optional", "Who uploaded. Empty for system files such as dispatch audio."],
        ["createdAt", "time", ""],
        ["deleteAfter", "time, optional", "Retention date. Dispatch audio: createdAt plus 90 days."],
        ["deletedAt", "time, optional", "Set when the cleanup job removes the object."],
      ] },
    ],
    migration: [
      "Operator finishes the AWS steps below and adds the four Render env values on staging.",
      "Agent creates a Neon backup branch named backup-YYYY-MM-DD-file-storage, then applies one additive migration (the StoredFile table). No existing rows change.",
      "Agent adds two npm packages after OK: @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner.",
      "No data is moved. Base64 images in Fire Prevention stay where they are; moving them is a later, separate step.",
    ],
    releaseDay: [
      "No screen changes. Nothing reads S3 until a module (dispatch audio, Logistics photos) is built on it.",
      "If the env values are missing, uploads answer 'File storage is not set up' and nothing else breaks.",
      "Rollback: redeploy the previous build. The new table is simply unused.",
    ],
    clicks: [
      "No department screen yet. Agent runs the API check on cifpdil staging: upload a test file, download it, and confirm a second department's address gets 404.",
      "Operator: in the AWS S3 console, open the bucket and confirm the test object sits under the cifpdil tenant id folder.",
    ],
    questions: [
      ["Approve the StoredFile table as written?", "Yes"],
      ["Approve the two AWS npm packages?", "Yes"],
      ["Uploads go browser to S3 with a 5-minute signed link (server picks the key and size limit), not through our server?", "Yes; keeps large files off Render"],
      ["Also tag 90-day files so an S3 lifecycle rule deletes them even if our job stops?", "Yes, as a backstop"],
    ],
  },
  {
    step: "2.1",
    approved: "Auth approved December 23, 2026",
    title: "Approval packet — SuperAdmin page and the Admin access tools (auth change)",
    summary: "No new tables. This is an auth change, so it needs written OK. Platform writes are logged in the existing AccountAuditLog with action names that start with platform.",
    tables: [
      { name: "Auth changes (no schema)", headers: ["Where", "Today", "Proposed"], rows: [
        ["server/auth/access.mjs (canEditAccess)", "Only superadmin can open Edit Access, person overrides, and Who has access now. One flag controls all three.", "Admin can too. Add an 'only permissions you hold' check to the person-override save (PUT /api/access/grants); group saves already have it. Admins cannot set overrides on superadmin accounts."],
        ["Every people list and picker", "Admins see superadmin accounts in Users, Who has access now, groups, personnel, message recipients, notification and policy pickers, and maintenance and inspection assignees. 'Super Admin' is offered as a user type on staging hosts to anyone. Admins already cannot change a superadmin.", "Hide superadmin accounts and the Super Admin user type and role from admin and below in all of those lists. The audit log already hides superadmin rows from them."],
        ["New department setup", "POST /api/admin/tenants, scripts/tenant-create.ts, and the seed create only an admin account.", "Also create the HQ superadmin account (username superadmin, random password HQ receives)."],
        ["New /api/platform/* routes", "Do not exist. HQ work uses the X-Platform-Admin-Key header on /api/admin/*.", "New routes require a signed-in superadmin. Every write adds an AccountAuditLog row (action platform.*). PLATFORM_ADMIN_KEY stays server-only and keeps working."],
        ["Admin Functions menu", "No SuperAdmin entry.", "Admin Functions > SuperAdmin, shown only to superadmin. First panel: department list, read only."],
        ["Staging schedule reset", "Superadmin.", "Unchanged."],
      ] },
    ],
    migration: [
      "No schema. Before release, the agent lists every account whose role is superadmin on each department (read only) and shows the operator.",
      "Any department person who is superadmin today is changed to admin only after the operator names them. This runs as a script, not through the Users screen, because the 'keep at least one superadmin' rule blocks it there. The script creates the HQ superadmin account first, then changes the role, fixes the stored user type label (Super Admin to Admin), and writes an audit row. No sign-out needed; the role is re-read on each request.",
      "Anyone moved from superadmin to admin loses NERIS debug tools, Beta pages, NEMSIS file import, and the staging schedule reset. The agent lists this per person before the operator says go.",
          ],
    releaseDay: [
      "Department admins gain Edit Access; nobody loses a permission they use today.",
      "People who are superadmin today keep it until the operator moves them.",
      "Rollback: redeploy the previous build. No data changes to undo.",
    ],
    clicks: [
      "Sign in on https://cifpdil.staging.fireultimate.app as the HQ superadmin. Open Admin Functions > SuperAdmin. The department list shows.",
      "Sign out. Sign in as a department admin. Admin Functions has no SuperAdmin item. Opening /admin-functions/superadmin by address shows access denied.",
      "As that admin, open Admin Functions > Personnel Management > Access/Restrictions. Turn on Edit Access, set a person override, and open Who has access now.",
      "As that admin, open Users. No superadmin account and no Superadmin role choice appear.",
    ],
    questions: [
      ["Written OK for these auth changes?", "Needed before any code"],
      ["Should the department list show every department to any HQ superadmin account, or only when signed in on a dedicated HQ department (for example hq.fireultimate.app)?", "HQ department only; safest for cross-department reads"],
    ],
  },
  {
    step: "4.2",
    approved: "Approved December 24, 2026",
    title: "Approval packet — Department menu switches",
    summary: "Smallest storage that a department admin cannot edit: one new column on the Tenant record (no screen lets a department write it). The existing Customization > Submenu Display Settings lives in payloadJson, which admins edit, so it cannot be reused. Missing entries mean on, so nothing disappears on release day.",
    tables: [
      { name: "New column on Tenant", headers: COL, rows: [
        ["disabledMenusJson", "JSON list, default []", "Menu and submenu paths that are switched off, for example [\"/personnel\"] or [\"/personnel/schedule\", \"/personnel/trades\"]. Extra switches use names such as cad.ingest and dispatchParsing.settings."],
      ] },
      { name: "How the server guard decides (no schema)", headers: ["Piece", "Rule"], rows: [
        ["Menu list", "src/appData.ts MAIN_MENUS already gives each submenu a path, accessKey, and editKey."],
        ["API guard", "A new menu-to-API map (for example /personnel/schedule to /api/schedule-assignments, /api/trades, /api/qualification-overrides). Permission keys cannot be reused for this: many reads have no key, and keys like maintenance.manage are shared by several submenus. The check runs in the same server middleware as today's permission check and answers 403 when the request's menu is off. Sign-in, dashboard, table preferences, and department context are never switched off."],
        ["Sidebar", "Hides switched-off menus and submenus before the group permission check runs."],
        ["Who can change it", "Only PUT /api/platform/tenants/:id/menus, superadmin only (Stage 2.1), logged as platform.menus."],
      ] },
    ],
    migration: [
      "Neon backup branch backup-YYYY-MM-DD-menu-switches, then one additive migration (the column, default empty list).",
      "No backfill. Every department, including demo and cifpdil, starts with an empty list, which means everything stays on.",
    ],
    releaseDay: [
      "No department sees a change until HQ unchecks something.",
      "Rollback: redeploy the previous build; the column is ignored.",
    ],
    clicks: [
      "As HQ superadmin on staging, open Admin Functions > SuperAdmin > Menus for a test department (not cifpdil). Uncheck Personnel. Save.",
      "Sign in to that test department. Personnel, Schedule, Trades, and Notifications are gone from the sidebar. Opening /personnel/schedule shows access denied.",
      "Back as HQ, check only Personnel > Notifications. In the test department, only Personnel > Notifications shows.",
      "On https://cifpdil.staging.fireultimate.app every menu is unchanged.",
    ],
    questions: [
      ["Approve the Tenant.disabledMenusJson column?", "Yes"],
      ["When a brand-new module ships, is it on or off for existing departments?", "Off for new paid modules, on for fixes to existing menus; HQ checks it per department"],
    ],
  },
  {
    step: "5.2",
    approved: "Approved December 24, 2026",
    title: "Approval packet — Seat qualifications and userId links",
    summary: "Two new tables and one new column. Seats keep living on the apparatus records in Department Details. Names stay for display; a userId is stored next to each name.",
    tables: [
      { name: "New table Qualification (department list)", headers: COL, rows: [
        ["id", "text (cuid)", ""],
        ["tenantId", "text", "Unique together with name."],
        ["name", "text", "For example Captain, Engineer, Paramedic."],
        ["color", "text", "Moves from payloadJson.personnelQualificationColors."],
        ["sortOrder", "integer", "Display order (today's list order)."],
        ["active", "true/false", "Retired qualifications stay for history."],
        ["createdAt, updatedAt, updatedBy", "", ""],
      ] },
      { name: "New table PersonQualification", headers: COL, rows: [
        ["id", "text (cuid)", ""],
        ["tenantId", "text", ""],
        ["userId", "text", "The person's account. Unique together with qualificationId."],
        ["qualificationId", "text", ""],
        ["issuedOn, expiresOn", "date, optional", "Expired qualifications stop counting on the day after expiresOn."],
        ["createdAt, updatedAt, updatedBy", "", ""],
      ] },
      { name: "Changes inside existing JSON (no schema)", headers: ["Where", "Today", "Proposed"], rows: [
        ["schedulerApparatusRecords[].personnelRequirements", "One qualification name per seat; a higher-ranked person may fill it.", "seatQualificationIds: per seat, a list of qualification ids; the person must hold any one of them. Empty list = anyone."],
        ["personnelQualificationOverrides", "Keyed by qualification name.", "Keyed by qualification id."],
        ["schedulerPersonnelRecords[]", "name only", "Add userId."],
        ["kellyAssignments[]", "personnel name only", "Add userId."],
        ["ScheduleAssignments.assignmentsJson", "Names per seat; split shifts in slotSegments[unit][seat][] and ||OT|| pairs", "Add assignmentUserIds (same unit and seat layout as assignments) and userId on each slot segment."],
      ] },
      { name: "New column", headers: COL, rows: [
        ["QualificationOverrideRequest.personUserId", "text, optional", "Who the override is for. personName stays for display."],
      ] },
    ],
    migration: [
      "Neon backup branch backup-YYYY-MM-DD-seat-qualifications, then one additive migration (two tables, one column).",
      "A backfill script runs in dry-run mode first and prints a report per department. It changes nothing until the operator says go.",
      "For each department: create Qualification rows from personnelQualifications (keeping order and colors).",
      "Match each scheduler person to an account through userFullNames and Personnel details. Unmatched names are listed in the report, never dropped.",
      "Create PersonQualification rows from each person's qualification list (no dates yet).",
      "Convert each seat exactly: a seat that required Engineer now accepts Engineer plus every qualification ranked above Engineer in today's list. This gives the same eligible people as today's hierarchy.",
      "Write userId next to names on scheduler personnel, Kelly slots, and every saved schedule day (including split shifts and ||OT|| pairs). Old name fields are not removed.",
      "Check script: for every department, every future saved day, and every seat, compute who is eligible with the old rule and the new rule. Any difference stops the release.",
      "Rename fixes ship in the same batch: a person rename also updates split-shift segments and ||OT|| pairs; a qualification rename is one row change because everything points at the id.",
    ],
    releaseDay: [
      "Kankakee (cifpdil) seats offer the same people as the day before; the check script proves it.",
      "Schedule, trades, and override screens look the same; Scheduler Settings gains issued and expiry dates and a per-seat 'accepts' list.",
      "Old payloadJson lists stay read-only for one release as a fallback, then a later approved step removes them.",
      "Rollback: redeploy the previous build; it still reads the untouched name fields.",
    ],
    clicks: [
      "On https://cifpdil.staging.fireultimate.app open Personnel > Schedule for today and next week. Every seat shows the same names as before the release.",
      "Open Scheduler Settings > Personnel Qualifications. Add a test qualification 'Test Seat'.",
      "Put 'Test Seat' on one person with an expiry date next month (Scheduler Settings > Personnel).",
      "On one apparatus seat, set accepts = Test Seat only. Open the schedule picker for that seat: only that person is offered.",
      "Rename that person in Users. Open a day where they work a split shift: the new name shows on both parts.",
      "Rename 'Test Seat' to 'Test Seat 2'. The person and the seat both show the new name. Then remove the test qualification.",
    ],
    questions: [
      ["Approve the Qualification and PersonQualification tables and the override column?", "Yes"],
      ["A seat accepts any one of its listed qualifications (not all of them)?", "Yes; needed to keep today's hierarchy exactly"],
      ["Expired qualifications stop counting automatically?", "Yes, with a warning 30 days before"],
    ],
  },
  {
    step: "6.1",
    approved: "Approved December 23, 2026",
    title: "Approval packet — Personnel exposure record",
    summary: "Two new tables plus one optional view log. Shown on screens as 'Personnel exposure' so it is not confused with NERIS exposures.",
    tables: [
      { name: "New table ExposureType", headers: COL, rows: [
        ["id, tenantId", "", "Unique together with name."],
        ["name", "text", "Seeded per department: Back injury, Needle stick, OPIM in the mouth, Bed bugs. Admins add more."],
        ["active, sortOrder", "", ""],
        ["createdAt, updatedAt", "", ""],
      ] },
      { name: "New table PersonnelExposure", headers: COL, rows: [
        ["id, tenantId", "", ""],
        ["userId", "text", "The exposed member."],
        ["typeId", "text", "ExposureType."],
        ["occurredAt, endedAt", "time (endedAt optional)", "24-hour display."],
        ["sourceKind, sourceId", "text", "incident, emsChart, inspection, training, command360, ppeEvent, or manual."],
        ["attachedUserIds", "JSON list", "Other personnel present. They can read this one record (6.1 privacy rule)."],
        ["notes", "text", "Health information. Not sent anywhere else."],
        ["createdByUserId, createdAt, updatedAt, deletedAt", "", "Soft delete only."],
      ] },
      { name: "Optional table ExposureAccessLog", headers: COL, rows: [
        ["id, tenantId, exposureId, action, actorUserId, actorUsername, createdAt", "", "Same pattern as EmsAccessLog. Records who opened an exposure."],
      ] },
      { name: "Permissions (auth catalog)", headers: ["Key", "Meaning"], rows: [
        ["exposures.healthSafety", "Read every exposure in the department. Admin grants it; nobody has it by default."],
        ["(rule, no key)", "The member, admins, and anyone in attachedUserIds read that record. Nobody else."],
      ] },
    ],
    migration: [
      "Neon backup branch backup-YYYY-MM-DD-exposures, then one additive migration.",
      "Seed the four starting exposure types per department the first time the list is opened.",
      "No old data to move; exposures are not tied to members anywhere today. EMS crew exposure (eOther.05 and eOther.06) is one row per crew member, picked by name; inspections also name inspectors as text. When those screens add exposures later, the name is matched to an account (same name-to-userId match as 5.2) and the exposure is saved with the userId.",
    ],
    releaseDay: [
      "NERIS exposures, NERIS casualties, and EMS work-related exposure fields keep working as they do.",
      "The new 'Add personnel exposure' button appears on the member record first; EMS chart and inspection buttons follow in their own plans.",
      "Rollback: redeploy the previous build; tables unused.",
    ],
    clicks: [
      "On https://cifpdil.staging.fireultimate.app, as an admin, open a test member's record > Exposures. Add a Needle stick exposure with another member attached.",
      "Sign in as the attached member: the exposure is readable. Sign in as a third member with no rights: the exposure is not listed and its address shows access denied.",
      "As admin, grant exposures.healthSafety to the third member. They can now read it.",
    ],
    questions: [
      ["Approve ExposureType and PersonnelExposure?", "Yes"],
      ["Add ExposureAccessLog (who opened an exposure)?", "Yes; it is health data"],
      ["Can a member add their own exposure, or only an officer or admin?", "Member adds their own; officer and admin add for crew"],
    ],
  },
  {
    step: "7.1",
    title: "Approval packet — One field-rule format (no schema)",
    summary: "Findings December 23, 2026: NERIS already has Edit Fields (payloadJson.nerisFieldLayout) with the same shape as EMS (hiddenFields, requiredFields, requiredWhen). Both allow only one condition per field, and triggers are limited to pick-list fields (EMS: same tab only; never fields inside procedure, medication, or crew rows). Department EMS rules are checked only in the browser: the server Lock check ignores them. On NERIS, a field NERIS requires only conditionally can be hidden, then still flagged as missing. The proposal extends the existing shape instead of replacing it.",
    tables: [
      { name: "Proposed rule (stored as fieldRules next to the existing lists)", headers: ["Part", "Format", "Example"], rows: [
        ["id, name, enabled", "text, text, true/false", "chest-pain-12-lead, 'Chest Pain needs 12-lead', true"],
        ["when", "all of: [{ field, anyOf: [values] }]", "[{ field: eSituation.11, anyOf: [chest pain codes] }]"],
        ["then.require", "field keys", "[eVitals.03]"],
        ["then.hide / then.show", "field keys", "Hide wins over require, as today."],
        ["then.requireProcedures", "procedure codes (EMS)", "[12-lead ECG code]"],
        ["then.requireMedications", "medication codes (EMS)", "[]"],
      ] },
      { name: "Where it is stored (no schema)", headers: ["Report", "Place"], rows: [
        ["EMS", "EmsAgencySettings.detailsJson.fieldRules"],
        ["NERIS", "DepartmentDetails.payloadJson.nerisFieldLayout.fieldRules"],
      ] },
    ],
    migration: [
      "No database change. Existing requiredWhen entries are read as one-condition rules; nothing is rewritten until an admin saves Edit Fields.",
      "One shared rule checker (a small pure file) is used by the EMS form, the NERIS form, and the server EMS Lock check, which today ignores department rules. Server Lock enforcement ships only after a dry run shows no current draft would be newly blocked.",
      "Fix the NERIS gap in the same batch: a field NERIS can require by condition cannot be hidden, or it shows again when its condition fires.",
      "The older NERIS always-required list (payloadJson.nerisRequiredFieldOverrides) is read as require rules; it is not deleted.",
      "hiddenFields, requiredFields, and requiredVitalsWhen keep working unchanged.",
    ],
    releaseDay: [
      "Every EMS and NERIS rule saved today behaves the same; tests compare old and new results on the saved settings.",
      "Rollback: redeploy the previous build; the extra fieldRules key is ignored.",
    ],
    clicks: [
      "On https://cifpdil.staging.fireultimate.app open Reporting > EMS > EMS Settings > Edit Fields. Add a rule: when impression is Chest Pain, require the 12-lead procedure.",
      "Start a test chart with Chest Pain: Lock asks for the 12-lead. Change the impression: the requirement goes away.",
      "Open NERIS Edit Fields and add a two-condition rule (incident type and a second field). The NERIS form requires the field only when both match.",
    ],
    questions: [
      ["Approve this rule format?", "Yes"],
      ["Conditions inside one rule are all-must-match (and), with any-of values per condition?", "Yes; two rules cover the 'or' case"],
      ["Should the server also refuse Lock on an EMS chart that breaks department rules (not just the browser)?", "Operator: yes (December 23, 2026), after the dry run"],
    ],
  },
  {
    step: "8.1",
    approved: "Approved December 23, 2026",
    title: "Approval packet — Job runner",
    summary: "No Render cron service (no extra cost; the repo has no render.yaml, and staging and production are separate Render web services). The job runner sits inside the web service, like today's text-outbox worker, which runs every 15 seconds and scans PM due dates hourly. Today the PM scan has no lock, so two server copies could both send the same alert. The unique run slot in JobRun fixes that.",
    tables: [
      { name: "New table JobRun", headers: COL, rows: [
        ["id", "text (cuid)", ""],
        ["jobKey", "text", "For example pmDueScan, storageRetention, openSeatReminder."],
        ["tenantId", "text, optional", "Empty for whole-platform jobs."],
        ["scheduledFor", "time", "The run slot. Unique with jobKey and tenantId so a slot runs once."],
        ["startedAt, finishedAt", "time", ""],
        ["status", "text", "running, ok, failed, or skipped."],
        ["resultText, errorText", "text", "Short summary; no report text or personal data."],
      ] },
      { name: "Job list in code (no schema)", headers: ["Field", "Meaning"], rows: [
        ["key", "Name used in the log."],
        ["schedule", "Every N minutes, or daily at HH:MM (24-hour) in the department time zone from notification settings (default America/Chicago)."],
        ["perTenant", "Runs once per active department, each with its own log row."],
        ["run", "Must be safe to run twice."],
      ] },
    ],
    migration: [
      "Neon backup branch backup-YYYY-MM-DD-job-runner, then one additive migration (JobRun).",
      "Move the hourly PM due scan into the runner unchanged. The text outbox stays as it is.",
      "Add a staging-only heartbeat job that writes one ok row per department every hour, to prove the runner.",
      "Keep 90 days of JobRun rows; the runner deletes older ones.",
    ],
    releaseDay: [
      "PM due alerts arrive on the same schedule as today.",
      "Rollback: redeploy the previous build; the old timer comes back.",
    ],
    clicks: [
      "No department screen in 8.1. The agent checks the JobRun rows on staging after two hours: one heartbeat row per department per hour, and pmDueScan rows.",
      "Later (with 2.1): Admin Functions > SuperAdmin > Jobs lists recent runs for HQ.",
    ],
    questions: [
      ["Approve the JobRun table?", "Yes"],
      ["Run jobs inside the web service instead of a paid Render cron?", "Yes for now; revisit if jobs get heavy"],
    ],
  },
];

const awsSteps = [
  ["1", "Go to https://aws.amazon.com and create the Fire Ultimate HQ AWS account with the company email. Turn on MFA for the root user (Security credentials > Assign MFA)."],
  ["2", "Billing > Budgets > Create budget: a monthly cost budget of $25 with an email alert, so a surprise bill is caught early."],
  ["3", "AWS Artifact > Agreements > AWS Business Associate Addendum > Accept. Do this before any real patient file is stored (it can be done now)."],
  ["4", "Pick the region that matches Render: Render dashboard > the staging service > Settings > Region. Ohio = us-east-2, Oregon = us-west-2, Virginia = us-east-1."],
  ["5", "S3 > Create bucket. Name: fireultimate-files-staging. Region: from step 4. Object Ownership: ACLs disabled. Block all public access: ON (all four boxes). Versioning: off. Default encryption: SSE-S3. Create. Later make fireultimate-files-prod the same way for production."],
  ["6", "Open the bucket > Permissions > CORS > Edit, and paste the CORS text the agent gives in chat (allows uploads only from https://*.staging.fireultimate.app)."],
  ["7", "IAM > Policies > Create policy > JSON. Allow s3:PutObject, s3:GetObject, s3:DeleteObject, s3:PutObjectTagging on arn:aws:s3:::fireultimate-files-staging/* and s3:ListBucket on arn:aws:s3:::fireultimate-files-staging. Name it fireultimate-files-staging-app."],
  ["8", "IAM > Users > Create user fireultimate-staging-app. No console access. Attach the policy from step 7."],
  ["9", "Open that user > Security credentials > Create access key > 'Application running outside AWS'. Copy the key id and secret once. Do not paste them in chat or any file."],
  ["10", "Render > staging service > Environment > add STORAGE_BUCKET=fireultimate-files-staging, STORAGE_REGION=<region from step 4>, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY. Save (Render redeploys)."],
  ["11", "Tell the agent 'S3 env is set'. The agent never needs the secret itself."],
];

const aiVendors = [
  ["AWS Bedrock", "BAA through AWS Artifact. Bedrock is on the HIPAA-eligible list. Models include Claude.", "Often the simplest BAA path. Recheck the eligible-services list before signing."],
  ["Azure OpenAI (Microsoft Foundry)", "Microsoft BAA is usually already in the Azure Product Terms for covered entities.", "Confirm the exact model is in Microsoft's current HIPAA scope."],
  ["OpenAI API", "BAA on eligible API or enterprise healthcare products, with extra retention settings. Consumer ChatGPT and ChatGPT Business do not get a BAA.", "Do not use the public ChatGPT apps for patient data."],
  ["Anthropic Claude API / Enterprise", "BAA on commercial API and Enterprise. Free, Pro, and Max chat apps are not covered. Some API features are excluded.", "Sign through the organization owner, then confirm which features the BAA covers."],
  ["Google Gemini on Google Cloud", "BAA on the Google Cloud Gemini product (formerly Vertex AI). A public AI Studio key is not a BAA path.", "Public Gemini apps and AI Studio keys are a poor fit for clinical text."],
];

const dependents = [
  ["Stage 1 File storage", "Dispatch audio 1.3 (clips), Logistics journal and inspection photos, phone 5.5 quick add photos, Fire Prevention pre-plan photos and floor plans, Command 360 building tab, later attachments"],
  ["Stage 2 SuperAdmin menu", "Dispatch audio 1.4 (tone setup), Stage 4.2 menu switches. Lives under Admin Functions, superadmin only."],
  ["Stage 3 Mutual-aid links", "Phone plan 5.3 (map sharing) and mutual-aid responders, dispatch audio 2.3 (mutual-aid clips)"],
  ["Stage 4 Menu switches", "Every current menu and every new module: Fire Prevention, Command 360, AI assistant, Health and wellness, Analytics, Logistics, Personnel and scheduling, payroll"],
  ["Stage 5 Person record and seat qualifications", "Personnel and scheduling (all stages), payroll 1.2 rate, Command 360 crews, Health and wellness, Analytics score cards"],
  ["Stage 6 Exposure record", "Health and wellness, NEMSIS chart, NERIS report, Fire Prevention inspections, Command 360, Logistics 5.1 PPE"],
  ["Stage 7 Field rules", "NEMSIS 15.6 call-type rules, NERIS conditional rules"],
  ["Stage 8 Jobs and delivery", "Analytics 5.1 and 5.2, Personnel and scheduling 4.1 OT callouts, payroll 3.2 open-seat reminders, Stage 1 retention, Logistics alerts"],
  ["Stage 9 AI service", "AI assistant plan (voice narrative, AI QA). Later in the build."],
  ["Stage 10 Live updates", "Command 360, phone call screens, display board"],
  ["Stage 11 Shift Board", "Personnel and scheduling 3.1, backlog 0.1 and 3.2, payroll 1.5"],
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

function NumberedLines({ items }: { items: string[] }) {
  return (
    <Stack gap={4}>
      {items.map((item, index) => <Text key={index} size="small">{index + 1}) {item}</Text>)}
    </Stack>
  );
}

function PacketCard({ p }: { p: Packet }) {
  return (
    <Card collapsible defaultOpen={false}>
      <CardHeader trailing={<Pill size="sm" active={Boolean(p.approved)}>{p.approved ?? "Waiting on yes/no"}</Pill>}>{p.title}</CardHeader>
      <CardBody>
        <Stack gap={10}>
          <Text size="small" tone="secondary">{p.summary}</Text>
          {p.tables.map((t) => (
            <Stack key={t.name} gap={4}>
              <Text size="small" weight="semibold">{t.name}</Text>
              <Table headers={t.headers} rows={t.rows} striped />
            </Stack>
          ))}
          <Text size="small" weight="semibold">Data migration, step by step</Text>
          <NumberedLines items={p.migration} />
          <Text size="small" weight="semibold">What stays the same on release day</Text>
          <NumberedLines items={p.releaseDay} />
          <Text size="small" weight="semibold">Staging click steps (after approval and build)</Text>
          <NumberedLines items={p.clicks} />
          {p.step === "1.1" && (
            <Stack gap={4}>
              <Text size="small" weight="semibold">Operator AWS steps (do these before Stage 1 is built)</Text>
              <Table headers={["#", "Do this"]} rows={awsSteps} striped />
            </Stack>
          )}
          <Text size="small" weight="semibold">Questions for the operator</Text>
          <Table headers={["Question", "Agent recommends"]} rows={p.questions} striped />
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Stage 0", "Stage 1 — Storage", "Stage 2 — Superadmin", "Stage 3 — Mutual aid", "Stage 4 — Menu switches", "Stage 5 — Person record", "Stage 6 — Exposures", "Stage 7 — Field rules", "Stage 8 — Jobs and delivery", "Stage 9 — AI service", "Stage 10 — Live updates", "Stage 11 — Shift Board", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0", "Stage 1 — Storage": "1", "Stage 2 — Superadmin": "2", "Stage 3 — Mutual aid": "3",
    "Stage 4 — Menu switches": "4", "Stage 5 — Person record": "5", "Stage 6 — Exposures": "6", "Stage 7 — Field rules": "7",
    "Stage 8 — Jobs and delivery": "8", "Stage 9 — AI service": "9", "Stage 10 — Live updates": "10",
    "Stage 11 — Shift Board": "11",
  };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): 5.2c → A2, 5.2d → A3, 11.1 Shift Board → A6, 7.1 field rules → B2; all sprint tables in A1; 1.1, 3.1, 6.1, 8.2, 9, 10 wait until after January 6 · Earlier: December 29, 2026 (Chicago) · Branch feature/demo-modules · Planning only · Approval packets written · 2.1 auth, 6.1, and 8.1 approved · 2.1, 4.2 and 8.1 Done · 5.2a and 5.2b Done on staging · Next is 5.2c new seat rules</Text>
        <H1>Fire Ultimate — Shared foundations plan</H1>
      </Stack>
      <Callout tone="info" title="Next: operator yes/no on the approval packets">
        Each stage tab now has an approval packet card under its step: proposed tables, the data move step by step, what stays the same on release day, staging click steps, and yes/no questions with the agent's recommendation. Packets: 1.1 S3 (plus the AWS steps), 2.1 SuperAdmin and Admin access tools (auth), 4.2 menu switches, 5.2 seat qualifications, 6.1 exposures, 7.1 field rules (no schema), 8.1 job runner. Suggested order to answer: 5.2, 2.1, 4.2, 6.1, 8.1, 1.1, 7.1. Nothing is built until the operator answers. Schema and auth still need written OK.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>These pieces are built once and reused. Operator goal: finish this plan first where possible, unless something else must be built first. If a feature plan reaches a shared screen, build that screen then and point the other plans here. Stages 4 to 11 came from the FirstDue meeting; the proposed order is on the FirstDue intake canvas.</Text>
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
          {packets.filter((p) => st.steps.some((s) => s.n === p.step)).map((p) => <PacketCard key={p.step} p={p} />)}
          {st.id === "5" && (
            <Stack gap={10}>
              <H3>Stage 5.1 person-field table (approved December 23, 2026)</H3>
              <Text size="small" tone="secondary">Read-only code review, December 23, 2026. The last column is the approved master record. Code follows in 5.2 after schema approval.</Text>
              <Table headers={["Field", "Where stored today", "Edited on", "Read by", "Proposed master record"]} rows={personFields} striped />
              <H3>Found during 5.1</H3>
              <Table headers={["Finding", "Detail"]} rows={personFindings} striped />
            </Stack>
          )}
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
          <H2>AI vendor comparison (review later)</H2>
          <Text size="small" tone="secondary">For operator review when AI work starts. Recheck each vendor page before signing a BAA. Consumer chat apps are not for patient data. Source notes checked December 2026.</Text>
          <Table headers={["Vendor", "BAA path", "What to watch"]} rows={aiVendors} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["Tenant prefix", "Every stored file key starts with tenantId. Downloads check the session tenant first."],
            ["Secrets", "Amazon S3 keys and PLATFORM_ADMIN_KEY stay in Render env. Never in payloadJson or the browser. The S3 bucket stays private."],
            ["Patient files", "Sign the AWS BAA in AWS Artifact before any real patient file is stored in S3. Staging uses made-up data until then."],
            ["Cross-tenant reads", "Only through canShareWith or a public flag. Default is private."],
            ["Menu switches", "Only Fire Ultimate HQ sets them, from Admin Functions > SuperAdmin. Never stored where a department admin can edit."],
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
            ["Custom module packages and pricing", "Operator will design named packages later. Version 1 is per-menu and per-submenu checkboxes."],
            ["Rename the OT callout", "Operator does not like the name 'call shifts'. Rename when a better name is chosen."],
            ["Revisit Admin Functions > Customization", "Added December 24, 2026. The app is moving away from the submenu display cards it started with. Much of Customization (card display, submenu visibility) may be removed or moved to another section. Review it with the operator before changing anything."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
