# Task 2 Plan: Multi-Tenant + Domain-Based Setup

## Goal (Plain English)

Build the app so multiple fire departments can use the same software safely, each with isolated data, while supporting:

- global product updates to all departments,
- tenant-specific configuration/customization,
- domain-based tenant routing (no tenant dropdown required).

Initial tenants:

- `Crescent-Iroquois Fire Department`
- `DEMO` (sample data tenant for demos/sales)

Execution contract for all agents/models:

- `docs/agent-execution-contract.md`

---

## Quick Definitions

- **Database (DB):** where app data is stored reliably and shared across devices/users.
- **PostgreSQL:** the database engine.
- **Prisma:** tool that helps backend code read/write PostgreSQL data safely and with less boilerplate.
- **Tenant:** one agency/customer account (e.g., Crescent, Demo).
- **Domain-based tenancy:** tenant is determined by request host/subdomain, e.g. `crescent.yourdomain.com`.

---

## Target Architecture

- One codebase (frontend + backend)
- Multi-tenant database with strict `tenant_id` scoping
- Domain/subdomain decides tenant
- Shared global deploy pipeline
- Tenant-specific behavior controlled by config/data (not code forks)

---

## Naming Convention (Standard)

Use lowercase + hyphens for infrastructure/service names, and short stable tenant slugs.

### Environment names

- `dev` = local development
- `staging` = pre-production validation
- `prod` = live production

### Tenant slugs

Use permanent short slugs:

- Crescent-Iroquois Fire Department -> `crescent`
- DEMO -> `demo`
- Frankfort FD -> `frankfort`
- Kankakee FD -> `kankakee`

Rules:

- lowercase only
- no spaces
- no special characters
- do not change slug once used in production

### Domain/subdomain pattern

Production:

- `<tenant>.fireultimate.app`
  - `crescent.fireultimate.app`
  - `demo.fireultimate.app`

Staging:

- `<tenant>.staging.fireultimate.app`
  - `crescent.staging.fireultimate.app`
  - `demo.staging.fireultimate.app`

### Render service names

Backend/API:

- `fireultimate-api-staging`
- `fireultimate-api-prod`

Frontend/web (if separate):

- `fireultimate-web-staging`
- `fireultimate-web-prod`

Optional worker/cron:

- `fireultimate-worker-staging`
- `fireultimate-worker-prod`

### Neon/PostgreSQL project naming

Projects:

- `fireultimate-staging`
- `fireultimate-prod`

Database names:

- `fireultimate_staging`
- `fireultimate_prod`

### Environment variable naming

Core:

- `NODE_ENV`
- `PORT`
- `DATABASE_URL`
- `SESSION_SECRET`
- `CORS_ALLOWED_ORIGINS`

Frontend:

- `VITE_API_BASE_URL`

Optional domain/tenant:

- `PRIMARY_DOMAIN=fireultimate.app`
- `STAGING_DOMAIN=staging.fireultimate.app`
- `DEFAULT_TENANT_SLUG=demo`

### Git branch naming

- Feature: `feature/<scope>-<topic>`
  - Example: `feature/task2-tenant-domain-middleware`
- Fix: `fix/<scope>-<topic>`
- Infra: `infra/<topic>`

### Migration naming

Use timestamp-like prefix + short description:

- `20260308_init_tenants`
- `20260308_add_tenant_domains`
- `20260309_department_details_tenant_scope`

---

## Phase 0 — Decisions (Do First)

1. Choose production domain (example: `fireultimate.app`).
2. Confirm subdomain pattern:
   - `crescent.fireultimate.app`
   - `demo.fireultimate.app`
3. Confirm infrastructure:
   - DB: Neon (PostgreSQL)
   - App/API host: Render (or Railway/Fly)
   - DNS provider: Cloudflare (recommended) or existing provider
4. Decide environment names
        -staging (first live test)
        -production (real use)
    Suggested Project Naming:
    -Neon DB:
        -fireultimate-staging-db
        -fireultimate-prod-db
    -Render services:
        -fireultimate-api-staging
        -fireultimate-web-staging

**Exit criteria:**
- Domain + hosting choices are final for this implementation pass.

Final domain: fireultimate.app
DNS Provider: Cloudflare
DB host: Neon (PostgreSQL)
App host: Render
Tenant subdomains(planned):
    cifpdil (Crescent-Iroquois Fire Protection District - IL)
    demo (Demo Account for all)
DEMO policy:
    persistent sandbox (no automatic reset).

---

## Tenant Strategy and Status (Standard)

- **demo:** shared sandbox; persistent; no auto-reset.
- **Trial tenants:** per-agency (e.g. `kankdemo`, `watsekademo`); persistent; no auto-reset unless manually archived.
- **Production tenants:** canonical agency slugs (e.g. `cifpdil`, `watsekafd`).

**Tenant.status** (allowed values; stored in DB):

- `sandbox` — shared demo sandbox
- `trial` — dedicated trial for a prospect
- `active` — live production tenant
- `suspended` — temporarily disabled
- `archived` — no longer active, data retained

**Decision:** No automatic reset of the demo tenant; demo is a persistent sandbox.

---

## Operator Runbook (Tenant Lifecycle)

Use these steps when creating or managing tenants. Prefer the `tenant:create` script or the admin API when available.

### Create tenant (CLI script)
Run: `npm run tenant:create -- --slug <slug> --name "<Name>" --hostname <host>.<env>.fireultimate.app --status trial --adminUsername admin --adminPassword <temp>`  
Script creates: tenant, primary domain, empty DepartmentDetails, admin user (bcrypt). Status may be: `sandbox`, `trial`, `active`, `suspended`, `archived`.

### Create tenant (Admin API)

**What the Admin API is:** HTTP endpoints that only work when you send a secret key. They let you create tenants and add domains over the network (e.g. from another machine or a future UI) instead of running the CLI script on the server.

**Beginner guide:** If you are new to coding, use **docs/procedures/admin-api-beginner-guide.md**. It explains from scratch: what `.env.server` is, what a "header" is, what "restart the proxy" means, and exactly where to type each command and what you’ll see.

**Step-by-step: How to use the Admin API**

1. **Open your server environment file**  
   In the project root, open `.env.server` in your editor. (If it doesn’t exist, copy `.env.server.example` to `.env.server` first.)

2. **Add or set the platform admin key**  
   Add a single line (or change the existing one) to set a secret of your choice, for example:
   ```bash
   PLATFORM_ADMIN_KEY=your-secret-key-here-make-it-long-and-random
   ```
   Replace `your-secret-key-here-make-it-long-and-random` with a long, random string only you (and your team) know. This is like a password for the admin API. Example: `PLATFORM_ADMIN_KEY=abc123def456-secure-key-xyz`.

3. **Save the file**  
   Save `.env.server` and close it.

4. **Restart the proxy server**  
   The server reads `.env.server` only when it starts. So:
   - In the terminal where `npm run proxy` is running, press `Ctrl+C` to stop it.
   - Run `npm run proxy` again.
   After this, the server will use the new `PLATFORM_ADMIN_KEY` value.

5. **Call the admin endpoints with the key in the request**  
   Every request to `/api/admin/*` must include that secret so the server knows you’re allowed to use the admin API. You can send it in either of these ways:
   - **Header (recommended):** `X-Platform-Admin-Key: your-secret-key-here-make-it-long-and-random`
   - **Authorization header:** `Authorization: Bearer your-secret-key-here-make-it-long-and-random`

   **Example: create a tenant with curl**  
   In a new terminal (with the proxy already running), run (replace the key and body with your values):
   ```bash
   curl -X POST http://localhost:8787/api/admin/tenants \
     -H "Content-Type: application/json" \
     -H "X-Platform-Admin-Key: your-secret-key-here-make-it-long-and-random" \
     -d '{"slug":"kankdemo","name":"Kankakee Trial","hostname":"kankdemo.staging.fireultimate.app","status":"trial","adminUsername":"admin","adminPassword":"tempPassword123"}'
   ```
   If the key matches `PLATFORM_ADMIN_KEY` in `.env.server`, you get a 201 response and the tenant is created. If the key is wrong or missing, you get 403 and nothing is created.

   **Example: add a domain to an existing tenant**  
   Replace `TENANT_ID` with the tenant’s id (from the create response or database):
   ```bash
   curl -X POST http://localhost:8787/api/admin/tenants/TENANT_ID/domains \
     -H "Content-Type: application/json" \
     -H "X-Platform-Admin-Key: your-secret-key-here-make-it-long-and-random" \
     -d '{"hostname":"kankdemo.fireultimate.app","isPrimary":false}'
   ```

**Summary:** Put the secret in `.env.server` as `PLATFORM_ADMIN_KEY`, restart the proxy, then send that same value on every admin request in the `X-Platform-Admin-Key` (or `Authorization: Bearer`) header.

- **POST /api/admin/tenants** — body: `{ slug, name, hostname, status?, adminUsername, adminPassword }`. Creates tenant, primary domain, DepartmentDetails, admin user.
- **POST /api/admin/tenants/:tenantId/domains** — body: `{ hostname, isPrimary? }`. Adds a domain to an existing tenant.

### Create tenant (manual)
- Insert row in `Tenant` (slug, name, status).
- Use slug format: production = agency slug (`cifpdil`); trial = agency + `demo` (`kankdemo`); sandbox = `demo`.

### Assign domain (manual)
- Insert row in `TenantDomain` (tenantId, hostname, isPrimary).
- Hostname pattern: `<tenant>.<env>.fireultimate.app` (e.g. `kankdemo.staging.fireultimate.app`).
- Add DNS record so hostname resolves to app host.

### Seed admin user
- Insert row in `User` (tenantId, username, passwordHash via bcrypt, role `admin`).
- Ensure no auth secrets are stored in `DepartmentDetails.payloadJson`.

### Suspend tenant
- Set `Tenant.status` to `suspended`. App should deny or limit access for that tenant.

### Archive tenant
- Set `Tenant.status` to `archived`. Optionally retain data; do not delete tenant row if referential integrity or audit trail is needed.

---

## Phase 1 — Database Foundation

4. Create Neon PostgreSQL project.
5. Add `DATABASE_URL` env variable.
6. Install Prisma and initialize schema.
7. Add initial models:
   - `Tenant`
   - `TenantDomain`
   - `User`
   - `DepartmentDetails`
   - `ScheduleAssignments`
8. Run first migration.

**Exit criteria:**
- DB tables exist and migration is committed.

---

## Phase 2 — Seed Initial Tenants + Data

9. Create seed script.
10. Insert tenants:
    - `crescent_iroquois_fd`
    - `demo`
11. Insert domain mappings:
    - `crescent.<domain>`
    - `demo.<domain>`
12. Insert initial users per tenant.
13. Seed sample data for DEMO.

**Exit criteria:**
- Both tenants, domain mappings, and starter users/data exist.

---

## Phase 3 — Domain-Based Tenant Resolution

14. Add backend middleware to read `req.hostname`.
15. Resolve hostname via `TenantDomain` table.
16. Attach resolved `tenant_id` to request context.
17. Return clear error if host is unknown.

**Exit criteria:**
- Every API request has a resolved tenant context from domain.

---

## Phase 4 — Auth + Session Tenant Binding

18. Update login flow:
    - tenant comes from host (not manual dropdown)
19. Store `tenant_id` in session/JWT.
20. Verify session tenant matches request tenant on protected routes.
21. **Password hashing (done):** User passwords are stored and verified with bcrypt (`bcryptjs`). Seed script stores hashed passwords for `admin`/`demo`. Login accepts both bcrypt hashes and legacy plaintext; on successful plaintext login the stored value is auto-upgraded to a bcrypt hash.
22. **Wave 3 (done):** Dedicated `/api/users` (GET list, POST create, PATCH update, DELETE). Login uses `User` table only (no payload fallback). Department Access UI loads/saves via `/api/users`. Auth is no longer stored in or read from `DepartmentDetails.payloadJson`; GET/POST department-details strip `userRecords` from response/store.
23. **Wave 4 (done):** Change-password UX in Settings > Profile Management with client+server validation. Added `POST /api/auth/change-password` (current password required) and password policy enforcement (8+ chars, uppercase, lowercase, number, special). Added admin reset-password route `POST /api/users/:id/reset-password` and Department Access reset action. Password policy is enforced on user create/update and self-service change-password.

**Exit criteria:**
- Cross-tenant login/session leakage is blocked.

---

## Now vs Later (Task 2 Reminder)

### Now (completed)
- Wave 3 + Wave 4 core auth/account scope is complete (tenant-scoped users, login hardening, password change/reset, password policy enforcement).
- Wave 6 domain routing and staging stability gate are complete.
- Wave 7 DEMO safety decision is complete: `demo` remains a persistent, fully editable sandbox (no automatic reset, no new restrictions in this phase).
- Wave 8 verification checklist is complete: tenant login/isolation checks, cross-tenant save separation checks, scheduler/personnel/Kelly validation, and lint/build + smoke checks in staging.
- **2026-03-18 (NERIS UX, not Task-2 schema):** Mutual aid directory + CORE aid UX completions are tracked in **`docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md`** (items 11.3–11.3d and session section).
- **2026-03 (NERIS admin required fields):** Admin Functions → Reports | NERIS page; `nerisRequiredFieldOverrides` in DepartmentDetails payload; effective-required used in NERIS form and validation (see PRIORITY 11.4).

### In progress (Fire Recovery USA — not Task-2 schema core)
- **Incident billing handoff (UX + API):** See **`docs/plans/FIRE_RECOVERY_INCIDENT_BILLING_UX_PLAN.md`** — Incident Export Queue **FireRecovery** column + per-row export; NERIS submenu **Fire Recovery** entry; **Fire Recovery Incidents for Billing** list; detail **Update** (Get Incident Billing Status). Tenant-scoped; secrets not in `DepartmentDetails.payloadJson`.
- **2026-11-02 location follow-up:** One incident state and one incident ZIP. Country and county are in Incident location. Country defaults to US. Hidden State/Territory and Postal code still feed the NERIS location. The Motor Vehicle Collision NERIS code box is hidden and uses the Core primary type. The NERIS Entity ID is set at Admin Functions → Setup/Configuration → NERIS Configuration → NERIS Export Configuration. Incident 12345 exported 201 Created at 11:14:04 America/Chicago.
- **2026-11-02 Wave 7:** Crescent staging accepted one sandbox bill. Tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`. Invoice status Unassigned. Amounts blank. One Sent row is stored.
- **2026-11-13 Wave 8 (trust this over older “production is not updated” lines):** Production `main` has Stage B and Fire Recovery. Backup `backup-2026-11-13-wave8-fire-recovery` (63 incidents). Real bill tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2`. Recovery Hub shows Draft. Q5 is closed. Wave 5b and vendor email items 5, 6, and 8 stay parked. Next agent: `agent-handoffs/branches/staging--staging-checks/sessions/2026-11-13-wave8-session.md`.

- **2026-11-29 production release (trust this over older "production is not updated" lines):** Production `main` now has the CAD parsing and incident number work from staging as of `18a3567` (PR #47, cherry-picked; no demo modules, no EMS). Migration `20261123160000_add_cad_incident_update_flag` was applied to production Neon after a backup, before the merge (production has 17 migrations). PR #48 and PR #49 fixed the Incident number table and added format tokens `{yyyy}` and `{seq:N}`; both are merged to `main` (tip `076b5ba`) and are also on `feature/demo-modules`. Staging (`staging/staging-checks`) gets them at the next merge from `feature/demo-modules`. The rest of staging (demo modules, EMS, 10 more migrations) is still not on production. CAD Worker cutover to production is in progress, not confirmed (see `PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md` C10).
- **2026-11-29 personnel decision:** Personnel Management > Users is the one place a person's details live; modules map fields from it. Ask the user before adding any personnel field. Scheduler Personnel stays schedule-only. Checklist PIN storage and Payroll (old W8/W9) are parked. See `docs/agent-execution-contract.md` § 4.2.

### Later (deferred hardening backlog)
- Complete staging and production verification of the new incident workflow configuration surface (`Admin Functions -> Department Details -> Incidents Setup`) and incident linkage behavior (`Incident #` sync between incident queue and NERIS form).
- Move incident table display preferences (column widths, order, visibility) from browser-local per-user storage to backend-persisted per-user preferences so settings follow users across devices/browsers.
- Replace prompt-based admin reset-password UX with an in-app modal/dialog flow.
- Add auth rate-limiting and/or temporary lockout on repeated failed login attempts.
- Add password-change/reset audit logging (who/when/target user) for security traceability.
- Deploy frontend staging on Render (keep local frontend for now while backend/domain setup is completed).
- Implement configurable tenant policy controls for demo-style tenants (for example, optional restricted mode flags per tenant) when business rules are finalized.

Use this section as the high-level backlog pointer. Track detailed deferred/future items in `docs/later-changes-backlog.md` going forward.

### Repair plan (October 2026) — code version decision (Step 4)
- **Decision (2026-10-28/29):** All repair work (Stages B–D) builds on staging's version, `staging/staging-checks` (`2d985fa`), in a separate practice branch (`cursor/stage-b-foundation-b5ff`). Re-verified: `main` (`3f9b97a`, production) has no code the staging branch lacks; merging `main` into it produces no difference.
- **Production** stays on `main` until a planned release that follows the Data safety rules (fresh Neon backup, rehearsal on a copy of production, staging first).
- **Planning standard (2026-10-29):** The repair plan canvas is the source of truth for status and decisions. Its source is copied to `docs/plans/canvases/repair-plan.canvas.tsx`; see `docs/plans/canvases/README.md` and `.cursor/rules/planning-canvas.mdc`.
- **Decisions recorded 2026-10-29** (full list in the canvas Decisions tab):
  - Role defaults: submitting Fire Recovery billing, changing CAD rules, and changing Fire Recovery settings are admin-only by default; the department admin can grant or revoke each one for other roles (stored per tenant, enforced on the server).
  - Fire Recovery fields: Law Enforcement Number = state or county police report number; Personnel on Scene = people selected on the run report for units that arrived on scene; Parties = documented occupants with contact, insurance and vehicle details.
  - CAD: the standard field list is an expandable catalog that varies by CAD system; caller name and phone are standard incident fields; department admins enable auto-create themselves once mapping is complete.
  - Crescent: the county CAD number matches emails and fills the dispatch number; "Department CFS" is not used; the incident and NERIS numbers are typed by hand. Own units are 1871, 1881, 1832 and 18Car18; 1801 is the chief; Crescent28 is Crescent EMS (a separate agency); EMS-only calls create no incident.
- **Decisions recorded 2026-10-29 (second set):** An empty CAD sender list accepts no one. Scheduling is reviewed after Fire Recovery and CAD. Fire Recovery testing uses the production host with sandbox department ID `FD12345678` (no `process-dev` access, no subscription key). Party and call-detail requirements are recorded in `docs/procedures/FIRE_RECOVERY_USA_API_REFERENCE.md`. All open Fire Recovery questions go into one email after sandbox testing.
- **Still open:** confirm the account email for Fire Recovery's Welcome Message; approve the Reporting tab changes for Step 15 (Is Resident field, required vehicle-party fields, where the incident-level Law Enforcement Number lives).
- **Decisions recorded 2026-10-29 (Step 5), then built on the practice branch:** The Session table is approved (add-only). The sign-in code changes are approved. A person is signed out after 60 minutes with no activity. An account locks for 15 minutes after 5 wrong passwords. Logout clears cached department data from the browser, and closing the browser signs the person out. This is not deployed. Staging and production do not have the Session table yet.
- **Decisions recorded 2026-10-29 (Step 6), then built on the practice branch:** Only admins can send a NERIS report, and only admins can send a NERIS report for billing. Only admins can create an incident by hand. The RolePermission list and the AccountAuditLog are approved (both add-only). A department admin can set a permission's minimum role to their own role or lower. Saving department settings no longer creates or deletes accounts. Not deployed. Session, RolePermission, and AccountAuditLog are on the live staging database as of 2026-11-01. Do not merge until the staging API settings in Part 5 step 4 are confirmed. Do not merge to `main`.
- **Decisions recorded 2026-10-29 (Steps 7 and 8), built on the practice branch:** The department is chosen from the Host header. A forged `X-Forwarded-Host` is ignored unless `TRUST_PROXY=1`, and that switch stays off until Render is confirmed to replace the header. Reads and writes for incidents, accounts, reports, billing, schedule, CAD mail, and settings stay inside the signed-in department. NERIS export refuses any entity ID other than that department's own. Package upgrades cleared the security scan (no remaining issues). Not deployed. Session, RolePermission, and AccountAuditLog are on the live staging database as of 2026-11-01. Do not merge until the staging API settings in Part 5 step 4 are confirmed. Do not merge to `main`.
- **Decisions recorded 2026-10-30 (Steps 9A and 9B), built on the practice branch the same day:** Departments do not log in to NERIS. One vendor key stays on the server. Each department exports only under the NERIS Entity ID an admin sets in Admin Functions, and saving that ID must update the ID export uses. The server will refuse edits to In Review and Exported reports. A Draft stays editable. Anyone who can edit reports can unlock an In Review report that has not been exported. Only an admin can unlock an Exported report. A second simultaneous save is refused. A new add-only history list stores who, when, which report, and which field names changed (not old and new text), kept forever, and shown inside that report. Delete requires an unlock first and is admin-only. The admin and demo accounts are kept. `NODE_ENV=production` is set on both Render services only during a planned release. Department logo (500 KB limit), dispatch workflow states, submenu visibility, and submenu cards move to the server. Incident list layout and sidebar width stay on each computer. Shift trades wait.
- **Release checklist (2026-10-30):** approved and saved as `docs/procedures/RELEASE_CHECKLIST.md`.
- **Now:** Steps 9, 9A, and 9B are built on the practice branch. GitHub runs lint, build, and tests against a throwaway Postgres on Node 20.19. The install is `npm ci --engine-strict=false` because an unused Prisma helper declares Node 22 and `.npmrc` would otherwise stop the install. The app does not load that helper. Do not touch staging, production, Neon, or Render. Session, RolePermission, AccountAuditLog, and NerisReportChange are on the live staging database as of 2026-11-01, with backup `backup-2026-11-01-before-stage-b`. Do not merge until the staging API settings in Part 5 step 4 are confirmed. Do not merge to `main`. If Render is still on Node 20 at release time, its install command needs the same flag. Click-through fixes on the same branch: the first report save records only fields that differ from the incident auto-fill, change history shows the on-screen field names, and deleting a report removes it from the NERIS list while the incident stays. The NERIS list uses the status saved in this browser without a full page refresh. A deleted report is opened again from the incident page with Open NERIS report, then Save puts it back on the NERIS list. Recover Reports, a button that restores a deleted report with every typed answer, is parked on the repair plan and is not being built now. Also parked October 31 after click-through: the incident Status list is unit status and must not offer Draft; Incidents → Configure Table drag and drop does not work; unchecking Submenu Display Settings should hide that item from the left menu, while Edit Display on the submenu cards controls the cards on the page. Stage B click-through passed. Stage C can start on this practice branch only. Do not release.
- **Still open (2026-11-13):** Q1–Q5 are answered. Wave 8’s first real bill is sent. Still parked: Wave 5b, and Fire Recovery email items 5, 6, and 8. See `docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md`.
- **Fire Recovery decisions (2026-11-01, final):** Stage C plan `docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md` §3 is the full list. Summary:
  - **Go-live:** the staging sandbox bill passed on 2026-11-02. The real production bill waits for Fire Recovery to answer whether the Welcome login works for real bills. The operator emailed them the night of 2026-11-01.
  - **Scope:** three NERIS motor-vehicle types, primary or additional.
  - **Sandbox protection:** Render setting `FIRE_RECOVERY_MODE` (`sandbox` forces `FD12345678`, `live` refuses it, unset refuses every submit). Staging has `sandbox` and its own `FIRE_RECOVERY_CREDENTIAL_KEY`. Production has neither. Do not create the production settings until Wave 8.
  - **Billing form:** the NERIS section is named Motor Vehicle Collision and is stored as `fire_recovery_billing_json`. Each party has its own Copy from Person/Owner picker. Waves 1–7 are done through the staging sandbox bill. Wave 5b and Wave 8 are not started.
  - **Person/Owner tab:** people and owners stay. On 2026-11-02 the owner Insurance Company field and the Vehicle section were removed. Copy from Person/Owner copies name, phone, and address only. Is Owner / Is Driver checkboxes stay cancelled.
  - **Required fields:** Is Resident is required for Crescent (ordinance). Admins can change billing field requirement levels (`fireRecoveryFieldRequirements` in department details). Billing fields never block NERIS export; Uninsured waives the insurance company.
  - **Run type:** Motor Vehicle or Commercial Trucking, with commercial vehicle and DOT number per party.
  - **Corrections:** only an admin adds missing billing info after export (unlock, edit, export to NERIS again).
  - **Sent to Fire Recovery:** the narrative and responding units.
  - **Unclear vendor reply:** shows "Needs review: check Recovery Hub" and blocks resending.
  - **Older incidents:** billed through a button that exports to NERIS again and then opens the billing preview.
  - **Permissions:** billing is granted to officers.
  - **Display:** billing status is also shown in the NERIS report's export view.
  - **Vendor documentation:** the full copy is saved at `docs/procedures/vendor/fire-recovery-usa-api-collection-2026-11-01.json`.
- **Security remediation (live vs archive, 2026-11-01):** Open work only: `docs/plans/security-remediation-plan.md`. Completed Parts 0–2B, staging Part 5, and verification snapshots: `docs/completed/SECURITY_REMEDIATION_ARCHIVE_2026-11.md`. Stage B is on staging (Crescent click test passed ~2:09 p.m. America/Chicago on 2026-11-01). Pull request 34 then put Fire Recovery on staging at `4c80de8` (2026-11-02, 11:30). Trust the 2026-11-02 Wave 7 bullet above over older "documentation only" sentences. Production is pre-Stage-B plus Fix 15 only. Part 0 / fix 15 done (PRs #32 / #33). Fixes 1–14 and Allowed Senders on staging — do not rebuild. Part 3 fixes 5–7 on staging; do not save a Fire Recovery password in production until they are live there. `FIRE_RECOVERY_CREDENTIAL_KEY` is created by the operator on Render, not in a coding session. Crescent sender `dispatch@co.iroquois.il.us` (exact, enabled) — do not delete. CAD mailbox **`cifpdil@cad.fireultimate.app`**. `billing.view` defaults to admin. View Exports uses `neris.export`. Part 4 deferred with restrictions. Fix 16 Stage C (not built). Fix 17 = 15-minute lock. Do not merge to `main` until Part 5 production steps in the live security plan are ready.
- **Security verification 2 (2026-11-01):** Record frozen in the archive. Outcome: fixes 11–14 on staging with Stage B; fix 15 done on staging/production; fix 16 Stage C; fix 17 keep lock.
- **CAD address (2026-11-01):** Live source of truth is **`cifpdil@cad.fireultimate.app`**. Worker was pointed at staging and receiving mail.
- **Later:** Stage C (Fire Recovery) and Stage D (CAD) per the repair plan; convert the older plans in `docs/plans`, `docs/procedures` and `docs/user instructions` into canvas plans. Admin menu visibility is still admin-or-higher even when a permission is lowered for a regular user.

---

## Phase 5 — Tenant-Scoped APIs

21. Update all API read/write queries to include `tenant_id`.
22. Ensure writes stamp current `tenant_id`.
23. Remove shared/global tenant data reads where inappropriate.
24. **Phase 5 status (done):** Added tenant-scoped Schedule Assignments API (`GET/POST /api/schedule-assignments`) backed by `ScheduleAssignments` table. Scheduler now syncs assignments + overtime split through tenant-scoped API (with local cache fallback), replacing local-only persistence as the source of truth.

**Schedule product decisions (segmentation, OT, HIRE, additional fields):** See `docs/plans/SCHEDULE_OVERTIME_IMPLEMENTATION_SPEC.md`. Implementation must preserve tenant isolation on all schedule reads/writes.

**Trades (2026-11-03, branch `cursor/watseka-scheduling-plan`, approved by the user):** New `TradeRequest` table (migration `20261103210000_add_trade_request`), one row per request, always filtered by `tenantId`. Routes: `GET /api/trades` (members see only trades they are in; subadmin and above see all and can filter by shift or "My trades"), `POST /api/trades` (requester and counterpart must be in Scheduler Settings → Personnel and have sign-in accounts), `PATCH /api/trades/:id` (only the counterpart can accept or deny; when `tradeAdminApproval` is on, accept waits for a sub admin or above). Department flags `tradeAdminApproval`, `tradePaybackRequired`, and `tradeCancelApproval` live in the department settings payload and start off. `POST /api/trades` refuses the request before saving it when the crew cannot cover that truck for those hours, the other person already works those hours, or that person is on Injury, Vacation, Sick, or Kelly Day (`server/trades/eligibility.mjs`). Someone on a lower seat can move up when they hold the qualification being given up. Accept, or Approve when admin approval is on, writes that split onto the schedule (`server/trades/applySchedule.mjs`) and stores the previous day in `scheduleChangeJson`. Deny does not change the schedule. Either person can request a cancel on an accepted trade. The other person must accept it. When `tradeCancelApproval` is on, a sub admin or above must approve before `rowsFromScheduleChange` writes those saved days back and the status becomes `cancelled`. Trades no longer use browser storage. Applied only to the local test database so far. Staging and production need `prisma migrate deploy` when this branch is released. Plan: `docs/plans/canvases/weekday-schedule-test-plan.canvas.tsx` Stage D. Handoff: `agent-handoffs/branches/cursor--watseka-scheduling-plan/ACTIVE_CONTEXT.md`. Steps 8–13 passed the local click-test on November 4. November 4, afternoon: Step 3 (Custom recurrence can be every N days or selected weekdays), Steps 14–16 and 18–19, and Steps 17 and 20 are built and waiting on the click-test. Step 17 adds `QualificationOverrideRequest` (migration `20261104180000_add_qualification_override_request`), one row per request, always filtered by `tenantId`. `GET/POST/PATCH /api/qualification-overrides`. Sub admin and above review them. Applied only to the local test database. Staging and production need `prisma migrate deploy` for both new tables when this branch is released. November 4, later: Step 4 stores an optional `rotationStartsOn` date on each shift in the department payload. No new table. A blank date keeps the January 2026 A/B/C start.

**Operations modules (2026-11-25, branch `feature/demo-modules`, approved by the user):**
- **Plan:** `docs/plans/demo-week-build-plan.md`, with the full plan in `docs/plans/operations-modules-plan.md`.
- **Tables:** each module gets real tables (no shared temporary table). Each table has `tenantId`, soft delete, and a `detailsJson` column for fields that are still changing.
- **W0 added:**
  - the shared `Comment` table (migration `20261126090000_add_comment`, filtered by `tenantId`)
  - 12 permission keys (`maintenance.*`, `maps.manage`, `displays.manage`, `inventory.*`, `policies.*`, `prevention.manage`, `timesheets.*`, `pay.view`)
  - `server/modules/registerModuleRoutes.mjs`, where new module routes are registered
- **Staging** needs `prisma migrate deploy` for this migration.

**Groups, permissions and messaging (2026-11-30 and 2026-12-05, branch `feature/demo-modules`, decided by the user):**
- **Plan:** `docs/completed/groups-permissions-messaging-plan.canvas.tsx` (Stages 0–12 and G Done; archived 2026-12-17). Custom roles (old Stages 13–14) and the Stage 12 production migration moved to the backlog plan; the four built-in roles stay for now. It replaces Phases B–D of `docs/plans/TENANT_ROLES_AND_PERMISSIONS_PLAN.md`.
- **Permissions:** each permission keeps its lowest-role setting as the base. Groups and single people can get Allow or Deny overrides. A person's override beats a group's. A group Deny beats a group Allow. Superadmins are always allowed. With no overrides, everyone keeps today's access.
- **Admin screens:** the Access/Restrictions page is grouped into sections with search. Department superadmins get an "Edit Access" mode that puts a lock badge on protected pages and buttons. Restricted items are hidden. Pages have View and Edit levels. Granted Admin Functions pages open to non-admins. Each module page gets a settings gear for people with that module's settings permission.
- **Groups:** only admins create, rename, delete and set permissions on groups. Group Leaders only add and remove members.
- **Messaging:** full group conversations; in-app alerts; email through Resend; texts through a Fire Ultimate Twilio account with one number per department, a monthly limit per department, and quiet hours.
- **Personnel details table:** approved (phone, email, first and last name, personnel ID, EMS level and license).
  - **2026-12-06 as built (Stage 1, `feature/demo-modules`):** table `PersonnelDetails`, migration `20261202100000_add_personnel_details` (applied to staging Neon; staging now has 28 migrations). Routes in `server/modules/personnel.mjs`. The display full name in `userFullNames` stays the name the schedule and Kelly rotations use; first and last name fill it, and there is no backfill script (names are split when read). CSV import never renames an existing account. EMS charts get member names and levels only; license numbers go to `users.manage` or `ems.manage`. The audit log records which personnel fields changed, never the values.
  - **2026-12-06 rename rule:** changing an account's display name (Personnel Management or Profile) renames that name in Schedule Settings personnel, Kelly rotations and every saved schedule day (`server/personnelRename.mjs`, called from `PATCH /api/users/:id`), unless another account already uses the new name. CSV rows whose Username and name disagree are skipped as "Fix needed".
  - **2026-12-06 click-check result:** Stage 1 re-check passed on staging, including the Kenny Baier repair flow.
- **2026-12-06 Stage 2 foundation (done on staging):** `server/auth/accessCatalog.mjs`, `server/auth/access.mjs`, migration `20261203100000_add_groups_access` (`Group`, `GroupMember`, `AccessGrant`), `/api/access/catalog`, `/api/access/grants`, and `server/auth/access.test.mjs` (snapshot + precedence + tenant isolation) were merged to `staging/staging-checks` via PR #54. Operator applied the migration in staging Neon SQL Editor and confirmed staging checks passed.
- **2026-12-07 Stage 3 Manage Groups (merged to staging):** PR #57 merged into `staging/staging-checks` at `4dba6d5`. `src/pages/groups/GroupsPage.tsx` + `src/api/groups.ts` power `/admin-functions/manage-groups`; `src/appData.ts` marks Manage Groups built; `src/App.tsx` routes the page. Server routes in `server/modules/groups.mjs` (registered in `server/modules/registerModuleRoutes.mjs`): `GET /api/groups`, `GET /api/groups/mine`, `POST /api/groups`, `PATCH/DELETE /api/groups/:groupId`, `POST/DELETE /api/groups/:groupId/members`, `GET/PUT /api/groups/:groupId/permissions`. Added `groups.manage` in `server/auth/accessCatalog.mjs` + permission mapping lines and tests (`server/modules/groups.test.mjs`, `server/auth/access.test.mjs` update). Leader no-escalation guard: leaders can only change members on groups whose allowed permissions they already hold without that group's own grants. **Click check round 1 (2026-12-07):** a standard-user leader could not reach the page (Admin Functions hidden from non-admins). Fixed in `e99858d`: non-admin leaders see Admin Functions with only Manage Groups (decided by `GET /api/groups/mine`); no server or auth change. Merged as `ca5ebcc` (PR #58); **operator re-check passed 2026-12-07, Stage 3 done.** Decision: group leaders may mark other members as Leader.
- **2026-12-07 Stage 4 Access page sections (built, staging check pending):** `src/access/AccessSettingsPage.tsx`, `AccessGrantDrawer.tsx`, `accessDescriptions.ts`, `src/api/access.ts`; `RolePermissionsPanel.tsx` is a thin wrapper. UI only — reuses `/api/access/catalog`, `/api/permissions/policy`, `/api/groups`, `PUT /api/groups/:id/permissions` (group overrides) and `/api/access/grants` (person overrides, superadmin only). No schema, migration, server or auth change. "Access/Restrictions" name kept (rename still open). Merged as PR #59.
- **2026-12-07 maintenance permission scope (operator decision):** "Manage maintenance records, types, vendors, parts and preventive maintenance" (`maintenance.manage`) covers the Parts Log (add, edit, receive stock) and logging preventive maintenance (Log Oil Change, PM Work Order, PM tasks on a ticket), enforced on the server. Regular users keep using parts on their own tickets (`maintenance.submit`); give a group Allow on `maintenance.manage` to let more people log PM.
- **2026-12-07 User Types location (operator decision):** the User Type list lives in Admin Functions > Personnel Management (side bar layout like Setup/Configuration), not under Access/Restrictions.
- **2026-12-07 Stage 5 Edit Access mode (built):** access grant and group permission changes write `AccountAuditLog` rows; `GET /api/access/who` (superadmin, tenant-scoped) lists who has one permission and why; `AccessGate` / `AccessPageBar` / Edit Access toggle in the top bar (superadmins only). The server still enforces every key; gates only keep the screen in step.
- **2026-12-07 Maintenance Scheduled + labor hours (built, no schema):** status Scheduled is an open status that needs a Due Date (server POST/PATCH and form), sorts first in the table and dashboard widget, and has its own widget count. Completion fields (readings, location, performed by) and labor hours (On Shift / Overtime / Comp Time, `detailsJson.laborHours`) show only when Completed; labor hours appear in Analytics > Cost and Downtime.
- **2026-12-07 Account Audit Log visibility:** viewers below superadmin do not see rows where a department superadmin is the actor or target (`GET /api/account-audit`, tenant-scoped).
- **2026-12-07 Stage 6 page access (built, on staging):** every menu page has a View key (`page.<id>.view`, Incidents uses `incidents.view`) with defaults equal to the old admin-only flags; sidebar, menu cards and the page guard follow the person's grants. Checklist `docs/plans/access-gates-checklist.md`. **Now vs Later:** View keys are checked in the browser only; saves stay enforced by each module key on the server. Mapping page data reads (GET routes) to View keys on the server is Later.
- **2026-12-07 Stages 6 and 6b passed on staging.** Access/Restrictions moved to Admin Functions > Personnel Management (old Setup/Configuration address redirects). Settings gears in the top bar and on sidebar menu headings follow each module's existing manage key (`src/access/moduleSettingsMap.ts`); no new `settings.<module>` keys, so no server or auth change. The operator confirmed the Stage 6b click check the same night. **Now vs Later:** Stage 7 notifications is next and needs migration approval first. Separate settings keys (change settings without managing records) need a server permission change and the operator's approval. Apparatus Inspections and Displays get gears once they have a module-side settings screen.
- **2026-12-07 Delivery rule (operator):** agents merge finished, verified work into `staging/staging-checks` and push it themselves; no PR unless asked.
- **Now vs Later — custom user types (operator deciding):** User Types from Personnel Management do not appear as roles in Access/Restrictions (only Superadmin/Admin/Subadmin/User). Decide whether to support them there or use Groups instead. Nothing built yet.
- **2026-12-06 EMS priority decision:** agency custom fields and crew-from-schedule are equal priority and may ship in the same wave.
- **2026-12-06 PR decision:** PR #51 can be closed (already closed).
- **Schema:** five migrations are planned, one per stage. Each is shown to the user and applied to staging before its code merges.

**Logistics module (2026-12-16, branch `features/worktree-3`, decided by the user):**
- **Plan:** `docs/plans/canvases/logistics-plan.canvas.tsx`. Live canvas is the same source. Stage 0 (handoff folder, canvas, README row, this note) is done. Stage 1.1 is held until the December 16 planning pass is closed and the operator says go. No schema in Stage 1.1.
- **2026-12-16 product order (operator):** NEMSIS first, then the phone response app, Logistics, Payroll, Analytics, then dispatch audio. New planning canvases: `mobile-response-plan.canvas.tsx`, `payroll-plan.canvas.tsx`, `analytics-plan.canvas.tsx`, `dispatch-audio-plan.canvas.tsx`. Phone app first version: Crescent; iPad home like the display board; phone home is incidents; members mark themselves; one apparatus login that does not auto-logout; status times fill Incident, NERIS, and EMS unless a person already edited the report, then Sync.
- **2026-12-16 evening answers:** CAD alert sounds while the phone is locked and does not open the app. Apparatus statuses and person statuses are listed on the phone-app canvas. Apparatus pairing is a one-time code; a second iPad signs out the old one. Members stay signed in. Incident is the master time record. Sync is all-or-nothing for any user. Payroll needs a command month view and a secondary volunteer/POC schedule. Dispatch audio: one paging-frequency scanner, 30-second phone replay, 90-day keep. EMS MC is a billing company, not a chart field.
- **2026-12-17 answers:** Clear detaches the unit and updates clear time. Store app is acceptable. Mutual-aid map sharing is view-only, admin-selected, whole layer, with private / mutual-aid / public on each marker. Phone home swipes CAD, audio, apparatus, personnel. Schedule setup will choose 24/48 or Combination/POC. EMS MC (emsmc.com) has no public API docs; billing import is from the EMS chart. Call-type vital rules are admin-only.
- **2026-12-17 afternoon:** Phone-app Stage 1 is Apple/Google store preapproval under Fire Ultimate HQ (start now). Crescent alerts all members; Kankakee uses member district/call-type filters. Clear = Available or In Quarters; last Available clears the call. Public map = every Fire Ultimate department. PM scheduled work shows on the calendar so commanders leave that unit alone. Analytics templates are shared; pull history is personal. Last login = separate desktop and app columns.
- **2026-12-17 evening (review pass):** Phone app uses Capacitor around the existing React + Vite site; the app builds its API host from the department slug so tenant lookup stays host-based. CAD alerts may override silent/Do Not Disturb as a per-member setting (Apple Critical Alerts request is phone Stage 1.6). New `shared-foundations-plan.canvas.tsx` owns file storage, the superadmin console, and mutual-aid department links. Dispatch audio uses our own Pi recorder (no TwoToneDetect/IaR code); version 1 is clips, replay, and tone alerts, with live listen later. Logistics Stage 1.1 hold released; it is Next. Every step on the worktree-3 canvases now lists Files to touch, Checks, and Gate.
- **2026-12-17 late (Maintenance pivot):** worktree-3 pivoted to backlog plan Stage 5 (Maintenance Logs). Schema OK: new `ApparatusInventory` table (migration `20261218030000_add_apparatus_inventory`, apply on staging before click-checks). Inspection rows are OK check box + Repair Needed / Repair Made / N/A. Work orders are filed on inspection submit with opener, time and readings. Opening and completion readings live in `MaintenanceRecord.detailsJson`. The backlog plan owns the inspection repair flow, not Logistics.
- **2026-12-18 (Repair Made draft):** Costs, parts and attachments are optional on the inspection. Repair Made is Completed only when the record has a cost, a part and an attachment; otherwise it is saved as Draft. No schema or auth change. The Labor tab uses the same layout as Costs and Parts.
- **2026-12-20 (FirstDue meeting intake, planning only):** All 49 FirstDue notes (`docs/meetings/2026-12-17-firstdue-demo-notes.md`) are mapped to canvases. Coordinator: `firstdue-intake-plan.canvas.tsx` (every note, build-first list, proposed waves and worktree lanes, overlaps). New plans: `command-360-plan`, `fire-prevention-plan`, `personnel-scheduling-plan`, `ai-assistant-plan`, `health-wellness-plan`. Shared foundations gained Stages 4–10 (module packages, person record and qualifications, personnel exposure record, field rules, jobs and delivery, AI service, live updates) — these come before the plans that use them. NERIS 1.5 check is backlog Stage 7 (cifpdil submits to NERIS production). The proposed order keeps the 2026-12-16 product order and needs operator approval. No code, schema, or auth change.
- **Menu (2026-12-22):** three top-level menus. **Assets** holds the item: Apparatus, Stations, Equipment, Kits, PPE, Hose, SCBA. **E-Checks** holds the check: Supplies, Journal, Checklists, Daily Rig Checks, Apparatus Inspections, Fuel Logs, Mileage Logs, Controlled Substances. **Maintenance** holds repair history: Maintenance Logs, Equipment Maintenance. Drop the old Logistics group and the Apparatus group. Menu name is Assets.
- **Assets:** kits, equipment, hose, SCBA, and PPE. Apparatus and Stations in Stage 1.1 are crew-facing lists from Department Details. An admin can later link items to an apparatus so a completed check can also appear there. Schema approval required before Stage 1.2 if a new column or table is needed.
- **PIN:** each member sets a 4 to 6 digit PIN, stored only as a hash; admins can reset and never see it. Auth approval required before Stage 1.3. PIN never goes in `payloadJson` or stays in the browser.
- **Controlled Substances:** count check plus receive, restock, transfer, administer, waste, expire/dispose. Lots track expiration. Drugs live only in drug-box assets. Two signers need an EMS license level and `controlled.sign`. Mismatch needs two written explanations, a flag, and a notification. Records are never hard-deleted.
- **Later stages:** customizable apparatus inspections, Supplies, PPE, Journal, and the Checks hub. Every schema or auth step needs approval first.
- **Tenant and tests:** every read and write scoped to `tenantId`. Click tests on `https://cifpdil.staging.fireultimate.app`. 24-hour time. Demo tenant stays.

Primary routes to scope first:

- `/api/department-details`
- schedule assignment APIs
- personnel/settings APIs

**Exit criteria:**
- Crescent and Demo data are fully isolated by API behavior.

---

## NERIS Multi-Tenant Credentials (Critical Reminder)

Current `.env.server` NERIS values are global and useful for early/local testing, but production multi-tenant requires per-tenant credential storage.

### Keep global in env

- `NERIS_BASE_URL` (shared if same for all tenants)

### Move to tenant-scoped storage (DB)

- `nerisEntityId`
- `nerisDepartmentNerisId`
- `nerisClientId`
- `nerisClientSecret` (encrypt at rest)
- optional: `nerisGrantType`, `nerisTokenScope`, and user/password fields if needed by grant flow

### Implementation rule

- Resolve tenant by domain first.
- Load NERIS credentials for that tenant from DB.
- Use `.env.server` as fallback only in local/dev where tenant config is missing.
- Verification note: do not treat `GET /entity` as a canonical authorization list. For entity confirmation, use `GET /entity?neris_id=<id>` and/or `GET /entity/<id>` and check enrollment via `GET /account/enrollment/<client_id>`.

### NERIS form — Edit Times validation (per resource unit)

- **Always required:** Dispatch time, Clear time.
- **Staged:** Never required.
- **When "Dispatched and canceled en route" is unchecked:** Enroute and On Scene are required.
- **When "Dispatched and canceled en route" is checked:** Canceled time and Clear time are both required and must be the same (UI keeps them in sync on blur/toggle).

---

## Phase 6 — DNS + Domain Routing

24. Configure wildcard DNS:
    - `*.yourdomain.com` -> app host target
25. Configure SSL for wildcard/subdomains.
26. Verify:
    - `crescent.<domain>` resolves and loads
    - `demo.<domain>` resolves and loads
27. Use runbook: `docs/completed/wave-6-domain-routing-runbook.md` for exact DNS/SSL/verification steps. Wave 6 is complete; the runbook is kept for reference.

**Exit criteria:**
- Tenant URLs work via domain-based routing.

**Phase 6 status:** Done (staging DNS + SSL + tenant-domain routing verified, tenant-context endpoint validated per host, and frontend stability hardening gate passed on both staging tenant hosts).

---

## Phase 7 — DEMO Safety Controls

27. DEMO behavior (decided): **persistent sandbox** — editable, no automatic reset.
28. No demo reset script required.
29. Optionally hide sensitive/admin actions for DEMO users.

**Exit criteria:**
- DEMO remains safe and consistent for external walkthroughs.

**Phase 7 status:** Done (Option A): `demo` remains persistent and fully editable for sandbox/testing use, with no automatic reset and no new restrictions introduced in this phase.

---

## Phase 8 — Verification + Acceptance

30. Test Crescent login/data isolation.
31. Test Demo login/data isolation.
32. Verify save in one tenant does not affect the other.
33. Verify schedule/personnel/Kelly behavior in both tenants.
34. Run lint/build checks and smoke tests after deployment.

**Exit criteria:**
- Multi-tenant domain-based behavior is stable in staging/demo.

**Phase 8 status:** Done (user confirmed full Phase 8 checklist completion across staging tenant hosts, including tenant isolation and cross-tenant save separation validation).

---

## Suggested Build Order (Execution Sequence)

1. Phase 0 decisions
2. Phase 1 DB + Prisma
3. Phase 2 seed tenants
4. Phase 3 tenant middleware
5. Phase 4 auth binding
6. Phase 5 tenant-scoped APIs
7. Phase 6 DNS routing
8. Phase 7 DEMO controls
9. Phase 8 full validation

---

## Branch/Repo Strategy

- Keep one main product repo.
- Use feature branches for implementation work.
- Do not create one long-lived branch per department.
- Department-specific behavior should be tenant config/data driven.

---

## Phase 0 Checklist (Quick Start)

- [ ] Chosen domain name
- [ ] Chosen host stack (Render/Neon/etc.)
- [ ] Confirmed tenant subdomain naming
- [x] Confirmed DEMO behavior: persistent sandbox (no auto-reset)

