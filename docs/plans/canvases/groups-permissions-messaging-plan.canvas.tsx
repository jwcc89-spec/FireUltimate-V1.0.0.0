import {
  Callout, Card, CardBody, CardHeader, Divider, Grid, H1, H2, H3,
  Pill, Row, Stack, Table, Text, useHostTheme, useState,
} from "cursor/canvas";

interface Step {
  n: string;
  title: string;
  status?: "Done" | "Next" | "Updated" | "New";
  problem: string;
  why: string;
  fix: string;
  files: string[];
  who: string;
  agent: string;
  done: string;
}

interface StageDef { id: string; name: string; summary: string; steps: Step[] }

const stages: StageDef[] = [
  {
    id: "setup", name: "Setup — plan, docs, accounts, and personnel details",
    summary: "Put the plan in place, start the slow vendor sign-ups early, then save each person's phone and email so alerts have somewhere to go.",
    steps: [
      { n: "0", title: "Plan setup and operator vendor sign-ups (no app code)", status: "Done",
        problem: "There was no plan for Groups, deeper permissions, or messaging, and no email or text provider account.",
        why: "Text message registration with US carriers (A2P 10DLC) takes 1–3 weeks, so it must start long before the texting code is written.",
        fix: "Agent: this canvas and its repo copy, README row, decision line in task-2 plan, handoff notes, an 'Email and text messaging' section in docs/integrations.md, PRIORITY F7 note, and planned env var names in .env.server.example. Operator: Twilio account + A2P 10DLC (one brand, one 'Account notifications' campaign, Messaging Service with Advanced Opt-Out on, one number per department); Resend account with fireultimate.app verified through Cloudflare DNS; Render staging env vars with MESSAGING_MODE=log.",
        files: ["docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx", "docs/plans/canvases/README.md", "docs/plans/task-2-multitenant-domain-plan.md", "docs/integrations.md", "docs/PRIORITY_WHAT_NEEDS_TO_BE_COMPLETED.md", ".env.server.example", "agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md + sessions/"],
        who: "Agent (docs) and operator (vendor accounts).",
        agent: "Auto",
        done: "Done December 6, 2026. Operator finished the Twilio A2P campaign submission, Resend, and Render staging env vars. Public Privacy Policy, Terms & Conditions, and text alert sign-up pages are live on fireultimatehq.com (website/ folder, Cloudflare Pages) and on staging (public/). Updated December 11, 2026: A2P campaign approved and the messaging number shows Registered in Twilio (PRIORITY F7 / integrations.md). App text send still waits on Stage 8+." },
      { n: "1", title: "Personnel details: phone, email, names, IDs, EMS license", status: "Done",
        problem: "The User table has only username, role, and password. Settings > Profile shows a made-up email and phone that are never saved.",
        why: "Email and text alerts need a real, confirmed address for each person. The operator already decided (2026-11-29) that person fields live in Personnel Management > Users.",
        fix: "As built (December 6, commits f6e3c11, 738c931, c532058 on feature/demo-modules): new PersonnelDetails table (userId unique, firstName, lastName, personnelId, email, phone in E.164, phoneVerifiedAt, emsLevel, emsLicenseNumber, emsLicenseExpiresOn, detailsJson). Migration 20261202100000_add_personnel_details. Routes: GET /api/personnel (users.manage sees everything; ems.manage sees names and EMS fields only), GET/PATCH /api/personnel/me (own name, email, phone only), PATCH /api/personnel/:userId (users.manage), PATCH /api/personnel/:userId/ems (ems.manage), POST /api/personnel/import (users.manage, up to 500 rows). The audit log records which fields changed, never the values. Changing a phone clears its confirmation. No backfill script: first and last name are split from the full name when read and stored the next time someone saves. The full name stays the name the schedule and Kelly rotations use. The user form's First and Last Name fill it, so renames still go through the existing rename code. Personnel Management > Users: First/Last Name, Personnel ID, Email, Mobile Phone, EMS level, license number and expiration in the user form; Email and Mobile Phone columns; Upload CSV (template, preview, update existing, send new rows to Multi-Add). CSV import never renames an existing account. Settings > Profile saves real first/last name, email and mobile phone. EMS Settings > Crew Roster has a Department members table that edits the same EMS fields; charts fill the crew level from it (names and levels only, never license numbers).",
        files: ["prisma/schema.prisma", "prisma/migrations/20261202100000_add_personnel_details/", "server/modules/personnel.mjs + personnel.test.mjs (new) + registerModuleRoutes.mjs", "server/modules/ems.mjs (memberLevels)", "server/auth/permissions.mjs (route lines)", "src/api/personnel.ts (new)", "src/pages/personnel/PersonnelDetailsFields.tsx, PersonnelCsvImport.tsx, personnelForm.ts (new)", "src/App.tsx — DepartmentDetailsPage mode=personnelManagement, ProfileManagementPage", "src/pages/ems/EmsSettingsPage.tsx, EmsFields.tsx, src/api/ems.ts"],
        who: "Agent; operator applies the migration to staging Neon after a backup, then the agent merges into staging.",
        agent: "Claude Opus for schema, routes, backfill. Composer for the CSV upload and form UI.",
        done: "Done December 6, 2026. Built and tested locally (fresh Postgres, migration applied, API and browser checks). Operator applied the migration to staging Neon (SQL Editor, after a backup branch); merged into staging at d252a63. Click check round 1 found a rename bug (older than Stage 1), an empty Audit Logs page for accounts, and layout items; all fixed and merged (commits 0e29075, 8231fdc, no migration). Re-check passed and the Kenny Baier repair flow completed on staging." },
    ],
  },
  {
    id: "access", name: "Access — groups, sectioned permissions, Edit Access mode, settings gears",
    summary: "Keep each permission's lowest role as the base, add Allow/Deny for groups and people, organize the Access page by section, and let a superadmin grant access right on the screen.",
    steps: [
      { n: "2", title: "Access foundation on the server (riskiest stage)", status: "Done",
        problem: "Every permission check compares a role against one minimum role. There is no way to grant a group or a single person.",
        why: "Groups need to carry admin powers for certain areas (for example the Maintenance group managing maintenance).",
        fix: "Built and merged (December 6): new server/auth/accessCatalog.mjs with existing permission keys and metadata; new server/auth/access.mjs with resolveAccess() cached on request.access and hasPermission(). Precedence is superadmin → person deny → person allow → group deny → group allow → role minimum. Permission middleware and module permission checks now use hasPermission (neris-proxy.mjs, moduleHelpers.mjs, policies.mjs, ems.mjs, dashboard.mjs, personnel.mjs). Added routes GET /api/access/catalog, GET /api/access/grants, PUT /api/access/grants and updated GET /api/permissions to return effective grants + canEditAccess. Added migration 20261203100000_add_groups_access (Group, GroupMember, AccessGrant) and schema models. Added server/auth/access.test.mjs snapshot + precedence + tenant-isolation tests and wired it into npm test. Client roleFromServer now preserves subadmin and admin-only checks treat subadmin as non-admin.",
        files: ["server/auth/accessCatalog.mjs (new)", "server/auth/access.mjs (new)", "server/auth/access.test.mjs (new, add to npm test list)", "server/auth/permissions.mjs", "server/neris-proxy.mjs (permission middleware + access routes)", "server/modules/moduleHelpers.mjs, policies.mjs, ems.mjs, dashboard.mjs, personnel.mjs", "prisma/schema.prisma + migration 20261203100000_add_groups_access", "src/App.tsx roleFromServer/admin-only checks", "src/appData.ts UserRole subadmin"],
        who: "Agent; operator applies the migration and runs the E2 click check.",
        agent: "Claude Opus (authorization — mistakes lock people out or open data).",
        done: "Done December 6, 2026. Operator applied migration 20261203100000_add_groups_access in Neon SQL Editor, PR #54 merged into staging/staging-checks, and staging checks passed (superadmin permissions payload and new access endpoints available)." },
      { n: "3", title: "Manage Groups page", status: "Done",
        problem: "Admin Functions > Manage Groups is a placeholder (isBuilt: false).",
        why: "Groups organize members, receive alerts, join conversations, and can carry permissions.",
        fix: "Built on feature/demo-modules (December 6) and merged to staging/staging-checks by PR #57 (December 7): real /admin-functions/manage-groups page with Members, Permissions and Notifications tabs. Members tab has person picker + Leader checkbox and enforces group-leader boundaries. Permissions tab sets group Allow/Deny/Inherit overrides by section. Notifications tab is read-only until Stage 7. Added server/modules/groups.mjs with tenant-scoped routes and leader safeguards: GET /api/groups (admin all), GET /api/groups/mine (leader-scoped), POST /api/groups, PATCH/DELETE /api/groups/:groupId, POST/DELETE /api/groups/:groupId/members, GET/PUT /api/groups/:groupId/permissions. Added no-privilege-escalation guard: leaders can only add/remove members for groups whose allowed permissions they already hold without that group's own grants.",
        files: ["src/appData.ts (Manage Groups isBuilt)", "src/App.tsx RouteResolver", "src/api/groups.ts (new)", "src/pages/groups/GroupsPage.tsx (new)", "server/modules/groups.mjs + groups.test.mjs (new)", "server/modules/registerModuleRoutes.mjs", "server/auth/accessCatalog.mjs + access.test.mjs", "server/auth/permissions.mjs route lines", "package.json test list"],
        who: "Agent.",
        agent: "Auto, Grok, or Sonnet for UI; Claude Opus reviews the leader rule.",
        done: "Merged to staging via PR #57 (commit 4dba6d5). Click check round 1 (December 7): Tim, a standard user and Leader of Maintenance, could not see Admin Functions, so he could not reach Manage Groups. Fixed in e99858d (UI only): non-admin group leaders now see Admin Functions with only Manage Groups. Merged as ca5ebcc (PR #58). Operator re-check passed December 7, 2026." },
      { n: "4", title: "Access page organized into sections", status: "Done",
        problem: "Admin Functions > Setup/Configuration > Access/Restrictions is one long list of 33 dropdowns.",
        why: "Admins need to find 'where do I grant access to edit maintenance records' quickly.",
        fix: "As built (December 7, commit 00b009a, UI only, no schema/migration/server/auth change): src/access/AccessSettingsPage.tsx has a section list with search on the left (chips when the column is narrow) and collapsible section cards. Each row shows the label, a kind chip, help text, Builds on / Default hints, the role-minimum dropdown, and a 'Groups / People (n)' link that opens AccessGrantDrawer. Group overrides save through PUT /api/groups/:id/permissions (only what you hold); person overrides save through PUT /api/access/grants (superadmin only; admins see 'Groups (n)'). Recent account changes is a collapsible card. Help text lives in src/access/accessDescriptions.ts. RolePermissionsPanel.tsx is a thin wrapper.",
        files: ["src/RolePermissionsPanel.tsx", "src/access/AccessSettingsPage.tsx (new)", "src/access/AccessGrantDrawer.tsx (new)", "src/access/accessDescriptions.ts (new)", "src/api/access.ts (new)", "src/App.css (access-* styles)"],
        who: "Agent.",
        agent: "Composer",
        done: "Two clicks: Apparatus & Maintenance → Maintenance Logs – Edit. Merged to staging as PR #59; operator said Stage 4 is complete (December 7)." },
      { n: "5", title: "Edit Access mode (department superadmins only)", status: "Done",
        problem: "Permissions can only be changed from the admin list, far from the button they control.",
        why: "A superadmin looking at Reporting > NERIS should be able to click the Fire Recovery button's lock and restrict it on the spot.",
        fix: "'Edit Access' toggle in the ShellLayout top bar (only when canEditAccess). New AccessGate component: normal mode hides children without the grant; edit mode outlines them and adds a lock badge that opens the drawer (role minimum, group overrides, person overrides, 'Who has access now' from GET /api/access/who). Page-level gate shows View and Edit rows. As built (December 7, no schema/migration/sign-in change): whoHasAccess() in server/auth/access.mjs uses the same precedence as resolveAccess (a test checks they agree for every person) and GET /api/access/who?permission= is superadmin only and tenant-scoped. AccessEditProvider wraps the shell; EditAccessToggle sits in the top bar; AccessGate and AccessPageBar live in src/access/AccessGate.tsx. The drawer has an editable role minimum in edit mode and 'Who has access now' for superadmins. First gates: Fire Recovery buttons (billing.view), Not sent / Preview & Send / Update billing status (billing.submit), page bar on the Fire Recovery page. Same batch: grant and group-permission changes write AccountAuditLog rows; maintenance.manage now covers the Parts Log and preventive maintenance logging (server enforced); User Type moved to Personnel Management, which now has the Setup/Configuration side bar layout.",
        files: ["src/App.tsx ShellLayout top bar", "src/access/AccessGate.tsx (new)", "src/access/AccessEditProvider.tsx (new)", "src/access/accessEditContext.ts (new)", "src/access/AccessGrantDrawer.tsx", "server/auth/access.mjs + access.test.mjs", "server/neris-proxy.mjs (GET /api/access/who, grant audit)", "server/modules/groups.mjs (group permission audit)"],
        who: "Agent.",
        agent: "Claude Opus or Sonnet",
        done: "Superadmin denies Tim on the Fire Recovery button. Tim no longer sees it and the server refuses the action. Passed in a mocked browser run (lint, build, npm test 178/180); operator staging click check next." },
      { n: "6", title: "Gate every page, menu item, and key button", status: "Done",
        problem: "Menus and pages use adminOnly and a few scattered grant checks.",
        why: "Edit Access only works where an AccessGate exists. Granted admin pages must open for non-admins.",
        fix: "accessKey on each NavSubmenu; getVisibleMenus and isPathAdminOnly use page.<id>.view; RouteResolver sends blocked people to /access-denied. Wrap existing checks in NerisReportFormPage, FireRecovery*, maintenance, checklists, policies, prevention, ems, maps, displays, dashboard, PersonnelSchedulePage. Checklist file docs/plans/access-gates-checklist.md. scripts/check-access-keys.mjs fails on unknown keys (added to npm test).",
        files: ["src/appData.ts", "src/App.tsx RouteResolver", "src/pages/** (about 25 files)", "docs/plans/access-gates-checklist.md (new)", "scripts/check-access-keys.mjs (new)"],
        who: "Agent.",
        agent: "Composer (mechanical, many files)",
        done: "Built December 7, 2026 and pushed straight to staging. As built: 48 page.<id>.view keys (Incidents uses incidents.view) with defaults equal to the old admin-only flags (access.test.mjs checks every page); accessKey/editKey on each NavSubmenu; getVisibleMenus, getDisplayCardOptions, canOpenSubmenu, canOpenPath drive the sidebar, menu cards and page guard (/access-denied, 'Checking access...' while grants load); Edit Access locks on every sidebar item, a View/Edit bar on every menu page, and locks on key buttons (docs/plans/access-gates-checklist.md); scripts/check-access-keys.mjs runs first in npm test. View keys are browser-side only; saves stay enforced by module keys on the server (GET mapping is Later). Operator click check passed on staging December 7, 2026." },
      { n: "6b", title: "Settings gear on every module page and sidebar menu", status: "Done",
        problem: "Module settings live in Admin Functions, far from the module. Only the Schedule page has a gear today (on staging, commit f3c5c66, class personnel-schedule-settings-button).",
        why: "Admins and anyone granted a module's settings can edit them right where they work.",
        fix: "Shared ModuleSettingsGear (same look as the Schedule gear) wrapped in AccessGate feature=settings.<module>; ModuleSettingsDrawer shows the module's existing settings screens or links to the full page; moduleSettingsMap.ts maps each module. Sidebar main-menu heading shows a gear on hover. Each settings.<module> key inherits its manage key, so default access does not change. After Stage 7 each drawer gets an 'Alerts' tab. Server checks are unchanged.",
        files: ["src/access/ModuleSettingsGear.tsx (new)", "src/access/ModuleSettingsDrawer.tsx (new)", "src/access/moduleSettingsMap.ts (new)", "src/App.tsx ShellLayout sidebar", "module pages listed in the Module map tab"],
        who: "Agent.",
        agent: "Composer for the map and wiring; Sonnet or Opus for the drawer.",
        done: "Built December 7, 2026, pushed straight to staging, and the operator confirmed every click check the same night. As built: no new settings.<module> keys. A new key would not let anyone save, because the server checks the manage keys, so each gear follows the manage key the Module map tab already lists (no server or auth change). Gear sits after the page name in the top bar (one place in ShellLayout, not on each page) and on hover on sidebar menu headings. A link shows only if the person holds its key and may open its page; one link goes straight there, more open a drawer (Edit Access mode always opens the drawer, with locks). useTabParam lets ?tab= switch tabs on Maintenance, Checklists, Fire Prevention Inspections and Policy Builder. src/access/moduleSettingsMap.test.ts checks pages, links and admin-only defaults; check-access-keys covers map keys. Done when: a non-admin granted maintenance.manage opens Types/Vendors from the Maintenance Logs gear and still cannot open Admin Functions pages." },
    ],
  },
  {
    id: "notify", name: "Notifications — bell, email, text, and automatic alerts",
    summary: "Admins turn an alert on for groups; each member picks in-app, email, and text in Settings > Notifications. Sending happens in the background so saves never slow down or fail.",
    steps: [
      { n: "7", title: "Notifications core (in-app and email)", status: "Done",
        problem: "Nothing in the app sends email or keeps per-person alerts.",
        why: "Example: an admin turns on 'New Maintenance' for the Maintenance group, so Tim sees it in his settings and checks Email.",
        fix: "As built Dec 7 night: migration renamed 20261207220000_add_notifications so it sorts after the latest deployed migration. Maintenance alerts are live (new, Out of Service, completed, assigned); the other events in the list below arrive with their own modules. Text is shown but disabled until Stage 8; MESSAGING_MODE defaults to log. Admin page: Admin Functions > Notifications. Planned: Migration 20261204100000_add_notifications (NotificationRule, NotificationRuleTarget, NotificationPreference, NotificationSettings, Notification, OutboundMessage). server/notifications/events.mjs (event list), dispatch.mjs notifyEvent() called after the save commits, inside try/catch, recipients = rule groups + direct people minus the actor. outboxWorker.mjs every 15 s with FOR UPDATE SKIP LOCKED, 3 tries. emailProvider.mjs calls Resend with fetch. MESSAGING_MODE=log only records. Bell in the top bar (60 s refresh). New page Settings > Notifications (/settings/notifications): only alerts the person can receive, In-app/Email/Text checkboxes, 'Not a replacement for dispatch paging'. New admin module Notifications (rules per event, target groups, allow during quiet hours).",
        files: ["prisma/schema.prisma + migration", "server/notifications/*.mjs (new) + tests", "server/modules/notifications.mjs (new)", "server/neris-proxy.mjs (start worker next to app.listen)", "src/App.tsx ShellLayout bell, top-bar menu link", "src/pages/notifications/NotificationRulesPage.tsx, NotificationSettingsPage.tsx (new)"],
        who: "Agent; operator applies the migration.",
        agent: "Claude Opus for dispatcher, worker, outbox. Composer for bell and pages.",
        done: "Tim sees 'New Maintenance' with In-app and Email checked by default; log mode shows the email in the outbox." },
      { n: "8", title: "Text messages, phone confirmation, quiet hours, monthly limit", status: "Done",
        problem: "No texting, no confirmed phones, no cost control.",
        why: "Carrier rules require consent; Fire Ultimate pays per text.",
        fix: "As built Dec 9 (operator approved schema + admin route; migration renamed 20261209100000_add_messaging_settings so it sorts after 20261207220000): adds TenantMessagingSettings (smsFromNumber, monthlyTextLimit default 500, limitWarnedMonth), PhoneVerification (bcrypt hash, 10 min, 5 tries, one row per person) and PersonnelDetails.smsDisabledAt. Text count = sms outbox rows sent/logged this UTC month. Env vars for live: MESSAGING_MODE=live, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID. In log mode the confirmation code is printed in the server log. Original plan: Migration 20261205100000_add_messaging_settings (TenantMessagingSettings, PhoneVerification). Profile 'Send code' texts a 6-digit code (bcrypt hash stored, 10 min, 5 tries); changing the phone clears confirmation. smsProvider.mjs sends from the department's own number through the Messaging Service. Monthly limit per department (platform admin-key route PUT /api/admin/tenants/:slug/messaging sets number and limit); at the limit texts are skipped and admins get one warning a month. Error 21610 turns texting off for that person. Quiet hours (24-hour, America/Chicago): email and text wait until quiet hours end unless the event is urgent or the rule allows it. Admin page shows 'Texts this month: 132 / 500'.",
        files: ["prisma/schema.prisma + migration", "server/notifications/smsProvider.mjs, phoneVerify.mjs (new)", "server/notifications/outboxWorker.mjs", "platform admin route in server/neris-proxy.mjs", "Settings > Profile and Settings > Notifications pages"],
        who: "Agent; operator tests with one phone in live mode.",
        agent: "Claude Opus",
        done: "Tim confirms his phone, checks Text, and gets a text from the department number when a record is created; during quiet hours it waits." },
      { n: "9", title: "Automatic alert hooks", status: "Done",
        problem: "Module saves do not announce anything.",
        why: "These are the alerts the operator picked for the first release.",
        fix: "As built Dec 9 (no schema change): server/notifications/moduleAlerts.mjs holds the hooks, all after the save, in try/catch, tenant-scoped. Inspections alert on submit with failed items (draft to submit counts once). Checklists alert when a submission is Flagged. Policies alert only people newly assigned (everyone = this department's sign-in accounts); policy.assigned, trade.requested and trade.decided reach only the named person and start on. Incidents alert (urgent) from POST /api/incidents and both CAD create paths (KANCOMM and generic), create only. Trades use middleware before the two trade routes that watches successful answers (request to counterpart; accepted into admin approval to approvers; final answer to requester). PM due: pmDueScan.mjs runs hourly from the outbox worker for date-based schedules due within 7 days or overdue, once per schedule per due date (remembered by the alert link, so no new table). Original plan: Each hook calls notifyEvent after a successful save, with one test each. See the 'Alert events' tab for every event and its exact code location.",
        files: ["server/modules/maintenance.mjs", "server/modules/inspections.mjs", "server/modules/checklists.mjs", "server/modules/policies.mjs", "server/neris-proxy.mjs (incidents, CAD automation, trades)", "server/notifications/outboxWorker.mjs (hourly PM scan)"],
        who: "Agent.",
        agent: "Composer (exact line references, repetitive)",
        done: "Each event produces a bell alert for the right people on staging." },
    ],
  },
  {
    id: "messaging", name: "Messaging and release",
    summary: "Full group conversations in the Messaging menu, then the staging check list and the production order.",
    steps: [
      { n: "10", title: "Group conversations", status: "Done",
        problem: "Messaging > View/Create Messages are placeholders.",
        why: "Members need to message a whole group, and everyone sees the replies.",
        fix: "Built Dec 11 (waiting for staging migration + click check). Migration renamed 20261211180000_add_conversations so it sorts after the Dec 9-11 migrations; same approved tables, additive only. A conversation goes to groups OR people (not both): group conversations = live group members + the starter (participant rows are read markers only); people conversations = participant rows. Routes /api/messages/* check page.viewMessages.view / page.createMessage.view in the route; messages.send.group (new key, subadmin) gates picking groups. message.new is live and goes only to conversation members (sender excluded), link /messaging/view-messages?conversation=<id>. Unread badge on View Messages + 'Unread Messages' dashboard widget (add it from the widget list) share one 30 s poll. Original plan: Migration 20261206100000_add_conversations (Conversation, ConversationGroup, ConversationParticipant, ConversationMessage). Group conversations follow live membership. Routes in server/modules/messages.mjs; picking groups needs messages.send.group (default subadmin); anyone can message individual people. Inbox + thread page, New Message dialog, unread counts in the menu and the dashboard Unread Messages widget, 30 s refresh. Each message calls notifyEvent('message.new').",
        files: ["prisma/schema.prisma + migrations/20261211180000_add_conversations", "server/modules/messages.mjs + messages.test.mjs (new)", "server/auth/accessCatalog.mjs (messages.send.group), server/notifications/events.mjs (message.new live)", "src/pages/messaging/MessagesPage.tsx, NewMessageDialog.tsx, useUnreadMessages.ts, UnreadMessagesBadge.tsx, messagingUtils.ts (new)", "src/api/messages.ts (new), src/App.tsx (routes + badge), src/appData.ts (isBuilt)", "dashboard 'messages' widget (dashboard.mjs, widgetCatalog.ts, DashboardWidgets.tsx)"],
        who: "Agent.",
        agent: "Grok or Sonnet",
        done: "A subadmin starts a Maintenance group conversation, Tim replies, every member sees both." },
      { n: "11", title: "Release", status: "Done",
        problem: "Five migrations and two vendors must reach production in the right order.",
        why: "A wrong order breaks sign-in pages or texts real members by accident.",
        fix: "Done Dec 14: checklist sections C–F. Production Neon has conversations; main merge bfa9a46 (PR #75); production smoke passed on cifpdil. Production Render: MESSAGING_MODE=log only — no RESEND_API_KEY, EMAIL_FROM, or TWILIO_* vars (copy from staging before G live send).",
        files: ["docs/procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md (new)", "docs/data_model.md", "docs/system_architecture.md", "docs/integrations.md", "handoff notes", "docs/plans/canvases/groups-permissions-messaging-plan.canvas.tsx"],
        who: "Agent and operator.",
        agent: "Auto",
        done: "Production runs the features with at least one department live." },
      { n: "G", title: "One live department (cifpdil) — Resend + Twilio", status: "Done",
        problem: "Production still has MESSAGING_MODE=log and no Resend/Twilio env vars, so email and text never leave the outbox.",
        why: "cifpdil is the first live department; the Groups plan is not finished until one controlled live send works.",
        fix: "Done December 15, 2026 (operator): Resend/Twilio vars were not on staging either — created/copied from Resend + Twilio dashboards onto production Render. cifpdil smsFromNumber + monthlyTextLimit=500 set in production Neon (TenantMessagingSettings). MESSAGING_MODE=live. Profile Send code received on the test phone at https://cifpdil.fireultimate.app. Left live. No schema/migration/auth.",
        files: ["docs/procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md §G", "docs/integrations.md", "Render production Environment", "production Neon TenantMessagingSettings", "https://cifpdil.fireultimate.app Settings > Profile"],
        who: "Operator (Render + Neon + live smoke); agent (docs/canvas).",
        agent: "Auto",
        done: "Done December 15, 2026. cifpdil live; Send code text confirmed; production left on MESSAGING_MODE=live." },
      { n: "12", title: "Maintenance assignedTo stores a user id (not only a name)", status: "Done",
        problem: "Maintenance 'Assigned to' is free-text in detailsJson.assignedTo. The maintenance.assigned alert matches that string to a person's display name, so renames, typos, and two people with the same name miss or mis-route the alert.",
        why: "Operator chose this on December 16, 2026. Stages 13–14 (roles / Access user types) follow after this.",
        fix: "Approved December 16, 2026: nullable MaintenanceRecord.assignedUserId (SetNull if the person is deleted), display name stays in detailsJson.assignedTo, unique-name backfill, Assigned To picker lists sign-in accounts only. Code is built on feature/demo-modules. Alert matches assignedUserId. Old rows whose name is shared stay name-only and do not notify both people. Operator applied migration 20261216180000_add_maintenance_assigned_user_id on staging Neon (December 17). Merged to staging/staging-checks. Next: click check on kankakee. Production migration waits for a written OK.",
        files: ["prisma/schema.prisma + migrations/20261216180000_add_maintenance_assigned_user_id", "server/modules/maintenance.mjs", "server/notifications/maintenanceAlerts.mjs + maintenanceAlerts.test.mjs", "src/pages/maintenance/MaintenanceRecordForm.tsx, MaintenancePage.tsx", "src/api/maintenance.ts", "server/modules/maintenance.test.mjs"],
        who: "Agent built the code. Operator applied the staging migration December 17; agent merged to staging. Production migration waits for a later written OK.",
        agent: "Auto (Composer)",
        done: "Done December 17, 2026. Staging migration applied, merged to staging/staging-checks, kankakee click checks passed (picker stores the user id, a rename keeps the assignment and sends no new alert, only the assigned person is alerted). Production migration 20261216180000_add_maintenance_assigned_user_id still needs a written OK." },
      { n: "13", title: "Department-defined extra roles (User Types as real roles)", status: "Next",
        problem: "Personnel Management > User Types lets departments name types (Captain, etc.), but Access still only uses Superadmin / Admin / Subadmin / User as role minimums. Custom types are mostly labels.",
        why: "Operator brought this back after Stage 12 (December 16). User Types live in Admin Functions > Personnel Management and should mean something in Access.",
        fix: "Design how custom User Types become permission-bearing (or map onto Access role choices) without breaking Groups Allow/Deny or lockouts. Likely needs auth/catalog changes — explicit approval before coding. Coordinate with Stage 14 so Access dropdowns and role defaults stay consistent.",
        files: ["Personnel User Types UI/API", "server/auth/accessCatalog.mjs + access.mjs", "Access Settings role-minimum UI", "tests for defaults + no lockout"],
        who: "Agent after operator approves the role model; careful auth review.",
        agent: "Claude Opus (authorization)",
        done: "A department User Type can be used as an Access role-minimum (or equivalent) without locking out superadmins; Groups overrides still work." },
      { n: "14", title: "Custom user types appear in Access role dropdowns", status: "New",
        problem: "Access/Restrictions role-minimum dropdowns only list Superadmin, Admin, Subadmin, User — not department User Types from Personnel Management.",
        why: "Pairs with Stage 13. Completes the Personnel Management → Access loop the operator wants after Stage 12.",
        fix: "Wire Access UI (and server validation) to the same User Types list once Stage 13 defines how they bear permissions. No orphan labels in Access that the server ignores.",
        files: ["src/access/AccessSettingsPage.tsx / AccessGrantDrawer", "accessCatalog / permissions role lists", "tests"],
        who: "Agent after Stage 13 model is approved.",
        agent: "Sonnet or Opus",
        done: "Access role-minimum choices include department User Types that Stage 13 made real; saving one is enforced on the server." },
    ],
  },
];

const events: string[][] = [
  ["maintenance.created", "New maintenance record", "maintenance.mjs POST /api/maintenance/records, after the record is created (about line 563)", "Rule groups"],
  ["maintenance.outOfService", "Apparatus or equipment Out of Service (urgent)", "maintenance.mjs POST and PATCH when outOfService turns on", "Rule groups"],
  ["maintenance.completed", "Maintenance completed", "maintenance.mjs PATCH when status becomes Completed", "Record creator + rule groups"],
  ["maintenance.assigned", "Maintenance assigned to me", "maintenance.mjs POST/PATCH when assignedUserId changes (legacy name-only rows notify only if the name matches exactly one person)", "Assigned person"],
  ["maintenance.pmDue", "PM due within 7 days or overdue", "Hourly scan in outboxWorker over PmSchedule.nextDueAt; once per schedule per due date", "Rule groups"],
  ["inspection.deficiency", "Apparatus inspection with deficiencies", "inspections.mjs on submit with failed items", "Rule groups"],
  ["checklist.flagged", "Flagged checklist (EMS, TRT committees)", "checklists.mjs when a submission becomes Flagged", "Rule groups"],
  ["incident.created", "New incident or CAD dispatch (urgent)", "neris-proxy.mjs POST /api/incidents and cadIngestApplyIncidentAutomation (create only)", "Rule groups"],
  ["trade.requested / decided / needsApproval", "Trades", "neris-proxy.mjs /api/trades routes", "Counterpart / requester / rule groups"],
  ["policy.assigned", "New policy or DTB assigned to me", "policies.mjs on publish or assign", "Assigned people"],
  ["message.new", "New group message", "messages.mjs on each new message", "Conversation members"],
];

const moduleMap: string[][] = [
  ["Apparatus > Maintenance Logs / Equipment Maintenance", "Types, Vendors, PM Schedules (MaintenanceSetupTabs.tsx, MaintenancePmTab.tsx)", "maintenance.manage"],
  ["Apparatus > Inspections", "Later: no template editor on screen yet, so no gear", "maintenance.manage"],
  ["File Center > Checklists", "Templates, Assignments, Kits (ChecklistsPage.tsx manageOnly tabs)", "inventory.manage"],
  ["Reporting > NERIS", "Link: Admin Functions > NERIS Reporting and NERIS Configuration", "neris.settings"],
  ["Reporting > EMS", "EmsSettingsPage (/reporting/ems/settings)", "ems.manage"],
  ["Personnel > Schedule and Trades", "Link: Schedule Settings (gear already exists on staging)", "settings.department"],
  ["Incidents / Mapping > Incidents", "Links: Incidents Setup, Dispatch Parsing Settings", "settings.department, cad.rules"],
  ["Fire Recovery screens (under Reporting > NERIS)", "Link: Setup/Configuration > Fire Recovery (in the NERIS gear)", "billing.settings"],
  ["Map View / Map Markers", "Links: Map Markers, Hydrants", "maps.manage"],
  ["Displays", "Later: no module page outside Admin Functions > Displays", "displays.manage"],
  ["Policies (all Policies pages)", "Policy Builder tabs: Chapters, Templates, Random Rules", "policies.manage"],
  ["Fire Prevention > Inspections", "Templates and Settings tabs (prevention/InspectionsPage.tsx)", "prevention.manage"],
  ["Messaging", "Manage Groups now; notification settings after Stage 7", "groups.manage (notifications.manage after Stage 7)"],
];

const tables: string[][] = [
  ["20261202100000_add_personnel_details", "PersonnelDetails", "Stage 1"],
  ["20261203100000_add_groups_access", "Group, GroupMember, AccessGrant", "Stage 2"],
  ["20261207220000_add_notifications", "NotificationRule, NotificationRuleTarget, NotificationPreference, NotificationSettings, Notification, OutboundMessage", "Stage 7"],
  ["20261209100000_add_messaging_settings", "TenantMessagingSettings, PhoneVerification", "Stage 8"],
  ["20261211180000_add_conversations", "Conversation, ConversationGroup, ConversationParticipant, ConversationMessage", "Stage 10"],
];

const decided: string[][] = [
  ["2026-11-30", "Permissions", "Role minimum stays the base; Allow/Deny overrides for groups and people; person beats group; group Deny beats group Allow; superadmin always allowed."],
  ["2026-11-30", "Permissions", "Restricted buttons, tabs, and menu items are hidden. A blocked page says 'You do not have access'."],
  ["2026-11-30", "Permissions", "Each page has View and Edit levels plus single button or feature keys."],
  ["2026-11-30", "Permissions", "Granted Admin Functions pages open to non-admins (only the ones granted)."],
  ["2026-11-30", "Permissions", "Edit Access mode is for each department's own superadmins. Admins and up can set group permissions they hold themselves."],
  ["2026-12-05", "Groups", "Only admins create, rename, delete, and set permissions on groups. Group Leaders only add and remove members."],
  ["2026-12-05", "Settings", "Gear icon on each module page and sidebar menu opens that module's settings, for people with that settings permission."],
  ["2026-11-30", "Messaging", "Full group conversations (everyone sees replies). Group sends need messages.send.group (default subadmin)."],
  ["2026-11-30", "Alerts", "First release: maintenance new / Out of Service / completed or assigned, PM due, inspection deficiency, flagged checklist, new incident or CAD, trades, policy assigned, group message."],
  ["2026-11-30", "Alerts", "Default for members of a targeted group: in-app and email on, text off until opted in with a confirmed phone."],
  ["2026-11-30", "Vendors", "One Fire Ultimate Twilio account with a number per department; monthly text limit per department; email through Resend."],
  ["2026-11-30", "Personnel", "Full Personnel details table approved."],
  ["2026-11-30", "Alerts", "Quiet hours in version 1; urgent alerts can break through."],
  ["2026-12-05", "Branch", "Work on feature/demo-modules and merge each finished stage into staging/staging-checks for staging tests."],
  ["2026-12-07", "Maintenance", "New status Scheduled counts as open, needs a Due Date, sorts to the top of the table and the dashboard widget, and has its own count."],
  ["2026-12-07", "Maintenance", "Readings, location, performed by, and labor hours (On Shift / Overtime / Comp Time) show only when the status is Completed; labor hours feed Analytics > Cost and Downtime."],
  ["2026-12-07", "Audit", "Admins and below no longer see account audit rows where a superadmin is the actor or the target."],
  ["2026-12-07", "Delivery", "Agents merge finished, verified work into staging/staging-checks and push it themselves; no PR unless the operator asks."],
  ["2026-12-07", "Maintenance", "Performed By defaults to the signed-in member when the work is done by personnel; '+ Add Vendor' and '+ Add Part' show whenever the typed name is not an exact match."],
  ["2026-12-07", "Access", "Stage 6: page View keys default to the old admin-only flags and are checked in the browser; saving stays enforced by module keys on the server."],
  ["2026-12-07", "Access", "Stage 6 click check passed. Access/Restrictions moves from Setup/Configuration to Personnel Management (side bar: Users, User Type, Access/Restrictions); the old address redirects."],
  ["2026-12-07", "Settings", "Stage 6b gears follow each module's existing manage key; no separate settings.<module> keys for now, so no server change. Operator confirmed the click check the same night."],
  ["2026-12-07", "Maintenance", "'+ Add Vendor' also shows in the Add Part dialog's Vendor search (from a ticket and from the Parts Log), for people with maintenance.manage."],
  ["2026-11-30", "Plan choice", "A Group Leader cannot add members to a group whose permissions the Leader lacks."],
  ["2026-12-07", "Groups", "Group Leaders may mark other members as Leader. Stage 3 click check passed on staging."],
  ["2026-12-07", "Maintenance", "'Manage maintenance records, types, vendors, parts and preventive maintenance' covers the Parts Log and logging PM (Log Oil Change, PM Work Order, PM tasks on a ticket). Using parts on your own ticket stays with submit."],
  ["2026-12-07", "Personnel", "User Types move from Access/Restrictions to Personnel Management, which uses the Setup/Configuration side bar layout."],
  ["2026-12-07", "Access", "Operator approved writing grant and group-permission changes to AccountAuditLog (small server change to the access routes)."],
  ["2026-12-06", "Personnel", "No name backfill script: first/last name are split from the full name when read and saved the next time someone saves. The full name stays the source of truth for the schedule."],
  ["2026-12-06", "Personnel", "CSV upload fills only filled cells and never renames an existing account; new people go through Multi-Add."],
  ["2026-12-06", "Personnel", "EMS charts get member names and levels only; license numbers go to users.manage or ems.manage."],
  ["2026-12-06", "Personnel", "A display-name change renames the person in Schedule Settings, Kelly rotations and every saved schedule day (all dates), unless another account already has that name."],
  ["2026-12-06", "Personnel", "CSV rows whose Username and name point to different people are skipped as 'Fix needed'; a name shared by two accounts needs the Username."],
  ["2026-12-06", "Branch", "Operator approved syncing the branches; staging and feature/demo-modules both matched at 6522f91 before Stage 1."],
  ["2026-12-06", "EMS", "Agency custom fields and crew-from-schedule are equal priority and can be built in the same wave."],
  ["2026-12-06", "PR #51", "Close PR #51. (Its branch was already deleted; legal pages are already in staging and on fireultimatehq.com.)"],
  ["2026-12-06", "Access", "Stage 2 foundation merged and validated on staging: catalog/resolver/routes/migration/test, migration 20261203100000_add_groups_access applied in staging Neon, and PR #54 merged to staging/staging-checks."],
  ["2026-12-05", "Texting", "Twilio brand is Wichtner Enterprises, LLC, doing business as Fire Ultimate. Business website fireultimatehq.com (website/ folder on Cloudflare Pages) hosts the Privacy Policy, Terms & Conditions, and text alert sign-up page. Stage 8 must use the exact consent text and HELP/STOP/START replies on sms-opt-in.html."],
  ["2026-12-11", "Texting", "Twilio A2P 10DLC campaign is approved and the messaging number shows Registered. Carrier registration is ready; app send code still waits on Stage 8+ and operator go-ahead (PRIORITY F7)."],
  ["2026-11-30", "Plan choice", "Group conversations follow live membership. Staging stays in MESSAGING_MODE=log. Twilio webhooks are Later (no new public routes)."],
  ["2026-12-08", "Alerts", "Enabling an alert for a group or person starts that member with In-app, Email and Text on; each person can switch channels off. Person Disabled removes them from the rule (group enable still covers other members)."],
  ["2026-12-08", "Notifications UI", "Admin Notifications matches Access/Restrictions: side nav by area, Groups/People drawer with Enabled/Disabled."],  ["2026-12-10", "Stage 10 schema", "Operator approved the add_conversations schema: Conversation, ConversationGroup, ConversationParticipant (lastReadAt), ConversationMessage, all tenant-scoped. Stage 10 moved to the next session; Kelly Rotation redesign (kelly-vacation-plan) went first."],
  ["2026-12-11", "Stage 10 sequencing", "All Kelly items in kelly-vacation-plan (including 3.5 polish and 3.6 Admin Manual Trade Entry) will be completed before continuing with Stage 10."],
  ["2026-12-11", "Stage 10 migration name", "Renamed to 20261211180000_add_conversations (same approved tables) so it sorts after migrations already on staging."],
  ["2026-12-11", "Stage 10 recipients", "A new message goes to groups or to people, not both (the approved schema has no way to tell a named person from a group member's read marker). Group conversations follow live membership plus the starter."],
  ["2026-12-14", "Stage 10 session close", "Merged to staging/staging-checks. Next = confirm migrate deploy + operator click check on kankakee. Staging branch rename docs use staging/staging-checks."],
  ["2026-12-14", "Stage 10 migration", "Operator applied 20261211180000_add_conversations on staging Neon. Next = click check on kankakee."],
  ["2026-12-14", "message.new channels", "Keep defaulting message.new to all channels (bell, email, text). People can still turn channels off in Settings > Notifications."],
  ["2026-12-14", "Conversation recipients", "No groups + named people in one conversation. Stay groups-or-people only (parked: mixing them)."],
  ["2026-12-14", "Stage 11 started", "Release checklist at docs/procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md. Next = staging smoke (section C), then production only with written OK."],
  ["2026-12-14", "Stage 11 section C", "Operator confirmed kankakee staging smoke complete. Next = production D–E (backup/migrate/env), then written OK for merge (F)."],
  ["2026-12-14", "Stage 11 section D", "Production Neon: applied 20261211180000_add_conversations. Next = E (MESSAGING_MODE=log) then written OK for F."],
  ["2026-12-14", "Stage 11 section E", "Production Render: MESSAGING_MODE=log is set. RESEND_API_KEY, EMAIL_FROM, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_MESSAGING_SERVICE_SID are NOT set on production (none exist). Live send waits on section G; copy from staging Render when ready."],
  ["2026-12-14", "Stage 11 section F", "Operator approved merge staging/staging-checks → main (this chat). Merged as bfa9a46 (PR #75)."],
  ["2026-12-14", "Stage 11 Done", "Production smoke passed on cifpdil. Features live in MESSAGING_MODE=log. Section G (copy Resend/Twilio vars, then live) was still parked."],
  ["2026-12-15", "Branch", "Never create or switch branches without explicit operator OK. Stay on the named feature branch; no PR unless asked. Do not invent cursor/ heads for tooling."],
  ["2026-12-15", "Canvas", "Live Groups plan link replaced: use canvas id 455fa742-ef44-4e50-a9a9-99185c4761a6 (old eb11eb44 failed to load after store conflict)."],
  ["2026-12-15", "Stage G", "First live department is cifpdil production. Copy Resend/Twilio vars from staging Render → production, then MESSAGING_MODE=live and one controlled send."],
  ["2026-12-15", "Stage G Done", "Operator set Resend/Twilio on production (from vendor dashboards; staging had none), Neon smsFromNumber for cifpdil, MESSAGING_MODE=live, Send code text confirmed. Left live. Groups plan stages 0–11 + G all Done."],
  ["2026-12-16", "Parked cleanup", "Moved to backlog: Twilio webhooks, SSE/WebSocket, attachments, mobile push, digests, group membership audit, mixed conversations. Next = Stage 12 assignedTo."],
  ["2026-12-16", "Stages 13–14 back", "Department-defined roles (8) and Access user-type dropdowns (11) brought back onto this plan after Stage 12. Separate settings.<module> keys (10) moved to backlog."],
  ["2026-12-17", "Stage 12 Done","Operator click checks passed on kankakee. Next = Stage 13 (needs written approval of the User Types → Access role model before any code)."],
  ["2026-12-17", "Stage 12 staging", "Operator applied migration 20261216180000_add_maintenance_assigned_user_id on staging Neon; code merged to staging/staging-checks. Next = kankakee click check."],
  ["2026-12-16", "Stage 12 schema", "Operator approved nullable MaintenanceRecord.assignedUserId, keep detailsJson.assignedTo as the display name, unique-name backfill, SetNull if the person is deleted, and a picker of sign-in accounts only."],
  ["2026-12-15", "Staging messaging env", "Operator added RESEND_* / TWILIO_* on staging Render; MESSAGING_MODE stays log."],
];

const stillOpen: string[][] = [
  ["Production migration 20261216180000_add_maintenance_assigned_user_id — needs written OK (backup Neon, apply, then main merge)", "Before next production release"],
  ["Stage 13 role model — how User Types bear permissions vs Groups overrides (auth OK required)", "Before Stage 13 build"],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card collapsible defaultOpen={s.status === "Next" || s.status === "Updated" || s.status === "New" || s.n === "12" || s.n === "13" || s.n === "14"}>
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next" || s.status === "Done"}>{s.status ? `Stage ${s.n} · ${s.status}` : `Stage ${s.n}`}</Pill>}>{s.title}</CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">The fix: </Text>{s.fix}</Text>
          <Text size="small" weight="semibold">Files</Text>
          <Stack gap={2}>{s.files.map((f) => <Text key={f} size="small" tone="secondary">{f}</Text>)}</Stack>
          <Divider />
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Best agent: </Text>{s.agent}</Text>
          </Row>
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

function StartHere() {
  return (
    <Stack gap={16}>
      <H2>What this plan builds</H2>
      <Grid columns={3} gap={14}>
        <Card>
          <CardHeader>Groups</CardHeader>
          <CardBody><Text size="small">Members are organized into groups such as Maintenance, EMS, or TRT. Groups receive alerts, hold conversations, and can carry admin powers for certain areas.</Text></CardBody>
        </Card>
        <Card>
          <CardHeader>Deeper permissions</CardHeader>
          <CardBody><Text size="small">A sectioned Access page for everyday changes, plus an Edit Access mode where a superadmin clicks a lock on any button or page and grants or restricts it for a group or a person.</Text></CardBody>
        </Card>
        <Card>
          <CardHeader>Alerts and messaging</CardHeader>
          <CardBody><Text size="small">An in-app bell, email through Resend, and texts from the department's own number. Each member picks in-app, email, or text per alert, with quiet hours.</Text></CardBody>
        </Card>
      </Grid>
      <H2>Read before every stage</H2>
      <Table
        headers={["Document", "Why"]}
        rows={[
          ["cursoragent-context.md, .cursor/project-context.md", "Project rules, 24-hour time, staging-only testing"],
          ["docs/agent-execution-contract.md §4.1 and §4.2", "Schema and auth need approval; person fields live in Personnel Management"],
          ["agent-handoffs/branches/feature--demo-modules/ACTIVE_CONTEXT.md", "Branch status and the newest session note"],
          ["docs/plans/operations-modules-plan.md §2 and §A4", "How routes, tenants, and permissions are wired"],
          ["docs/plans/demo-week-build-plan.md (about lines 175–185)", "Personnel field decisions"],
          ["docs/plans/TENANT_ROLES_AND_PERMISSIONS_PLAN.md", "Older role plan; this plan replaces its Phases B–D"],
        ]}
      />
      <H2>How the stages flow</H2>
      <Table
        headers={["Stages", "Area", "Main risk", "Best agent"]}
        rows={[
          ["0–1", "Setup and personnel details", "Full name stays the schedule's name, license privacy", "Opus + Composer"],
          ["2", "Access foundation", "Lockout or open data", "Opus"],
          ["3–6b", "Groups, Access page, Edit Access, gates, settings gears", "Missed gates", "Composer, Sonnet, Opus review"],
          ["7–9", "Notifications, texts, alert hooks", "Duplicate or surprise texts", "Opus + Composer"],
          ["10–11", "Group conversations, release", "Migration order", "Grok or Sonnet, then Auto"],
        ]}
      />
    </Stack>
  );
}

function Architecture() {
  return (
    <Stack gap={14}>
      <H2>How access is decided</H2>
      <Table
        headers={["Order", "Check", "Result"]}
        rows={[
          ["1", "The person is a superadmin", "Allowed (cannot be denied)"],
          ["2", "A Deny for this person", "Blocked"],
          ["3", "An Allow for this person", "Allowed"],
          ["4", "A Deny for any of the person's groups", "Blocked"],
          ["5", "An Allow for any of the person's groups", "Allowed"],
          ["6", "Otherwise", "Role compared with the permission's lowest role"],
        ]}
      />
      <Text size="small" tone="secondary">With no overrides, everyone keeps exactly today's access. A Stage 2 snapshot test enforces that.</Text>
      <H2>How an alert travels</H2>
      <Table
        headers={["Step", "What happens"]}
        rows={[
          ["1", "A module saves a record (for example a new maintenance record)."],
          ["2", "After the save commits, notifyEvent finds the rule's groups and direct people, minus the person who caused it."],
          ["3", "A bell alert (Notification row) is written for each person."],
          ["4", "Email and text rows go into the outbox based on each person's choices; quiet hours set a later send time."],
          ["5", "The background worker sends them every 15 seconds through Resend or Twilio, up to 3 tries, and respects the monthly text limit."],
        ]}
      />
      <H2>New tables (one migration per stage)</H2>
      <Table headers={["Migration", "Tables", "Stage"]} rows={tables} />
      <H2>Environment variables (Render and .env.server only)</H2>
      <Table
        headers={["Name", "Purpose", "Production (Dec 15, 2026 — Stage G Done)"]}
        rows={[
          ["MESSAGING_MODE", "log (record only) or live (actually send)", "live (cifpdil)"],
          ["RESEND_API_KEY", "Resend sending key", "Set (from Resend dashboard)"],
          ["EMAIL_FROM", "Sender, for example Fire Ultimate <alerts@fireultimate.app> (code reads EMAIL_FROM)", "Set"],
          ["TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN", "Fire Ultimate's Twilio account", "Set (from Twilio console)"],
          ["TWILIO_MESSAGING_SERVICE_SID", "Messaging Service holding every department number", "Set (from Twilio Messaging Service)"],
        ]}
      />
      <Callout tone="success" title="Stage G Done — cifpdil live">
        {"Production has Resend/Twilio vars and MESSAGING_MODE=live. cifpdil has smsFromNumber in TenantMessagingSettings. Profile Send code confirmed on the test phone."}
      </Callout>
    </Stack>
  );
}

function DecisionsTab() {
  return (
    <Stack gap={14}>
      <H2>Decided</H2>
      <Table headers={["Date", "Area", "Decision"]} rows={decided} striped />
      <H2>Still open</H2>
      <Table headers={["Question", "Ask by"]} rows={stillOpen} />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data safety rules (every stage)</H2>
      <Table
        headers={["Rule", "Why"]}
        rows={[
          ["Every query filters on request.tenant.id", "Groups, messages, and recipients never cross departments"],
          ["No phone, email, provider key, or code in DepartmentDetails.payloadJson", "Secrets and personal data stay in their own tables or env vars"],
          ["Each migration is shown first; operator backs up Neon, applies it to staging, then the code merges", "Code never runs against a missing table"],
          ["No change to sign-in or session code", "Permission work stays in permissions.mjs and access.mjs"],
          ["Default access equals today's access (snapshot test)", "No one gains or loses access by accident"],
          ["Superadmins cannot be denied; at least one superadmin always exists", "No lockout"],
          ["Every grant, membership, and rule change goes to AccountAuditLog", "Who changed what is always visible"],
          ["Staging stays in MESSAGING_MODE=log", "Real CIFPD members are never texted by accident"],
          ["A failed alert never breaks the save that caused it", "Alerts run after the save, inside try/catch"],
          ["The demo tenant is never reset; NERIS export and NerisDraft are untouched", "Existing project rules"],
          ["New test files are added to the npm test list in package.json", "The list does not pick up new files by itself"],
        ]}
      />
      <Callout tone="warning" title="Text alerts are not dispatch paging">
        {"The Settings > Notifications page states that texts from Fire Ultimate are a convenience and do not replace the department's dispatch paging system."}
      </Callout>
    </Stack>
  );
}

function Parked() {
  return (
    <Stack gap={12}>
      <H2>On this plan vs backlog (December 16, 2026)</H2>
      <Callout tone="info" title="Session close">
        {"Stage 12 Done. Next = Stage 13 (department roles / User Types) and Stage 14 (those types in Access dropdowns). Item 10 (separate settings keys) and other former Parked items live on the backlog plan."}
      </Callout>
      <Table
        headers={["Item", "Where"]}
        rows={[
          ["Maintenance assignedTo user id", "This plan — Stage 12 Done (December 17)"],
          ["Department-defined extra roles (User Types)", "This plan — Stage 13 Next"],
          ["Custom user types in Access dropdowns", "This plan — Stage 14 New"],
          ["Separate settings.<module> keys", "Backlog — Parked from other plans"],
          ["Twilio webhooks; SSE/WebSocket; attachments; push; digests; group membership audit; mixed conversations", "Backlog — Parked from other plans"],
        ]}
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Setup", "Access", "Notifications", "Messaging & release", "Alert events", "Module map", "How it works", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Messaging & release");
  const stageFor: Record<string, string> = { "Setup": "setup", "Access": "access", "Notifications": "notify", "Messaging & release": "messaging" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 17, 2026 (Chicago) · Stage 12 Done; Next = Stage 13 (approve role model first); live canvas id 455fa742</Text>
        <H1>Fire Ultimate — Groups, Permissions & Messaging</H1>
      </Stack>
      <Callout tone="warning" title="Next — Stage 13 (department User Types as roles)">
        {"Stages 0–12 and G Done. Next: Stage 13 department User Types as roles (needs your written approval of the role model; touches auth). Then Stage 14: those types in Access dropdowns. Production still needs the Stage 12 migration after a written OK. Separate settings keys and other parked items are on the backlog plan."}
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && <StartHere />}
      {st && (
        <Stack gap={10}>
          <H2>{st.name}</H2>
          <Text tone="secondary">{st.summary}</Text>
          {st.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Alert events" && (
        <Stack gap={10}>
          <H2>Alert events and where each one is hooked</H2>
          <Table headers={["Event key", "Shown to members as", "Code location", "Who receives it"]} rows={events} striped />
          <H3>Urgent events</H3>
          <Text size="small">Out of Service and new incident send immediately, even during quiet hours.</Text>
        </Stack>
      )}
      {tab === "Module map" && (
        <Stack gap={10}>
          <H2>Settings gear: what each module's gear opens</H2>
          <Table headers={["Module page", "Gear opens", "Settings follow this permission"]} rows={moduleMap} striped />
        </Stack>
      )}
      {tab === "How it works" && <Architecture />}
      {tab === "Decisions" && <DecisionsTab />}
      {tab === "Data safety" && <Safety />}
      {tab === "Parked & future" && <Parked />}
    </Stack>
  );
}
