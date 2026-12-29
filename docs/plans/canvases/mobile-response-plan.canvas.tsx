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
    id: "0", name: "Stage 0 — Finish the planning questions",
    summary: "Record what is already decided. Close the open questions before any app code, schema, or sign-in change.",
    steps: [
      { n: "0.1", title: "Record the December 16 and 17 answers", status: "Done",
        problem: "The first phone-app request mixed IaR-style response, maps, inspections, payroll times, and install questions.",
        why: "The first version has a clear shape: Crescent, iPad and phone screens that differ, members mark themselves, apparatus sign-in stays on.",
        fix: "This canvas. Later work copies IaR simplicity: tap a call, set a status, see the map and who is responding.",
        who: "Operator answered; agent recorded.",
        done: "Decisions tab holds the answers through December 17 evening.",
        gate: "None." },
      { n: "0.2", title: "Close remaining phone-app questions", status: "Updated",
        problem: "A few admin, status, and tester questions are still open (see Still open).",
        why: "Store enrollment can start now. Status and tester questions must close before Stage 2 and 3 code.",
        fix: "Operator answers the Still open table. Agent records each answer on the Decisions tab and removes the row. Stage 1 runs in parallel.",
        who: "Operator.",
        done: "Every Still open row marked 'before Stage 2' or 'before Stage 3' is answered.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Apple and Google store preapproval (start now)",
    summary: "Fire Ultimate HQ owns the store accounts. Departments only download the app and sign in. Locked-phone alerts need a real store app, so enrollment and listing prep start before app code.",
    steps: [
      { n: "1.1", title: "Enroll Apple Developer Program as Fire Ultimate HQ", status: "Next",
        problem: "There is no Apple Developer account yet, and locked-phone alerts need a store path.",
        why: "Account review can take days. Starting now keeps store setup off the critical path of NEMSIS and later app code.",
        fix: "1) Go to developer.apple.com/programs/enroll and choose Organization. 2) Have the legal entity name, D-U-N-S number, website (fireultimatehq.com), and a work email on that domain ready. 3) Pay the yearly fee. 4) Record the Account Holder and any Admin users on the Decisions tab. No app code in this step.",
        who: "Operator (Fire Ultimate HQ).",
        done: "Apple Developer membership is Active, and Fire Ultimate HQ owns the account.",
        gate: "Operator account. Still open: legal entity name and D-U-N-S." },
      { n: "1.2", title: "Create Google Play Console for Fire Ultimate HQ", status: "New",
        problem: "Android members also need locked-phone alerts from a store install.",
        why: "Google Play also needs an organization account and a one-time fee. Start it with Apple.",
        fix: "1) Go to play.google.com/console and create an Organization developer account. 2) Use the same legal name and D-U-N-S as Apple. 3) Pay the one-time fee and finish identity verification. No app code.",
        who: "Operator (Fire Ultimate HQ).",
        done: "Play Console is open and owned by Fire Ultimate HQ.",
        gate: "Operator account." },
      { n: "1.3", title: "Store listing prep: name, privacy, icons, bundle ids", status: "New",
        problem: "App Store and Play need listing text, privacy policy URLs, icons, and permanent app ids before upload.",
        why: "First submissions stall when privacy or identity is missing. Bundle ids can never change after the first upload.",
        fix: "Pick the public app name (for example Fire Ultimate), the iOS bundle id and Android application id (for example app.fireultimate.response; same string on both), and confirm Privacy Policy and Terms URLs on fireultimatehq.com. The privacy policy must say the app uses location (route from the device to the call) and push notifications (CAD alerts). Draft the short store description. Icons and screenshots can be placeholders until screens exist.",
        who: "Operator decides names; agent drafts the checklist and privacy wording.",
        done: "Bundle ids, privacy URLs, and listing copy are on the Decisions tab.",
        gate: "Operator decision. Still open: app name and bundle ids." },
      { n: "1.4", title: "Push notification keys (APNs and FCM)", status: "New",
        problem: "A locked-phone alert needs Apple Push Notification service and Firebase Cloud Messaging.",
        why: "Keys take setup time and must sit on the server, never in the client.",
        fix: "After 1.1 and 1.2: 1) In Apple Developer > Keys, create an APNs auth key (.p8); record Key ID and Team ID. 2) In Firebase console, create project Fire Ultimate, add the Android app id, download google-services.json (this file is not secret) and create a service account for server sends. 3) Planned Render env names: APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, FCM_SERVICE_ACCOUNT_JSON. Do not put secrets in payloadJson or the repo. Send code waits for Stage 5.2.",
        who: "Operator creates keys; agent documents env names.",
        done: "APNs and FCM keys exist for Fire Ultimate HQ and the env names are listed here.",
        gate: "Operator account." },
      { n: "1.5", title: "TestFlight and internal Play testing path", status: "New",
        problem: "The first outside testers need a review path before a public listing.",
        why: "Internal TestFlight and internal Play testing let Crescent try the app before public release.",
        fix: "Record the path: upload a build from Xcode or the Capacitor build, invite internal testers in App Store Connect (up to 100, no review), then external TestFlight if needed (short review). Android: Play Console > Internal testing track, add tester emails. No build until Stage 2.0 exists.",
        who: "Agent documents; operator invites testers later.",
        done: "The Decisions tab lists the first Crescent internal testers.",
        gate: "Still open: first testers." },
      { n: "1.6", title: "Apple Critical Alerts entitlement and Android alarm channel", status: "New",
        problem: "A normal push is silent when the ring switch is off or Do Not Disturb is on. The operator wants CAD alerts to be able to override both, as a member setting, like IaR.",
        why: "Critical Alerts need a separate Apple approval that can take weeks. Asking early keeps it off the critical path.",
        fix: "1) After 1.1 is Active, submit Apple's Critical Alerts entitlement request (developer.apple.com/contact/request/notifications-critical-alerts-entitlement). Justification: fire and EMS members are paged to emergency calls; members opt in per device. 2) Android: plan a high-importance notification channel named CAD Alerts with alarm sound and Do Not Disturb override permission, requested from the member in app. 3) The override is off until the member turns it on in app settings (Stage 5.2).",
        who: "Operator submits the Apple request; agent drafts the justification text.",
        done: "Apple grants the Critical Alerts entitlement (or the denial is recorded), and the Android channel plan is on the Decisions tab.",
        gate: "Operator account. Depends on 1.1." },
    ],
  },
  {
    id: "2", name: "Stage 2 — App shell and sign-in for people and apparatus",
    summary: "Capacitor wraps the existing React site. One app for every department. A department field sits above username. People use the website login. An apparatus can sign in and stay signed in.",
    steps: [
      { n: "2.0", title: "Capacitor shell for iOS and Android", status: "New",
        problem: "The repo has no Capacitor, React Native, Expo, PWA manifest, or service worker. The site is React 19 + Vite 7.",
        why: "Capacitor (decided 2026-12-17 evening) reuses the existing React screens inside a native app that can receive push alerts.",
        fix: "1) Add @capacitor/core, @capacitor/cli, @capacitor/ios, @capacitor/android, and @capacitor/push-notifications as dependencies. 2) npx cap init with the Stage 1.3 app name and bundle id; webDir is the Vite build output (dist). 3) npx cap add ios and npx cap add android; commit the ios/ and android/ folders. 4) The app builds its API base URL from the department slug the member types: https://<slug>.fireultimate.app (production) or https://<slug>.staging.fireultimate.app (staging). This keeps tenant lookup host-based in server/neris-proxy.mjs (around L1957–2006), so no tenant-resolution change is needed. 5) A hidden tester switch (for example long-press the logo on sign-in) picks staging or production; default production. 6) Add the CORS and cookie settings the native origin needs (capacitor://localhost and https://localhost) on the server, scoped to these origins only. 7) No screen changes yet.",
        who: "Agent builds; operator installs on one iPhone through TestFlight internal testing.",
        done: "A TestFlight build opens, the tester switch reaches cifpdil staging, and the existing web sign-in page loads inside the app.",
        files: "package.json, new capacitor.config.ts, new ios/ and android/ folders, vite.config.ts (base path if needed), server/neris-proxy.mjs (CORS origins).",
        checks: `${VERIFY}. Then npx cap sync. Operator steps: 1) Install the TestFlight build. 2) Long-press the logo, choose staging. 3) See the cifpdil sign-in page.`,
        gate: "Architecture approved 2026-12-17 (Capacitor). Needs Stage 1.1 and 1.3. CORS change is server config, not auth; confirm with operator before merge." },
      { n: "2.1", title: "Department field, person login, stay signed in", status: "New",
        problem: "The website picks the department from the address (cifpdil.staging.fireultimate.app). The app needs a Department box above Username. Sessions expire after 60 minutes idle (SESSION_IDLE_MS in server/auth/sessions.mjs).",
        why: "Members install one app, type the slug, then their usual username and password, and stay signed in.",
        fix: "1) Department field above Username on the app sign-in only; the website keeps the subdomain. 2) The slug sets the API host (Stage 2.0), so the server still resolves the tenant from the host and POST /api/auth/login (server/neris-proxy.mjs around L6428) is unchanged for tenant binding. 3) A wrong slug fails sign-in even if the credentials are valid elsewhere. 4) Add a mobile session type that is exempt from SESSION_IDLE_MS, can be revoked by an admin, and records it came from the app (Analytics 2.1 needs this). 5) Store the session token in the device secure storage, not localStorage.",
        who: "Operator approves the auth change; agent builds; click-check on cifpdil staging.",
        done: "A Crescent member opens the app, types cifpdil, signs in, stays signed in after an hour idle, and cannot see another department.",
        files: "server/auth/sessions.mjs, server/neris-proxy.mjs (login), prisma/schema.prisma (Session source column, after approval), src/App.tsx (sign-in form, app-only field).",
        checks: `${VERIFY}. Targeted API check: login on cifpdil host with a cifpdil user succeeds; same user against another tenant host fails. Operator: install build, sign in as cifpdil, wait 61+ minutes, still signed in.`,
        gate: "Auth approval. Schema approval if Session needs a source or type column." },
      { n: "2.2", title: "Apparatus sign-in, one device, no auto logout", status: "New",
        problem: "A cab iPad must act as the apparatus. Today only a person signs in.",
        why: "When a call comes in, the logged-in apparatus needs status buttons at the top. Two iPads must not both be Engine 1.",
        fix: "1) Admin screen creates a one-time pairing code per apparatus (apparatus names come from DepartmentDetails.payloadJson). 2) The iPad enters the code; the server creates an apparatus session. 3) Only one live apparatus session per unit: a new pairing revokes the old one, enforced on the server. 4) Apparatus sessions do not auto-logout. 5) Admins can revoke. 6) Store only a hash of the pairing code; it expires after first use or 15 minutes.",
        who: "Operator approves auth and schema; agent builds.",
        done: "Engine 1 stays signed in on one iPad. A second Engine 1 pairing signs out the first. Revoke works.",
        files: "server/auth/sessions.mjs, server/auth/permissions.mjs, prisma/schema.prisma (apparatus device table, after approval), new admin page under src/pages/.",
        checks: `${VERIFY}. Operator on cifpdil staging: 1) Admin creates a pairing code for Engine 1. 2) Pair iPad A. 3) Pair iPad B with a new code. 4) iPad A is signed out.`,
        gate: "Auth approval and schema approval." },
    ],
  },
  {
    id: "3", name: "Stage 3 — First response screens",
    summary: "Live apparatus data first. iPad home looks like the station board. Phone home is an IaR-style Dashboard: three swipe screens (Now Responding, On Duty, Apparatus). Members mark themselves. Units use status buttons.",
    steps: [
      { n: "3.0", title: "Show real apparatus on Apparatus Responding", status: "Updated",
        problem: "The incident page's Apparatus Responding list read sample data (getIncidentCallDetail in src/appData.ts) or an empty list for every real call. Found December 23, 2026: CAD email ingest saves units only in Incident.assignedUnits (a comma list kept to the department's named apparatus), never in Incident.apparatusJson.",
        why: "Status buttons and the responding lists in 3.1 and 3.3 need real unit rows.",
        fix: "Built December 23, 2026 on feature/demo-modules (no schema): IncidentCallDetailPage in src/App.tsx builds the list from the call's assignedUnits, one row per unit with status 'Assigned'. Empty crew brackets are hidden; a call with no units says so. Sample data stays for the sample calls. Real per-unit status arrives with 3.3. Waiting on the operator click-check.",
        who: "Agent; operator click-check.",
        done: "A CAD incident on cifpdil staging shows its real units under Apparatus Responding.",
        files: "src/App.tsx, src/appData.ts, server/neris-proxy.mjs (read only unless the API lacks the field).",
        checks: `${VERIFY}. Operator: open a recent CAD incident on https://cifpdil.staging.fireultimate.app; units match the CAD email.`,
        gate: "None." },
      { n: "3.1", title: "iPad home like the display board; phone home is the IaR-style Dashboard", status: "Updated",
        problem: "The station board is a TV page. A phone screen is too small to copy that full board.",
        why: "Crews on an iPad want the familiar board. On a phone, members already know the IaR Dashboard (screenshots in docs/meetings/assets/2026-12-22-iar-dashboard/).",
        fix: "Decided December 22, 2026 from the IaR screenshots. On iPad width, the home screen reuses the display-board layout (src/pages/displays/DisplayBoardPage.tsx). On phone width, the home is a Dashboard of three screens the member swipes left and right between, with page dots at the bottom: 1) Now Responding: people who set a status after a call came in. 2) On Duty: today's schedule. 3) Apparatus: every unit with a colored bar by type and its status (for example In Service). Each screen has a header with the screen name and the department name under it, a menu button on the left, and refresh on the right. Now Responding and On Duty also have a filter button and a My Agency / Mutual Aid toggle at the top; My Agency shows a count. On Duty rows show name, rank, where (Station or Work), role (for example Fire/EMS, Officer, Unavailable), and 'Until' a 24-hour time and date. Mutual Aid lists each partner department as its own group with a count. Now Responding has a bottom bar: Incidents (opens the Incidents page, 3.2) and Respond Now. No round phone button (decided December 23, 2026). Empty lists say 'No responders at this moment' and 'No one on duty at this moment'. The Mutual Aid toggle is hidden until Shared foundations Stage 3 links exist. Phone menu (decided December 23, 2026; screenshots in docs/meetings/assets/2026-12-23-iar-incidents-menu/): the menu button opens a side menu with the department name at the top and these items in order: Dashboard, Incidents, Schedule, Trade Time, E-Checks, Mapping, Markers, Messages. More items come later. An item shows only once its phone screen is built and the member has permission for it. Messages is a text-message layout (pick a person or group, new message, sent and received thread, reply) on the existing /api/messages routes.",
        who: "Agent; operator click-check on iPad and phone.",
        done: "An iPad shows the board-like home. A phone opens on the Dashboard and swipes between Now Responding, On Duty, and Apparatus. My Agency shows cifpdil people. After Shared foundations Stage 3, Mutual Aid shows linked departments grouped by name. The side menu lists the built items in the agreed order.",
        files: "src/pages/displays/DisplayBoardPage.tsx (reuse), new src/pages/mobile/ folder (Dashboard, NowResponding, OnDuty, Apparatus, MobileMenu), src/App.tsx (route), schedule data for On Duty (src/scheduleUtils.ts).",
        checks: `${VERIFY}. Operator: open the app on an iPad and a phone signed in to cifpdil staging; swipe all three screens; tap My Agency and Mutual Aid; open the menu.`,
        gate: "Depends on 2.1 and 3.0. Mutual Aid tab depends on Shared foundations Stage 3." },
      { n: "3.2", title: "iPad call screen like the takeover; phone Incidents page with CAD and Audio tabs", status: "Updated",
        problem: "The display-board takeover is view-only. The incident detail page is a desktop editor.",
        why: "Tapping a call must open the call: details, map, markers, and who is responding. Members also need to replay dispatch audio.",
        fix: "iPad tap opens a takeover-style screen that routes from the device location. Phone (decided December 23, 2026 from IaR screenshots in docs/meetings/assets/2026-12-23-iar-incidents-menu/): the Incidents page has two tabs at the top, CAD and Audio. CAD lists incidents newest first: date and 24-hour time, call type, address, location name, cross streets, lat/long, and 'Incident Closed' when closed, with View Details. Tapping opens the call details: address and location, Incident Details (status, agency, ID, created time), Units, and Comments. The bottom bar has Respond Now and Map. Map opens that call's map with a route from the member's location and hydrant and map-marker overlays, reusing src/pages/displays/CallMap.tsx Directions; a pull-up sheet shows the call details over the map. Default overlay radius 1,500 feet; each user can change it in app settings (stored per user). Uses @capacitor/geolocation; ask location permission only when the map opens. Audio lists dispatch clips newest first (station or tone name, date and 24-hour time). Tapping opens a player with play, a progress bar, and the received time, plus Respond Now and Map. The Audio tab shows 'Dispatch audio coming later' until the dispatch audio plan Stage 2.1 exists. Marker editing waits.",
        who: "Agent; operator click-check.",
        done: "Tapping a call on iPad shows takeover details and a route. On a phone, Incidents shows CAD and Audio tabs; a CAD call opens details, and Map shows the route and markers within the chosen radius. An audio clip plays once dispatch audio exists.",
        files: "src/pages/displays/CallMap.tsx, src/pages/displays/DisplayBoardPage.tsx (takeover around L365), new mobile Incidents, call detail, and audio player screens.",
        checks: `${VERIFY}. Operator on device: open Incidents on cifpdil staging; open a CAD call; tap Map; route starts at your location; change radius in settings; markers update.`,
        gate: "Depends on 3.1. Audio clips depend on the dispatch audio plan and Shared foundations Stage 1 (S3)." },
      { n: "3.3", title: "Unit status buttons and person status dropdown", status: "New",
        problem: "Members cannot mark themselves. Units have no response buttons.",
        why: "IaR-style response is the first useful action: see the call, then say where you are going.",
        fix: "A logged-in apparatus sees status buttons: In Quarters, Dispatched, En Route, On Scene, Staging, Command, En Route to Hospital, At Hospital, Available. Command is apparatus-only. In Quarters is tracking; leaving the station sets Available. Available or In Quarters clears that apparatus from the call and stamps clear time. When the last apparatus goes Available, the call is cleared. A person opens the call and picks To Scene, To Station, or Unavailable. People and apparatus stay separate. Every status change is a history row (time, who, device), tenant-scoped. Answer the Still open rows on Dispatched and person-status reset before building.",
        who: "Agent; operator click-check.",
        done: "A member sets a personal status. A logged-in apparatus taps a status. Clear follows Available or In Quarters. The last Available clears the call.",
        files: "prisma/schema.prisma (status history table, after approval), server route for status writes, mobile call screen, Incident.apparatusJson writer.",
        checks: `${VERIFY}. Add node --test for the clear rules (last Available clears the call; In Quarters stamps clear). Operator: two devices on cifpdil staging, one apparatus and one member, walk a call from Dispatched to Available.`,
        gate: "Schema approval for status history. Still open questions on Dispatched and person reset." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Times, edits, and Sync",
    summary: "Status stamps times. Those times fill the Incident, NERIS, and EMS unless a person already edited the file. Then Sync lets the crew accept or deny the whole list.",
    steps: [
      { n: "4.1", title: "Stamp times, allow later edits, fill reports", status: "New",
        problem: "En route, on scene, and clear times live on the incident and on reports. Phone status does not write them.",
        why: "Response times should land on the Incident, NERIS, and EMS without a second typing pass.",
        fix: "1) A status stamp writes the time on the Incident (master record). 2) To know whether a person already saved NERIS or EMS, check for any NerisReportChange or EmsReportChange row from a person for that incident; use those existing tables before proposing a new column. 3) No person save: write the time into NerisDraft.payload (the same unit fields applyCadTimes in server/neris-proxy.mjs around L3320 fills: dispatchTime, enrouteTime, onSceneTime, clearTime) and EmsReport.payload eTimes. 4) Person save exists: show a Sync banner at the top with the proposed list; Accept or Deny applies the whole list; any user may tap. 5) Anyone in the department may edit a stamped time later. 6) 24-hour times.",
        who: "Agent; operator click-check.",
        done: "A stamp fills untouched reports. An edited report shows Sync, and Accept or Deny applies to the whole list.",
        files: "server/neris-proxy.mjs (applyCadTimes pattern), src/pages/NerisReportFormPage.tsx, src/pages/ems/EmsSummaries.tsx, NerisReportChange and EmsReportChange (read).",
        checks: `${VERIFY}. Add node --test for 'person save blocks auto-fill'. Operator on cifpdil staging: 1) New call, tap En Route, NERIS shows the time. 2) Save NERIS by hand, tap On Scene, Sync banner appears, Accept fills it.`,
        gate: "Schema only if the change tables cannot tell a person save apart; approve first." },
    ],
  },
  {
    id: "5", name: "Stage 5 — Later phone work",
    summary: "After the response screen works: inspections and Logistics tracking, schedule, map-marker edits, CAD alerts, map sharing, and store release.",
    steps: [
      { n: "5.1", title: "Inspections, Logistics tracking, schedule, marker edits", status: "New",
        problem: "The full app later covers inspections, tracking, schedule, marker edits, and messaging.",
        why: "Those screens are useful only after members can already take a call on the phone.",
        fix: "After Stage 3 works: phone-width apparatus inspections and Logistics tracking (Logistics plan Stages 2, 3, 6.2). View the schedule. Edit and add map markers for people with maps.manage. Messaging waits for Groups Stage 10.",
        who: "Agent after Stages 2–4; operator click-check.",
        done: "A phone can open an inspection, a Logistics check, the schedule, and marker edits without breaking the response screens.",
        gate: "Depends on the Logistics stages it shows." },
      { n: "5.2", title: "CAD alerts by department rule, silent override toggle, store release", status: "New",
        problem: "Alert rules differ by department. Locked-phone alerts need the store app and Stage 1.4 keys.",
        why: "Crescent wants every CAD call to alert every member unless they turn alerts off. Kankakee wants each member to pick district and call type.",
        fix: "1) Register each device's push token on sign-in (tenant-scoped, per user). 2) Hook into notifyIncidentCreated (server/notifications/moduleAlerts.mjs around L85) to send APNs and FCM pushes. 3) Department setting chooses the alert model. Crescent: all CAD calls to all members, with a personal off switch. Kankakee: each member filters by district and call type. 4) App setting 'Override silent and Do Not Disturb' per member, default off; uses the Critical Alerts entitlement (1.6) on iOS and the CAD Alerts alarm channel on Android. 5) The alert sounds while locked and does not open the app. 6) Release through App Store and Google Play.",
        who: "Agent; operator click-check on both tenants.",
        done: "Crescent members get every CAD alert unless they turn alerts off. A Kankakee member can limit by district and call type. With the override on, an alert sounds on a silenced phone.",
        files: "server/notifications/moduleAlerts.mjs, server/notifications/events.mjs, new server/notifications/pushProvider.mjs, prisma/schema.prisma (device token table, after approval), app settings screen.",
        checks: `${VERIFY}. Operator: phone on silent with override on; send a test CAD email to cifpdil staging; alert sounds while locked.`,
        gate: "Schema approval for device tokens. Depends on 1.4 and 1.6." },
      { n: "5.3", title: "Mutual-aid and public map sharing", status: "New",
        problem: "The map sharing rules are decided but nothing builds them.",
        why: "Neighbouring departments responding mutual aid need hydrants and pre-plans.",
        fix: "Each marker, hydrant, and pre-plan gets a sharing level: private (default), mutual-aid only, or public (every Fire Ultimate department). View only for other departments. The creating town keeps ownership. Mutual-aid visibility uses canShareWith from Shared foundations Stage 3.",
        who: "Agent; operator click-check on two tenants.",
        done: "A cifpdil marker set to mutual-aid shows on a linked partner's map, not on an unlinked department's map. Public shows on all.",
        files: "Map marker and hydrant models in prisma/schema.prisma (sharing column, after approval), src/pages/displays/CallMap.tsx, hydrant admin page.",
        checks: `${VERIFY}. Add node --test that an unlinked tenant cannot read mutual-aid markers.`,
        gate: "Schema approval. Depends on Shared foundations Stage 3." },
      { n: "5.4", title: "Command 360 opens from the Command status (FirstDue notes P1-1)", status: "New",
        problem: "Command is only an apparatus status today. FirstDue opens a command board when the unit taps Command on scene.",
        why: "The operator wants the same: the iPad on the first-in unit becomes the command board (named Command 360).",
        fix: "When an apparatus taps Command (3.3), offer 'Open Command 360' for that incident. The board itself (templates, drag and drop, PAR and IDLH timers, crews, benchmarks, building info) is planned on the Command 360 canvas. This step is only the entry point and the iPad layout.",
        who: "Agent after Stage 3.3 and Command 360 Stage 1; operator click-check on an iPad.",
        done: "Tapping Command on a logged-in apparatus opens the Command 360 board for that incident.",
        files: "Phone call screen (Stage 3.2), Command 360 page (Command 360 plan).",
        checks: `${VERIFY}. Operator: apparatus iPad, test CAD call on cifpdil staging, tap Command, board opens.`,
        gate: "Depends on Stage 3.3 and the Command 360 plan." },
      { n: "5.5", title: "Quick add pre-plan ticket with photos from the scene (P1-5)", status: "New",
        problem: "Crews learn building facts on scene (contacts, size, hazards) and have nowhere fast to put them.",
        why: "Information is lost if it waits for someone to type a full pre-plan later.",
        fix: "A Quick Add button on the call screen and the map. It saves a short ticket against the address: contact name and phone, building size, hazards, free note, and photos. The ticket shows in Fire Prevention > Pre-Plans as 'Needs entry' so someone enters it properly later. Photos can also go straight into an existing pre-plan. The ticket record and the Pre-Plans list are Fire Prevention plan Stage 2. Photos need Shared foundations Stage 1 (file storage).",
        who: "Agent; operator click-check from a phone on scene of a test call.",
        done: "A phone saves a ticket with two photos; it appears on Pre-Plans as Needs entry for that address.",
        files: "Phone call screen, map screen, Fire Prevention ticket API (Fire Prevention plan 2.1).",
        checks: `${VERIFY}. Staging: save a ticket on cifpdil, confirm it lists under Pre-Plans and a second tenant cannot read it.`,
        gate: "Depends on Fire Prevention plan 2.1 and Shared foundations Stage 1." },
      { n: "5.6", title: "Apparatus narrative and actions taken from the app (P1-11)", status: "New",
        problem: "The NERIS report already has a per-unit narrative under Resources (unitNarrative in resource_units_json). Nothing lets the unit fill it from the app.",
        why: "The officer on each apparatus knows what that unit did. Filling it from the iPad saves the report writer from chasing every unit.",
        fix: "When signed in as an apparatus, show 'Unit narrative' and 'Actions taken' for that unit on that call. Save into the same NERIS resource unit entry the desktop uses. Follow the Sync rule: if a person already edited that NERIS field, show the app text as a proposed value instead of overwriting. Desktop gets the same small editor for departments that use it. NERIS today has incident-level actions taken; per-unit actions taken must be checked against NERIS 1.5 (backlog plan Stage 7) before choosing where it is stored.",
        who: "Agent; operator click-check.",
        done: "An apparatus iPad saves a narrative and actions for its unit; the NERIS report shows them under that unit in Resources.",
        files: "src/pages/NerisReportFormPage.tsx (resource unit section), NERIS draft save route in server/neris-proxy.mjs, phone call screen.",
        checks: `${VERIFY}. Staging: apparatus login on cifpdil, save narrative, open the NERIS report and see it under the unit.`,
        gate: "Depends on Stage 2.2 apparatus sign-in. Per-unit actions storage waits on backlog plan 7.1." },
      { n: "5.7", title: "Request time off from the app (P2-17)", status: "New",
        problem: "Members cannot request time off from a phone. The operator calls this very important.",
        why: "Most time-off requests happen away from a desk.",
        fix: "Phone screen to request time off (date, hours or full shift, type, note) and see the request status. Approval rules, request types, and the desktop approval screen are planned on the Personnel and scheduling plan Stage 5.1; this step is the phone screen only.",
        who: "Agent after Personnel and scheduling 5.1; operator click-check.",
        done: "A member requests a day off on the phone; a supervisor sees and approves it on the desktop; the schedule shows it.",
        files: "Phone menu, Personnel and scheduling time-off API.",
        checks: `${VERIFY}. Staging click steps on cifpdil with a member and a supervisor account.`,
        gate: "Depends on Personnel and scheduling plan 5.1." },
    ],
  },
];

const decided = [
  ["2026-12-16", "Branch", "Planning and later work for this pass stay on features/worktree-3."],
  ["2026-12-16", "First department", "Crescent-Iroquois (cifpdil)."],
  ["2026-12-16", "Order", "NEMSIS first, then the phone app, then Logistics, payroll, Analytics, then dispatch audio."],
  ["2026-12-16", "IaR model", "Copy the simple IaR-style flow members already know: see the call, mark a status, see the map and who is responding."],
  ["2026-12-16", "Mark in", "Version 1 lets members mark themselves. Viewing the list without marking is not enough."],
  ["2026-12-16", "Statuses", "Apparatus uses status buttons. A person opens the call and picks a status from a dropdown. When a call comes in and the apparatus is logged in, the apparatus status buttons sit at the top."],
  ["2026-12-16", "One apparatus login", "Only one live login per apparatus. Apparatus logins do not auto-logout, similar to the display board."],
  ["2026-12-16", "Edit times", "Times can be edited after the stamp. Anyone in the department may edit, by default."],
  ["2026-12-16", "Fill reports", "A stamp fills the Incident, NERIS, and EMS unless a person already edited that NERIS or EMS file. Then Sync shows the proposed values."],
  ["2026-12-16", "Home screens (replaced)", "Replaced 2026-12-17: phone home is CAD dispatches with swipe panes. iPad home still looks like the display board."],
  ["2026-12-16", "Open a call", "iPad opens a takeover-style screen. Phone opens that call's map, with the route from the user's current location and the map markers."],
  ["2026-12-16", "Marker edits", "Add or edit map markers on the phone only after the response screen works."],
  ["2026-12-16", "Later tracking", "Later phone work includes inspections and Logistics tracking: narcotics, PPE, supplies, and the rest."],
  ["2026-12-16", "Messaging (replaced)", "Replaced 2026-12-23: Messages is in the phone menu with a text-message layout."],
  ["2026-12-16", "Connection", "Version 1 uses a live connection. Offline is later."],
  ["2026-12-16", "Devices", "iPhone and Android. Department phones and personal phones."],
  ["2026-12-16", "Sign-in", "Same username and password as the website, plus a separate apparatus sign-in."],
  ["2026-12-16", "One app", "One app for every department. A department field sits above username, for example cifpdil."],
  ["2026-12-16", "Install (replaced)", "Replaced 2026-12-17: a store app is the install path because locked-phone alerts need it."],
  ["2026-12-16 evening", "CAD alert", "Send an alert while the phone is locked. Do not open the app. The member opens the app to mark a status."],
  ["2026-12-16 evening", "Apparatus statuses", "In Quarters, Dispatched, En Route, On Scene, Staging, Command, En Route to Hospital, At Hospital, Available."],
  ["2026-12-16 evening", "Person statuses", "To Scene, To Station, Unavailable."],
  ["2026-12-16 evening", "Apparatus pairing", "One shared iPad per unit for now. One-time pairing code. A second iPad pairing signs out the old one. Admins create or revoke."],
  ["2026-12-16 evening", "Person session", "A member can always stay signed in on the app."],
  ["2026-12-16 evening", "Call screen", "Call type, call details, address, units, and a map with hydrant and map-marker overlays."],
  ["2026-12-16 evening", "Map radius", "Default 1,500 feet. Each user can change that in app settings."],
  ["2026-12-16 evening", "Takeover route", "The iPad takeover map automatically routes from the device's current location."],
  ["2026-12-16 evening", "Master times", "The Incident is the master record for button-stamped times. Any person save on NERIS or EMS blocks auto-fill of that report. An Incident edit does not block the stamp."],
  ["2026-12-16 evening", "Sync", "Sync accepts or denies the whole proposed list at once. Any user may tap Sync."],
  ["2026-12-16 evening", "Mutual aid calls", "Version 1 stays inside one department's calls."],
  ["2026-12-16 evening", "People and units", "A person status and an apparatus status both stay visible. Volunteer members may never reach the station or a seat."],
  ["2026-12-16 evening", "App department field", "App only. The website keeps the subdomain. A wrong slug fails sign-in even with valid credentials for another department."],
  ["2026-12-16 evening", "Status path", "A member opens the app, then marks the status."],
  ["2026-12-17", "Clear", "When the unit is clear, it is no longer attached to the call, and that apparatus clear time updates."],
  ["2026-12-17", "Store app", "A store app is fine if it can be published. The operator has not published to the Apple store before."],
  ["2026-12-17", "Map sharing", "View only. Admins pick the mutual-aid departments. Sharing shows a whole layer. The other town does not have to accept. Each marker, hydrant, or pre-plan can be private, mutual-aid only, or public. The creating town keeps ownership."],
  ["2026-12-17", "Command", "Command is an apparatus status only."],
  ["2026-12-17", "In Quarters", "In Quarters is a tracking status. A full-time apparatus that leaves the station sets Available."],
  ["2026-12-17", "Phone home (replaced)", "Replaced 2026-12-22 by the IaR-style Dashboard. Was: CAD dispatches first, then audio, apparatus responding, personnel responding."],
  ["2026-12-17 afternoon", "Stage 1", "Apple and Google store preapproval is Stage 1 and can start now. Fire Ultimate HQ owns the developer accounts. Departments only download and sign in."],
  ["2026-12-17 afternoon", "CAD alerts", "Per department. Crescent: every CAD call alerts all members unless they turn alerts off. Kankakee: each member picks district and call type filters."],
  ["2026-12-17 afternoon", "Public map", "Public means every Fire Ultimate department can see the shared layer."],
  ["2026-12-17 afternoon", "Clear rule", "Available or In Quarters clears that apparatus from the call and stamps clear time. If the unit forgets Available, In Quarters still stamps clear. When the last apparatus goes Available, the call is cleared."],
  ["2026-12-17 evening", "App technology", "Capacitor wraps the existing React + Vite site for iOS and Android (Stage 2.0)."],
  ["2026-12-17 evening", "Silent override", "CAD alerts can override silent and Do Not Disturb. Each member turns it on or off in app settings, like IaR. Request Apple Critical Alerts in Stage 1.6; Android uses an alarm-style channel."],
  ["2026-12-17 evening", "Shared pieces", "Mutual-aid links, file storage, and the superadmin console live on the Shared foundations canvas. Map sharing (5.3) depends on its Stage 3."],
  ["2026-12-20", "FirstDue notes", "Four FirstDue meeting items land here as Stage 5.4 to 5.7: Command 360 entry, quick add pre-plan tickets with photos, apparatus narrative and actions, and time-off requests. Source: docs/meetings/2026-12-17-firstdue-demo-notes.md. The full Command 360 board has its own canvas."],
  ["2026-12-22", "Phone Dashboard", "Laid out like the IaR Dashboard. Swipe left and right between three screens: Now Responding (people who updated their status after a call came in), On Duty (today's schedule), and Apparatus. Now Responding and On Duty have a My Agency / Mutual Aid toggle at the top. Screenshots: docs/meetings/assets/2026-12-22-iar-dashboard/."],
  ["2026-12-22", "Mutual aid responders", "Partner people show under the Mutual Aid toggle on Now Responding and On Duty, grouped by partner department with a count. Uses the Shared foundations Stage 3 links."],
  ["2026-12-23", "Phone menu", "Dashboard, Incidents, Schedule, Trade Time, E-Checks, Mapping, Markers, Messages. More later. Screenshots: docs/meetings/assets/2026-12-23-iar-incidents-menu/."],
  ["2026-12-23", "Incidents tabs", "Two tabs at the top: CAD and Audio. CAD lists incidents; tap to view details, then Map. Audio lists dispatch clips; tap to listen. This is where dispatch audio lives on the phone."],
  ["2026-12-23", "No phone button", "Now Responding has no round phone button. The bottom bar is Incidents and Respond Now."],
  ["2026-12-23", "Messages", "Looks like a typical phone text-messaging app: pick a person or group, start a new message, see sent and received messages in a thread, and reply. Reuses the existing website messaging routes (server/modules/messages.mjs: recipients, conversations, send, mark read). Replaces the 2026-12-16 'messaging can wait' note."],
];

const stillOpen = [
  ["Store legal entity (before 1.1)", "Exact legal name and D-U-N-S number for Fire Ultimate HQ."],
  ["App name and bundle ids (before 1.3)", "Confirm public app name, iOS bundle id, and Android application id."],
  ["First TestFlight testers (before 2.0)", "Which Crescent people should be the first internal testers?"],
  ["Dispatched status (before 3.3)", "Is Dispatched set automatically when the CAD email lists the unit, or only by the button?"],
  ["Person status reset (before 3.3)", "When does a member's To Scene / To Station clear: when the call clears, after a set time, or by hand?"],
  ["Times to Payroll (before 3.3)", "Which statuses count toward call pay: person To Scene/To Station until call clear, or apparatus times only?"],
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

function StartHere() {
  return (
    <Stack gap={14}>
      <Callout tone="info" title="Next: Stage 1.1 Apple Developer enrollment">
        Fire Ultimate HQ enrolls in the Apple Developer Program now, then Google Play (1.2) and the Critical Alerts request (1.6). NEMSIS stays first for product code. Remaining questions can finish in parallel.
      </Callout>
      <Callout tone="warning" title="Hard rules">
        Click tests only on cifpdil staging. Tenant isolation. 24-hour time. No secrets in payloadJson or the repo. Demo tenant stays. No schema, migration, or auth without approval. The department field, mobile session, and apparatus sign-in are auth changes.
      </Callout>
      <H2>What version 1 must do</H2>
      <Text>Members open one app, type the department, sign in, see calls, mark a status, and open the map. An iPad in the apparatus stays signed in as that unit and shows status buttons when a call arrives. Times flow into the Incident, NERIS, and EMS, with Sync when a person already edited the report.</Text>
      <Grid columns={2} gap={14}>
        <Card>
          <CardHeader>Already in the app</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">The station display board shows recent calls and a takeover with call details and a map.</Text>
              <Text size="small">The incident page has a Live Map with nearby hydrants and markers.</Text>
              <Text size="small">CallMap can draw Directions from a station or from this device's location.</Text>
              <Text size="small">A new CAD call already sends an in-app alert (notifyIncidentCreated).</Text>
              <Text size="small">Incident.assignedUnits stores CAD units (apparatusJson is only set by the incident API).</Text>
            </Stack>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>Not in the app yet</CardHeader>
          <CardBody>
            <Stack gap={6}>
              <Text size="small">No Capacitor or native app project.</Text>
              <Text size="small">No department box on sign-in; sessions end after 60 minutes idle.</Text>
              <Text size="small">Apparatus Responding shows CAD units but no live unit status yet (3.0 built; status in 3.3).</Text>
              <Text size="small">No apparatus login, status buttons, or push to phones.</Text>
            </Stack>
          </CardBody>
        </Card>
      </Grid>
      <H2>Build order</H2>
      <Table
        headers={["Stage", "Purpose", "Schema or auth?"]}
        rows={[
          ["0 — Questions", "Record answers; remaining questions finish while Stage 1 runs", "None."],
          ["1 — Store preapproval", "Apple, Google, listing, push keys, TestFlight path, Critical Alerts", "No app code. Operator accounts."],
          ["2 — Shell and sign-in", "Capacitor shell, department field, mobile session, apparatus login", "Auth approval. Schema for session source and apparatus devices."],
          ["3 — Response screens", "Live apparatus list, iPad board, phone Dashboard (Now Responding, On Duty, Apparatus), route map, statuses", "Schema approval for status history."],
          ["4 — Times and Sync", "Stamp times, fill reports or Sync", "Approve first if a new column is required."],
          ["5 — Later phone work", "Logistics screens, alerts and silent override, map sharing, release", "Schema for device tokens and sharing level."],
        ]}
      />
      <H3>How the pieces connect</H3>
      <Table
        headers={["From", "To", "Rule"]}
        rows={[
          ["Department slug", "API host", "App calls https://<slug>.fireultimate.app; server resolves tenant from host."],
          ["Person status", "Call screen", "Dropdown on the call. Other members see that person responding."],
          ["Apparatus status buttons", "Call screen and unit times", "Only the one logged-in apparatus for that unit can tap them."],
          ["Available or In Quarters", "Clear time", "Clears that apparatus. Last Available clears the call."],
          ["Status stamp", "Incident, NERIS, EMS", "Fill all three unless a person already saved that report. Then Sync."],
          ["Mutual-aid links", "Map sharing and the Mutual Aid toggle", "Shared foundations Stage 3 decides who can see mutual-aid items and partner people."],
        ]}
        striped
      />
    </Stack>
  );
}

function DecisionsTab() {
  return (
    <Stack gap={14}>
      <H2>Decided</H2>
      <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
      <H2>Still open — Stage 1 store enrollment can start anyway</H2>
      <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data-safety rules for every phone-app change</H2>
      <Table
        headers={["Rule", "What it means"]}
        rows={[
          ["Tenant isolation", "The slug picks the host; the host picks the tenant. Every read and write still uses that tenantId."],
          ["Auth approval", "Department field, mobile session, and apparatus login change sign-in. Build only after approval."],
          ["One apparatus session", "Only one live login per apparatus. The server enforces that, not just the screen."],
          ["Apparatus stays signed in", "An apparatus login does not follow the 60-minute person idle limit. Admins can revoke it."],
          ["Push keys", "APNs and FCM keys live in Render env only. Never in payloadJson, the repo, or the app bundle."],
          ["Session token on device", "Stored in secure device storage, not localStorage."],
          ["Report edits win", "A person-saved NERIS or EMS time is not overwritten. Sync shows the proposed change first."],
          ["Times", "Every stamped and edited time is 24-hour."],
          ["Live connection", "Version 1 does not store calls for offline use."],
          ["Staging", "Operator click tests on https://cifpdil.staging.fireultimate.app, using the app's staging switch."],
          ["No schema without OK", "Status history, apparatus devices, device tokens, and sharing levels wait for approval. Neon backup branch before each migration."],
        ]}
        striped
      />
    </Stack>
  );
}

function Parked() {
  return (
    <Stack gap={14}>
      <H2>Parked for later</H2>
      <Table
        headers={["Item", "Why it waits"]}
        rows={[
          ["Offline maps and calls", "Version 1 needs a live connection."],
          ["Edit map markers on the phone", "After the response screen works (5.1)."],
          ["Phone schedule layout", "Schedule is in the phone menu (December 23, 2026). Its phone layout is still parked in schedule-mobile-plan until the operator asks to start it."],
          ["Add to Home Screen", "Store app is the install path. Home Screen can be a secondary option later."],
        ]}
        striped
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Stage 0", "Stage 1 — Store", "Stage 2 — Sign-in", "Stage 3 — Response", "Stage 4 — Times", "Stage 5 — Later", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = {
    "Stage 0": "0",
    "Stage 1 — Store": "1",
    "Stage 2 — Sign-in": "2",
    "Stage 3 — Response": "3",
    "Stage 4 — Times": "4",
    "Stage 5 — Later": "5",
  };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview mode (phone-width web pages with real schedule and CAD data) → B4; store accounts and the native app after the demo · Earlier: December 23, 2026 (Chicago) · 3.0 real CAD units built on feature/demo-modules, waiting on click-check · Phone menu, Incidents CAD/Audio tabs, and Messages recorded (3.1, 3.2) · Branch features/worktree-3 · Crescent first · Capacitor · Next is Stage 1.1 Apple Developer enrollment</Text>
        <H1>Fire Ultimate — phone response app plan</H1>
      </Stack>
      <Callout tone="success" title="Stage 1 is store preapproval">
        Apple and Google accounts start now under Fire Ultimate HQ, plus the Critical Alerts request. NEMSIS remains first for product code. No response-app code in Stage 1.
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
      {tab === "Decisions" && <DecisionsTab />}
      {tab === "Data safety" && <Safety />}
      {tab === "Parked & future" && <Parked />}
    </Stack>
  );
}
