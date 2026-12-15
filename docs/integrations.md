# Integrations

This document describes how FireUltimate connects to **external systems**. It is the single place to check what is integrated today and what is planned. Use it so agents don’t invent or assume integrations that don’t exist.

---

## Why this doc matters

- **For you (developer/agent):** So you don’t add code that depends on CAD, NEMSIS, or other systems before they are implemented.
- **For continuity:** So the next agent knows exactly where the NERIS proxy lives, how auth works, and which endpoints to use.

---

## CAD (Computer-Aided Dispatch)

| Status | Notes |
|--------|--------|
| **Not integrated** | No CAD system is connected today. Dispatch workflow (states, notes) exists in the UI only. Do not assume a CAD API or database exists. |

**Do this now:** Use only in-app incident/call data and UI state.  
**Do this later:** When CAD integration is approved, add it here and in architecture docs.

---

## NERIS (Fire reporting)

| Item | Details |
|------|--------|
| **Status** | Integrated via server proxy. |
| **Server** | `server/neris-proxy.mjs` — same Express app that handles tenant resolution, auth, and API routes. |
| **Auth** | Client credentials (recommended) or password flow. Stored in env (e.g. `.env.server`), not in frontend. |
| **Env vars (typical)** | `NERIS_ENTITY_ID`, `NERIS_GRANT_TYPE`, `NERIS_CLIENT_ID`, `NERIS_CLIENT_SECRET`; for password flow also `NERIS_USERNAME`, `NERIS_PASSWORD`. See `.env.server.example`. |
| **Entity ID** | Stored per tenant: **`Tenant.nerisEntityId`**. Used for export and entity-scoped API calls. |
| **Export** | **`POST /api/neris/export`** — frontend sends payload; proxy forwards to NERIS API. |
| **Other endpoints** | `GET /api/neris/health`, `POST /api/neris/validate`, `GET /api/neris/debug/entities`, `GET /api/neris/debug/entity-check`, `GET /api/neris/debug/incident` (see `docs/system_architecture.md`). |

**Do this now:** Use the proxy and `Tenant.nerisEntityId`; keep secrets in env only.  
**Do this later:** Don’t add new NERIS endpoints or auth methods without approval.

---

## Fire Recovery USA (NERIS billing handoff)

| Item | Details |
|------|--------|
| **Status** | In progress / planned — UX and screens: [plans/FIRE_RECOVERY_INCIDENT_BILLING_UX_PLAN.md](plans/FIRE_RECOVERY_INCIDENT_BILLING_UX_PLAN.md). Vendor API: [FIRE_RECOVERY_USA_API_REFERENCE.md](procedures/FIRE_RECOVERY_USA_API_REFERENCE.md). |
| **Vendor docs** | [https://doc.firerecoveryusa.com/](https://doc.firerecoveryusa.com/) — **Add NERIS Incident for Billing** (confirm exact title in portal). The portal is browser-rendered; copy endpoint details into the reference doc. |
| **Secrets** | API keys in `.env.server` (or approved per-tenant secrets strategy). Not in `DepartmentDetails.payloadJson`. |
| **Support** | support@firerecoveryusa.com |

**Do this now:** Read the reference procedure; fill the “API details to capture” table from the vendor site before locking request/response shapes in code.  
**Do this later:** Keep this section and the reference doc aligned with shipped routes and env vars.

---

## NEMSIS (EMS reporting)

| Status | Notes |
|--------|--------|
| **Demo build in progress; not certified** | FireUltimate has its own EHR (patient care report) under Reporting > EMS, built for Kankakee FD. Fields are stored under NEMSIS 3.5.1 element IDs. A **draft** NEMSIS XML download exists (`GET /api/ems/reports/:id/nemsis.xml`, "NEMSIS XML" button in the chart, built 2026-11-29); it is **not** validated against the XSD or Illinois Schematron, and there is no IDPH submission. |

- **Plan:** [plans/ems-ehr-build-plan.md](plans/ems-ehr-build-plan.md). Sources and the Illinois field list: `docs/ems/`.
- **Who collects the data:** IDPH Prehospital Data Program (77 Ill. Adm. Code 515.350), NEMSIS 3.5.1 only since 2026-09-01, EMS and DEM datasets, at least monthly.
- **Approval path (later):** NEMSIS TAC "Collect Data" compliance, then IDPH validation against the Illinois Schematron, then IDPH submission credentials.
- **Code:** `server/modules/ems.mjs` (tables `EmsReport`, `EmsReportChange`, `EmsListItem`, `EmsAgencySettings`, `EmsAccessLog` (who opened or exported a chart), `EmsSubmission` (state submission history, used from Stage 8.2)), `src/pages/ems/`, `src/ems/`.

**Do this now:** Demo only, made-up patients only. Do not add calls to NEMSIS or IDPH services.  
**Do this later:** The export, validation and submission steps in the plan's "Later" list; HIPAA work before any real patient data. Update this section and `docs/incident-lifecycle.md` then.

---

## Email and text messaging (alerts and group messages)

| Status | Notes |
|--------|--------|
| **Built on staging (Stages 7–10 Done); production = Stage 11** | Bell alerts, email/text outbox, phone verify, and group/person conversations are live on staging. Production release follows [procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md](procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md). Inbound CAD email is separate (`POST /api/cad/inbound-email`). |

- **Plan:** [plans/canvases/groups-permissions-messaging-plan.canvas.tsx](plans/canvases/groups-permissions-messaging-plan.canvas.tsx) (Stages 7–8 and 10 built; Stage 11 Release). Decided 2026-11-30; channel defaults and groups-or-people locked 2026-12-14.
- **Email provider:** Resend. Sends from the `fireultimate.app` domain (SPF and DKIM records in Cloudflare DNS). Called with `fetch` (`POST https://api.resend.com/emails`); no npm package. Outbox worker runs about every 15 s.
- **Text provider:** Twilio, one account owned by Fire Ultimate.
  - US carriers require A2P 10DLC registration: one brand (Fire Ultimate) and one "Account notifications" campaign.
  - One Messaging Service with Advanced Opt-Out on, so STOP replies are handled by Twilio.
  - **One phone number per department.** The number and a monthly text limit per department are set by Fire Ultimate through a platform admin-key route.
  - **2026-12-11:** A2P 10DLC campaign is **approved** and the messaging number shows **Registered** in Twilio.
- **Secrets:** environment variables only (`.env.server` locally, Render on staging and production). Never in the frontend and never in `DepartmentDetails.payloadJson`. Names: `MESSAGING_MODE`, `RESEND_API_KEY`, `EMAIL_FROM`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` (listed in `.env.server.example`).
- **Safety switch:** `MESSAGING_MODE=log` records each email or text in the outbox table and the server log without sending it. Staging and the first production deploy stay in `log` until the operator runs one test text.
- **Consent:** members choose email and text per alert in Settings > Notifications. Text needs a confirmed phone (a 6-digit code). Texts are a convenience, not a replacement for dispatch paging. `message.new` defaults to bell + email + text on.
- **Conversations:** Messaging > View/Create Messages. A thread is to groups **or** to named people, not both. Group threads follow live membership.
- **Later:** Twilio delivery and inbound webhooks. They need new public routes, which is an auth change that needs approval.

**Do this now:** Stage 11 section G for **cifpdil** — copy Resend/Twilio vars from staging Render onto production, set cifpdil `smsFromNumber`, flip `MESSAGING_MODE=live`, one controlled live send. Checklist: [procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md](procedures/GROUPS_MESSAGING_STAGE11_RELEASE_CHECKLIST.md) §G.  
**Do this later:** Mark this section "Integrated / live" when cifpdil is deliberately on `MESSAGING_MODE=live` and G is checked off.

---

## ESO (research only — not an integration)

| Status | Notes |
|--------|--------|
| **Parked / research** | ESO EHR features (agency forms, auto-generated narratives) noted 2026-12-11 for competitive / product research. Not a Fire Ultimate connector. PRIORITY **F9**. Compare later to Narrative Builder (N14). |

**Links (operator, 2026-12-11):** [Agency forms intro](https://www.eso.com/introducing-agency-forms-for-eso-ehr/), [ESO EHR other videos / help](https://www.esosuite.net/fileserver/api/public/TrainingMaterials/AllHelpSets/Content/ESO_MoreResourcesTab/Content/MoreResourcesTab/EHR/EHR_OtherVideos.htm).

**Do this now:** Leave parked. Do not add ESO APIs, tables, or UI.  
**Do this later:** If scheduled, start with a short research note, then an approved plan.

---

## PSTRAX (research only — future integration)

| Status | Notes |
|--------|--------|
| **Parked / research** | Local departments use **PSTRAX**. No demo seen yet; how it works (API, export, equipment/training data, auth) is unknown. Parked 2026-12-11 as a future integration and selling point. PRIORITY **F10**. |

**Do this now:** Leave parked. Gather vendor docs and a demo before any plan or code.  
**Do this later:** When scheduled, add a discovery plan, then update this section before any schema or routes.

---

## Summary table

| System | Integrated? | Where to look |
|--------|-------------|----------------|
| CAD | No | — |
| NERIS | Yes | `server/neris-proxy.mjs`, `Tenant.nerisEntityId`, `POST /api/neris/export` |
| Fire Recovery USA | In progress / planned | [procedures/FIRE_RECOVERY_USA_API_REFERENCE.md](procedures/FIRE_RECOVERY_USA_API_REFERENCE.md) |
| NEMSIS | Demo EHR; draft XML download only (not validated); no submission | [plans/ems-ehr-build-plan.md](plans/ems-ehr-build-plan.md), `server/modules/ems.mjs` |
| Resend (email) and Twilio (text) | No (planned; A2P campaign approved, number Registered 2026-12-11) | [plans/canvases/groups-permissions-messaging-plan.canvas.tsx](plans/canvases/groups-permissions-messaging-plan.canvas.tsx), PRIORITY F7 |
| ESO | No (parked research) | PRIORITY F9; repair-plan Parked & future |
| PSTRAX | No (parked research; future integration) | PRIORITY F10; repair-plan Parked & future |

---

## Related docs

- **Architecture:** `docs/system_architecture.md`
- **Data model (tenant, entity ID):** `docs/data_model.md`
- **When reports and exports happen:** `docs/incident-lifecycle.md`
