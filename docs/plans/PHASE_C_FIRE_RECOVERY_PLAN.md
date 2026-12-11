# Phase C — Fire Recovery billing go-live plan

**Status:** Wave 8 production release is done. One real Crescent bill was accepted. Tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2` (run `2026-006`). Recovery Hub shows that run as a Draft (expected early status per Eric Hoffmann 2026-12-11). Wave 5b still waits. Nov 17 follow-up: A2/A4/A5/A6 answered; **A3 (Is Resident No) still with Fire Recovery development**. The plan stays here until A3 closes and the operator says to archive it.
**Updated:** 2026-12-11, morning America/Chicago.

**Next agent:** stay on `submenu/neris-golive-cifpd` unless asked to switch. Read `agent-handoffs/branches/submenu--neris-golive-cifpd/sessions/2026-11-13-wave8-session.md`. Do not click Confirm and send on this Mac. Do not send another live bill unless the operator asks.
**Target:** first real production bill is sent. Remaining vendor display item is Is Resident No (A3). Cleared-time blank is with Fire Recovery if it continues.
**Branch:** `submenu/neris-golive-cifpd`. Production `main` includes this branch through `b60eb44`. Practice history: `cursor/stage-b-foundation-b5ff`.

**Still open after the 2026-11-13 release (updated 2026-12-11):**
1. ~~Merge foundation-only commits onto staging~~ — done via PR #43, then PR #44 to `main`.
2. Wave 5b — older-incident NERIS re-export check (operator asks first).
3. ~~Wave 8 production release + one real bill~~ — bill sent. Recovery Hub status is Draft, not a finished invoice.
4. ~~Park vendor follow-ups for commercial mark / lost tracking ID / billing status timing~~ — answered 2026-12-11 (see §13a). Commercial mark stays Recovery Hub manual until API fields ship.
5. ~~Ask Fire Recovery about `ClearedDateTime`~~ — answered 2026-12-11 (ISO should work; they fix if blank continues). **Still open:** Is Resident No (`Isresident: false`) with their development team — do not change that mapping until they finish or ask.

> **When this plan is complete:** move this file to `docs/plans/completed/PHASE_C_FIRE_RECOVERY_PLAN.md` (create the folder if it does not exist) using `git mv`. Then update every link to it (`agent-handoffs/branches/cursor--stage-b-foundation-b5ff/ACTIVE_CONTEXT.md`, `docs/plans/task-2-multitenant-domain-plan.md`, the latest session note) and commit. "Complete" means §12's done list is fully checked and one real production bill has a tracking ID.

---

## 0. How to use this plan (read first, every agent)

1. Before editing anything, read:
   - `cursoragent-context.md`
   - `.cursor/project-context.md`
   - `agent-handoffs/branches/cursor--stage-b-foundation-b5ff/ACTIVE_CONTEXT.md`
   - `docs/plans/security-remediation-plan.md` (Status line)
   - this plan
   - `docs/procedures/FIRE_RECOVERY_USA_API_REFERENCE.md`
2. Work one wave at a time (§9). After each wave:
   - Run `npm run lint`, `npm run build`, and `npm test` from `/Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0`.
   - Tick the wave's boxes here.
   - Add a line to §15 (Progress log).
   - Commit and push.
3. When a decision changes, update §3 in this file, then record it in the repair-plan canvas copy (`docs/plans/canvases/repair-plan.canvas.tsx`, Stage C steps 10–18 and the Decisions table) and in `docs/plans/task-2-multitenant-domain-plan.md`.
4. **Never:**
   - Submit to Fire Recovery from staging with any department ID other than `FD12345678`.
   - Put Fire Recovery usernames or passwords in chat, docs, code, tests, or `DepartmentDetails.payloadJson`.
   - Log billing payloads; they contain names, addresses and insurance details.
   - Commit screenshots that show real people.
   - Change the Prisma schema, migrations, or authentication/authorization code without the operator's explicit approval (§14).
5. The operator (Jeremy) is new to coding. Give him numbered steps with the exact screen, the exact button, the exact text to type, and what he should see. Terminal steps always start with `cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0`.
6. All times are 24-hour, app-wide.

---

## 1. Goal, timeline, stop rule

| When | What | Who |
|---|---|---|
| Sunday evening | Waves 1–6 built on the practice branch, tested, promoted to staging | Agent |
| Sunday night / Monday morning | Wave 7 staging sandbox test (§11.2) | Operator, with agent |
| Monday, any time | Send the Fire Recovery email (§13) | Operator |
| Monday, during the day | Wave 8 production release + one real bill (§11.3) | Both |

**Stop rule:** if the staging sandbox test has not fully passed by about **12:00 Monday**, go-live moves to a later day. Untested billing is never released. Production can still receive Stage B on Monday, but only with Fire Recovery switched off (`FIRE_RECOVERY_MODE` unset).

**Operator availability:** Sunday evening and all day Monday.

**Already confirmed (2026-11-01):**
- Crescent's billing agreement and fee schedule with Fire Recovery are signed and set up.
- Fire Recovery's Welcome email (in `support@fireultimatehq.com`) contains an "RH public API" username and password. "RH" means Recovery Hub. The API address is `https://process.firerecoveryusa.com`; the app already uses it by default (`server/fireRecoveryClient.mjs`). Whether this login is for the sandbox only or also for real bills is unknown (in the vendor email).
- `FIRE_RECOVERY_CREDENTIAL_KEY` does **not** exist on `fireultimate-api-staging` or on `fireultimate-api-prod`.

---

## 2. What exists today (verified in code, 2026-11-01)

| Piece | Where | State |
|---|---|---|
| Vendor HTTP client (login, Add NERIS Incident, billing status) | `server/fireRecoveryClient.mjs` | Works. No time limits. Accepts any reply that has a TrackingId (does not check `Status === 1`). |
| Payload mapping | `server/fireRecoveryMapping.mjs` | Sends only `CostRecovery` with `Parties: []`. Reads `body.formValues` from the export receipt, which has none (see §2.1). `PrincipleIncidentType` keeps only the part before the first colon (e.g. `MEDICAL`). |
| Routes | `server/neris-proxy.mjs` about lines 3772–4290 | `GET/PATCH /api/fire-recovery/settings`, `GET /api/fire-recovery/incidents`, `GET /api/fire-recovery/incidents/:callNumber`, `POST /api/fire-recovery/submit`, `POST /api/fire-recovery/billing-status` |
| Permissions | `server/auth/permissions.mjs` lines 13–15, 106–114 | `billing.view` (list/detail), `billing.submit` (submit + billing status), `billing.settings` (settings). All admin by default; grantable in Admin Functions. |
| Password encryption | `server/crypto/secretBox.mjs` | `enc:v1:` AES-256-GCM using Render setting `FIRE_RECOVERY_CREDENTIAL_KEY`. If the key is missing, saving a password fails. |
| Billing row | Prisma `FireRecoveryIncidentBilling` (`prisma/schema.prisma` lines 40–68) | One row per tenant + call number: `trackingId`, `lastSubmitAt`, `lastSubmitOk`, `lastSubmitError`, invoice fields, `billingFetchedAt`. **No status column.** |
| Send button | `src/App.tsx` about line 6036–6066, NERIS **Export Details** page (`/reporting/neris/exports/:callNumber`) | "Send to Fire Recovery" posts immediately: no preview, no confirm, no lock. |
| Lists | `src/pages/FireRecoveryIncidentsPage.tsx`, `src/pages/FireRecoveryIncidentDetailPage.tsx`, `src/api/fireRecovery.ts`; queue column `src/App.tsx` about line 5877 | Shows `-` or `DataSent`. Detail has an Update (billing status) button. |
| Settings screen | `SetupFireRecoveryPanel`, `src/App.tsx` about line 12227 (Admin Functions → Setup/Configuration → Fire Recovery) | Department name, API username, password. |
| Person/Owner section of the NERIS report | `src/pages/NerisReportFormPage.tsx` (`person_owner_persons_json`, `person_owner_owners_json`) | People and owners stay. The vehicle section and the owner Insurance Company field were removed on 2026-11-02 (operator). Billing vehicle, insurance, and law-enforcement number come only from Motor Vehicle Collision. |
| Required-field admin | `NerisRequiredFieldsAdminPage`, `src/App.tsx` about line 6398; stored as `nerisRequiredFieldOverrides` (list of field IDs) in department details | Can only *add* required fields. |
| Tests | `server/auth/sessions.test.mjs` (permissions, encryption, tenant isolation for billing) | No vendor success/failure/timeout tests. |

### 2.1 Bugs that must be fixed during this plan

1. **Billing receives none of the report's answers.** `writeNerisExportReceipt` (`server/neris-proxy.mjs` about line 2973) stores `JSON.stringify(payload)`, and `payload` is the NERIS API payload (`base`, `incident_types`, `dispatch`, …). It does not contain the report's `formValues`. `buildNerisIncidentForBillingPayload` reads `body.formValues`, so every report-based value is blank. Fix in Wave 3 (§7.1).
2. **A failed retry hides a real bill.** The submit `catch` block sets `lastSubmitOk: false` on a row that may already have a good `trackingId`. Fix in Wave 4.
3. **Any error after Fire Recovery accepted the bill is stored as "failed."** Staff would retry and bill twice. Fix in Wave 4 ("Needs review").
4. **No time limits** on vendor calls. Fix in Wave 4.
5. **Success check too weak.** The client must require `Done["API Response"].Status === 1` **and** `Done.TrackingId`. Fix in Wave 4.
6. **Person/Owner vehicle links use list positions** (`person:0`, `owner:1`). Deleting a person (`NerisReportFormPage.tsx` about line 7637) does not update vehicles, so links shift. This matters for "Copy from report" (Wave 2). Copy must resolve names at copy time, and never store these position refs in billing data.

---

## 3. Decisions (final as of 2026-11-01; supersede earlier chat notes)

| ID | Topic | Decision |
|---|---|---|
| D-1 | Go-live | One real Crescent bill from production on Monday Nov 2; stop rule in §1 |
| D-2 | Billable incidents | Only when the primary **or any additional** NERIS incident type is one of: `MEDICAL: INJURY: MOTOR_VEHICLE_COLLISION`, `HAZSIT: HAZARD_NONCHEM: MOTOR_VEHICLE_COLLISION`, `RESCUE: TRANSPORTATION: MOTOR_VEHICLE_EXTRICATION_ENTRAPPED` (labels as in `src/nerisMetadata.ts` lines 217, 261, 300; match on the stored value, whatever separator it uses) |
| D-3 | Sandbox safety | Render setting `FIRE_RECOVERY_MODE`: `sandbox` = always send `FD12345678`; `live` = send the department's NERIS Entity ID and refuse `FD12345678`; unset/anything else = refuse every submit. No database change |
| D-4 | Where billing data is entered | A new **Fire Recovery Billing** tab inside the NERIS report, laid out like Recovery Hub's "Create New Motor Vehicle Incident" form (§5). Saved with the report. No database change for the form itself |
| D-5 | Changes after export | Only an admin adds missing billing info later: admin unlocks the Exported report, edits the Fire Recovery Billing tab, and exports to NERIS again. Billing is blocked while the report is not Exported |
| D-6 | Person/Owner tab | Updated 2026-11-02 (operator): remove the owner Insurance Company field and the Vehicle / Add Vehicle section. People and owners stay. Copy from Person/Owner copies name, phone, and address only. Is Owner / Is Driver checkboxes stay cancelled. |
| D-7 | Party | A party is one billing card: name and address, insurance, vehicle. No driver/owner concept, matching Recovery Hub. A parked car's owner is entered as that vehicle's party |
| D-8 | Copy from report | A "Copy from Person/Owner" button pre-fills party cards from the Person/Owner/Vehicle section; staff edit after copying |
| D-9 | Required fields | App defaults follow Fire Recovery's minimum list (§4, §6). **Is Resident is required for Crescent** (local ordinance: residents are not billed directly), set as Crescent's department setting; Fire Recovery itself does not require it. An admin can change any billing field between Required / Recommended / Optional in Admin Functions |
| D-25 | Form Filed By | The person who submitted the NERIS report (the export receipt's exporting user) |
| D-26 | Run Number | Our incident/run number (`incident_internal_id`), sent in both `IncidentNumber` and `IncidentID` |
| D-27 | Dates and law enforcement | Department local time with no time zone; one law enforcement report number |
| D-10 | Incomplete billing info | Fire Recovery submit is blocked, with a list of what is missing. NERIS export is **never** blocked by billing fields |
| D-11 | Uninsured | A per-party "Uninsured" checkbox waives the insurance company requirement. The party is still sent; Fire Recovery decides |
| D-12 | Run type | Motor Vehicle Incident or Commercial Trucking Incident. Each party also has a Commercial vehicle checkbox and DOT number |
| D-13 | Is Resident meaning | The person lives in the fire district. Always sent; Fire Recovery then bills only insurance |
| D-14 | At Fault | Optional Yes/No per party |
| D-15 | NERIS code | Recovery Hub now asks for a **NERIS Code** (not NFIRS). Pre-fill from the report's primary incident type, editable on the tab; send the full value |
| D-16 | Narrative and units | Sent (Fire Recovery's docs ask for them) |
| D-17 | Unclear vendor reply | Status "Needs review: check Recovery Hub"; resending is blocked until an admin resolves it (§7.4) |
| D-18 | Double billing | One submission per incident. Once a tracking ID exists, the app never sends that incident again; corrections happen in Recovery Hub |
| D-19 | Older incidents | Exports written before the server receipt existed do not count. Export Details offers "Export to NERIS again, then bill". There is no override that skips the receipt |
| D-20 | Who submits | Admins, plus officers when Crescent's admin grants both "Send a NERIS report for billing" and "View billing information" |
| D-21 | Billing status refresh | Manual only (Update button) at launch |
| D-22 | Where status shows | Export Details page, Fire Recovery list/detail, and the queue's Fire Recovery column |
| D-23 | Vendor email | Send now (§13), test results follow later |
| D-24 | Billing reads the report from the locked draft | See §7.1 |

---

## 4. Vendor facts (full copy: `docs/procedures/vendor/fire-recovery-usa-api-collection-2026-11-01.json`)

- **Endpoint:** `POST https://process.firerecoveryusa.com/Primary/restapi/rhpublicapi/flows/v2apis/incidents/rms/addincident`, Bearer JWT from `POST /Primary/REST/AccountService/LoginAndGetJWTToken`. Get a fresh token before each call.
- **Success:** `{"Done":{"API Response":{"ErrorCode":null,"Status":1,"Message":"Success"},"TrackingId":"<uuid>"}}`.
- **Required fields:** the vendor marks none in the API docs and lists no `InvolvementType` values. Recovery Hub's screen marks red = required and orange = recommended (§5). We follow §6.
- **Dates:** `YYYY-MM-DDTHH:MM:SS` with no time zone, in the department's local time (confirmed by the operator 2026-11-01).
- **Law enforcement:** one report number only (operator, 2026-11-01).
- **Fire Recovery's minimum fields (operator, 2026-11-01):**
  - **Required:**
    - Form Filed By (the person who submitted the NERIS report)
    - Run Date
    - Time Alarm Received
    - Time Call Cleared
    - Run Number
    - Total Personnel On-Scene
    - Incident Location (street, city, state, zip)
    - at least one party, each with first name, last name, full address, insurance company, and vehicle make and model
  - **Not required:** party phone, party email, Is Resident, policy number, insurance contact number, license plate, At Fault, Law Enforcement Agency Report Number, NERIS code.
  - **Crescent's choice:** Is Resident is required for Crescent only (ordinance; D-9). This is Crescent's department setting, not the app-wide default.
- **Lost tracking ID:** Get Incident Tracking Id still needs a SubscriptionKey we don't have, so "Needs review" is resolved by hand in Recovery Hub (`https://therecoveryhub.com/users/login`).
- **Billing status example:** strings, e.g. `"InvoiceAmount": "2564.00"`, `"InvoiceStatus": "Payment Received"`.
- **Not used now:** attachments, bulk status, payment reconciliation, totals, invoices, inspections.

---

## 5. Fire Recovery Billing tab — UI spec (mimic Recovery Hub)

**Reference image (blank form, no personal data):** `docs/plans/assets/phase-c-fire-recovery/recovery-hub-create-motor-vehicle-incident-blank.png`. Commit only blank or sandbox screenshots to that folder.

### 5.1 Where it appears

- A new section/tab in the NERIS report (`src/pages/NerisReportFormPage.tsx`) titled **Fire Recovery Billing**, placed after Person/Owner.
- **Shown only** when D-2 matches (primary or any additional type). When hidden, saved billing data is kept but not sent.
- **Read-only** whenever the report is In Review or Exported, like every other section. An admin unlocks to edit (D-5).

### 5.2 Layout (top to bottom, same order and labels as Recovery Hub)

**Header:** "Fire Recovery Billing — Create Motor Vehicle Incident for {Department name}". Next to it:
- a completeness chip (`STAT-CHIP`): "Ready to bill" (green) or "N required fields missing" (red).
- a legend: red bar = Required, orange bar = Recommended.

Use a 3px left/right bar on the input the way Recovery Hub does: red for Required, orange for Recommended. Colors come from existing CSS variables or the error and warning colors already used in the app.

**Run Type** (`QC` chips, single choice):
- Motor Vehicle Incident (default)
- Commercial Trucking Incident

(Recovery Hub also offers Structure Fire and Other; those are out of scope.)

**Form Filed By:** read-only (`RO-BOX`). This is the person who submitted the NERIS report (operator, 2026-11-01). The server takes it from the latest export receipt's `reportWriterName` (the exporting user's username), shown as that account's display name when one exists. Before the report is exported, the box shows "Filled in from the person who exports this report to NERIS."

**Incident Details** (3-column grid like Recovery Hub). All are `RO-BOX` (read-only, copied from the report) except where noted:

| Recovery Hub label | Source in the report | Notes |
|---|---|---|
| Run Date | `incident_onset_date` | Show as `MM/DD/YYYY` to match Recovery Hub |
| Time Alarm Received | `incident_time_call_arrival` (call arrival at dispatch; §14 Q3) | 24-hour `HH:MM` |
| Time Call Cleared | `incident_time_clear`, otherwise the latest Resources unit clear time, otherwise Incident Times unit clear time | 24-hour |
| Run Number | `incident_internal_id` (Crescent incident number, e.g. `26-079`) | Confirmed (§14 Q4) |
| Law Enforcement Agency Report Number | **Editable** text on Motor Vehicle Collision | Optional. The server uses only this billing field. A blank value stays blank. |
| Total Personnel On-Scene | Count of distinct people selected on Resources units that were not canceled en route (`resource_units_json`) | Show the count, and the names on hover |
| NERIS Code | **Editable** `DD-S` with the NERIS incident type list, pre-filled from `primary_incident_type` | D-15 |
| Incident Location | Read-only street, city, state, and ZIP | Core has those four parts for dispatch and for the incident, plus the existing single-line address. Filled Core parts win. Otherwise the single line is parsed only when it has at least three comma parts. A Same as dispatch button copies dispatch into the incident parts. Typing on Motor Vehicle Collision does not write back to Core. |

**Buttons:**
- "Copy from Person/Owner" (D-8). Creates one party per Person/Owner **vehicle** that has persons involved.
  - Name and address come from the first listed person.
  - Make, model, plate, VIN and year come from the vehicle.
  - Insurance company, policy number and insurance contact (`insuranceCompanyPhone`) come from the vehicle.
  - Uninsured comes from the vehicle.
  - If the tab already has parties, ask "Replace the current parties?" with Replace / Cancel.
- "Add Party" adds an empty party card.

Recovery Hub's "How many parties are involved?" dropdown is replaced by Add Party / Delete This Party, which do the same job.

**Party Details:** one grey card per party titled "PARTY 1", "PARTY 2", …, with three columns and a red "Delete This Party" button at the bottom (asks for confirmation):

| Column | Field | Input | Default requirement |
|---|---|---|---|
| Name and Address | First Name | text | Required |
| | Last Name | text | Required |
| | Party Address: Street, City, State, Zip | 4 text boxes (vendor wants separate fields) | Required (all four) |
| | Party Phone | text | Recommended |
| | Party Email | text | Optional |
| | Is Resident? | `DD-S` Yes / No | Recommended by default; **Required for Crescent** (D-9, §6) |
| Insurance | Uninsured | checkbox | — (when checked, insurance fields are not required) |
| | Insurance Company / Liable Party | text | Required unless Uninsured |
| | Policy Number | text | Recommended |
| | Insurance Contact Number | text | Recommended |
| Vehicle | Vehicle Make | text | Required |
| | Vehicle Model | text | Required |
| | Vehicle Year | text | Optional |
| | License Plate | text | Recommended |
| | VIN | text | Recommended |
| | Other Vehicle Details | text | Optional |
| | At Fault Party | `DD-S` Yes / No / blank | Optional |
| | Commercial vehicle | checkbox | Optional; shown for every run type |
| | DOT Number | text, shown when Commercial vehicle is checked | Optional |
| | Company Name | text, shown when Commercial vehicle is checked | Optional |

Recovery Hub uses one "Vehicle Make & Model" box. We keep two boxes side by side under that heading, because the API has separate `VehicleMake` and `VehicleModel`.

**Not copied from Recovery Hub (later):**
- Attachments drop zone
- POP Score (probability of payment)
- Validate address
- Search Incidents

### 5.3 Print and admin parity (required by `cursoragent-context.md` 42b/42c)

- Print summary: add a "Fire Recovery Billing" block that lists run type, law enforcement number, NERIS code, and each party's filled fields.
- Admin Functions → Reporting → NERIS Required Fields: add a **"Fire Recovery Billing"** group (§6).

---

## 6. Requirement levels (D-9, D-10)

**Default levels.** The app-wide default follows Fire Recovery's minimum list (§4), with Recovery Hub's orange fields as Recommended. Each department's admin can change any row. "Party" rows apply to every party.

| Key | Label | App default | Crescent setting |
|---|---|---|---|
| `fr.lawEnforcementNumber` | Law Enforcement Agency Report Number | Optional | Optional |
| `fr.nerisCode` | NERIS Code (uses the Core primary incident type; not shown on the tab) | Optional | Optional |
| `fr.party.firstName` | First Name | Required | Required |
| `fr.party.lastName` | Last Name | Required | Required |
| `fr.party.address` | Party Address (street, city, state, zip) | Required | Required |
| `fr.party.phone` | Party Phone | Recommended | Recommended |
| `fr.party.email` | Party Email | Optional | Optional |
| `fr.party.isResident` | Is Resident? | Recommended | **Required** (ordinance) |
| `fr.party.insuranceCompany` | Insurance Company / Liable Party | Required (waived by Uninsured) | Required (waived by Uninsured) |
| `fr.party.policyNumber` | Policy Number | Recommended | Recommended |
| `fr.party.insuranceContact` | Insurance Contact Number | Recommended | Recommended |
| `fr.party.vehicleMake` | Vehicle Make | Required | Required |
| `fr.party.vehicleModel` | Vehicle Model | Required | Required |
| `fr.party.licensePlate` | License Plate | Recommended | Recommended |
| `fr.party.vin` | VIN | Recommended | Recommended |
| `fr.party.atFault` | At Fault Party | Optional | Optional |

**Crescent's Is Resident setting:** an admin sets "Is Resident? = Required" in Admin Functions → Reporting → NERIS Required Fields → Fire Recovery Billing. Do it on staging before the Wave 7 test (§11.2 step 2) and on production before the first real bill (§11.3 step 3).

**Always required, not adjustable (Fire Recovery's minimum):**
- Form Filed By (comes from the NERIS export).
- At least one party.
- The call details: Run Date, Time Alarm Received, Time Call Cleared, Run Number, Total Personnel On-Scene (more than 0), and Incident Location with street, city, state and zip. If any is blank, the tab shows "Fix this in the report's {section} section", with a link.

**Storage:**
- Department details JSON key `fireRecoveryFieldRequirements`, shaped like `{ "fr.party.isResident": "required", ... }`.
- Missing keys use the defaults above.
- This is a non-secret setting, so it is allowed in `DepartmentDetails.payloadJson`.
- Edited in the new "Fire Recovery Billing" group of the NERIS Required Fields admin page, with a Required / Recommended / Optional `DD-S` per row.
- Saving needs `settings.department` (the existing rule for department details).

**Enforcement:**
- **Browser:** markers, the completeness chip, and the NERIS **Validate** button. On a motor-vehicle report, Validate lists missing Required billing fields and stays on Draft until they are filled. Form Filed By is left off that list because it is filled from the person who exports. The **Export** button still does not check billing fields (D-10).
- **Server:** the preview and submit routes recompute missing Required fields from the same defaults plus the department's settings, and refuse with the list.
- Put the defaults and the "find missing fields" logic in **one shared module**, `src/fireRecovery/billingRequirements.ts` (or `.mjs`). Both the browser and the server import it, so they can't disagree.
- Recommended fields never block; the preview lists them as "Recommended, missing".

---

## 7. Server design

### 7.1 Data source for billing (fixes bug 2.1.1; D-24)

At preview/submit time the server:
1. Finds the latest export receipt for the call number (`NerisExportHistory` with `attemptStatus: "success"` and `responseDetail` starting with `SERVER_EXPORT_RECEIPT`), as today. No receipt means: "Export this report to NERIS first."
2. Loads the **server-saved report** (`NerisDraft` for tenant + call number) and requires `payload.reportStatus === "Exported"`. Otherwise: "This report was unlocked after export. Export it to NERIS again before billing."
   - The server already refuses edits to Exported reports, so the draft's `formValues` equal what was exported.
   - Confirm in code where `formValues` sit inside `NerisDraft.payload`.
3. Builds the Fire Recovery payload from the draft's `formValues` plus `fire_recovery_billing_json`, and takes `NerisIdIncident` from the receipt's `nerisId`.

Do not change the receipt format (security fix 5 area).

### 7.2 Billing data in the report

- Stored as one form value, `fire_recovery_billing_json`: a JSON string, the same pattern as `person_owner_vehicles_json`.
- Add the matching metadata entry in `src/nerisMetadata.ts` (sectionId `fireRecoveryBilling`) so print summary, change history labels and the required-fields admin can find it.
- **Shape (TypeScript):**

```ts
type FireRecoveryBilling = {
  version: 1;
  runType: "MOTOR_VEHICLE" | "COMMERCIAL_TRUCKING";
  lawEnforcementReportNumber: string;
  nerisCode: string;            // full NERIS incident type value; "" = use primary_incident_type
  parties: Array<{
    id: string;                 // random id (crypto.randomUUID); never a list position
    firstName: string; lastName: string;
    street: string; city: string; state: string; zip: string;
    phone: string; email: string;
    isResident: "" | "YES" | "NO";
    uninsured: boolean;
    insuranceCompany: string; policyNumber: string; insuranceContactNumber: string;
    vehicleMake: string; vehicleModel: string; vehicleYear: string;
    licensePlate: string; vin: string; otherVehicleDetails: string;
    atFault: "" | "YES" | "NO";
    commercialVehicle: boolean; dotNumber: string; companyName: string;
  }>;
};
```

- **NERIS export must ignore this field.** Check that `buildIncidentPayload` (`server/neris-proxy.mjs` about line 1077) does not copy unknown form values into the NERIS payload.
- **Change history:** add the label "Fire Recovery Billing" for `fire_recovery_billing_json`.

### 7.3 Mapping (`server/fireRecoveryMapping.mjs`, rewrite)

| Vendor field | Value |
|---|---|
| `NERISDepartmentId` | D-3: `FD12345678` in sandbox mode, otherwise `Tenant.nerisEntityId` |
| `DepartmentName` | `Tenant.fireRecoveryDepartmentName` |
| `incident.IncidentID` | Run Number (`incident_internal_id`), the same value as `CostRecovery.IncidentNumber`. Recovery Hub shows only one Run Number box |
| `incident.IncidentType` | NERIS code (D-15), full value |
| `incident.IncidentTypeDescription` | readable label of that NERIS code |
| `incident.AlarmDateTime` | Run Date + Time Alarm Received, `YYYY-MM-DDTHH:MM:SS` local |
| `incident.FirstUnitOnSceneDateTime` | `incident_time_unit_on_scene` (or earliest unit on-scene time) |
| `incident.ClearedDateTime` | `incident_time_clear` |
| `incident.CanceledInRoute` | true only if every unit was canceled en route |
| `incident.Location` | street, city, state, zip; `LocationID` = call number |
| `incident.Stations.Station` | first unit's station, if known; else omit |
| `incident.Narrative` | the report narrative fields joined (`narrative`, `narrative_outcome`, `narrative_obstacles`), trimmed |
| `incident.IncidentActionsTaken[]` | from `incident_actions_taken` (code + label) |
| `incident.RespondingUnits[]` | from `resource_units_json`: `UnitNumber`, `UnitTypeCode`/`UnitTypeDescription`, on-scene/clear times, `UnitCanceledEnRoute` |
| `incident.Occupancydata` | omit for vehicle incidents |
| `CostRecovery.PrincipleIncidentType` | same NERIS code as `IncidentType`. Fix today's cut-at-the-first-colon bug |
| `CostRecovery.NerisIdIncident` | receipt `nerisId` |
| `CostRecovery.IncidentNumber` | Run Number (`incident_internal_id`) |
| `CostRecovery.LawEnforcementNumber` | Motor Vehicle Collision law-enforcement number, else "" |
| `CostRecovery.CatchCreated` | submit time, `YYYY-MM-DDTHH:MM:SS` local |
| `CostRecovery.TotalPersonnelOnScene` | §5.2 count |
| `CostRecovery.FiledBy` | the NERIS exporter (receipt `reportWriterName`), with first/middle/last from that account's display name, else the username split |
| `CostRecovery.Parties[].Party` | per party: `First`, `Last`, `Address`, `City`, `State`, `Zip`, `Phone`, `Email`, `Isresident` (YES → true), `AtFault` (YES → true), and `Vehicle` with `VehicleMake`, `VehicleModel`, `VehicleYear`, `LicensePlate`, `VehicleVIN`, `VehicleOther`, `InsuranceCompanyName` ("" when uninsured), `PolicyNumber`, `InsuranceContactNumber`, `CommercialVehicle`, `DOTNumber`, `CompanyName`, and `Owner: false`. Omit `SSNumber`, `PartySSN` and `DOB` (we don't collect them). Leave `InvolvementType` and `InvolTypeDescript` "" until the vendor answers |

- **Time zone:** send the department's local time, as typed on the report, with no offset (confirmed). If a stored time is in UTC, convert it using the export's `clientUtcOffsetMinutes`, else America/Chicago.
- **Commercial trucking (D-12):** sent as `CommercialVehicle` per party. Ask the vendor how a Commercial Trucking run type is flagged.
- **Tests:** keep the mapping a pure function, `buildFireRecoveryPayload(formValues, receipt, tenant, submitter, mode)`, with unit tests.

### 7.4 Submit flow and statuses

**New/changed routes.** Changes to `permissions.mjs` need approval (§14 Q2).

| Route | Permission | Purpose |
|---|---|---|
| `POST /api/fire-recovery/preview` | `billing.submit` | Returns the readable preview, the exact payload, the department ID and mode, the missing Required and Recommended lists, and a `previewHash` (SHA-256 of the payload JSON). Never calls the vendor. |
| `POST /api/fire-recovery/submit` | `billing.submit` | Body `{ callNumber, previewHash }`. The server rebuilds the payload; if the hash differs: "The report changed since the preview. Preview again." |
| `POST /api/fire-recovery/resolve-review` | admin only (role level ≥ admin) | Body `{ callNumber, outcome: "not_received" \| "received", trackingId? }`, used after the admin checks Recovery Hub |
| `POST /api/fire-recovery/billing-status` | `billing.submit` (unchanged) | Add time limit |

**Statuses** shown to staff:

| Status | Meaning |
|---|---|
| Not sent | No submission yet |
| Submitting | Lock held; vendor call in progress |
| Sent | `Status 1` + tracking ID saved |
| Failed | Fire Recovery clearly refused (HTTP 400–499 with an error message, or login refused). Nothing was billed. Safe to fix and resend |
| Needs review | Outcome unknown (time limit, network error, HTTP 500+, unreadable reply, 200 without `Status 1` + tracking ID). Resend blocked |
| Invoice status | After Update: vendor `InvoiceStatus` (e.g. "Payment Received") with amount due and paid |

**Submit steps (server):**
1. Check `FIRE_RECOVERY_MODE`, tenant login, D-2 type, §7.1 source, §6 required fields, and the `previewHash`.
2. **Take the lock atomically.** One conditional `updateMany`/`upsert` sets status Submitting only when the current status is Not sent or Failed and `trackingId` is empty. If 0 rows change, return 409 "Already sent, being sent, or needs review."
3. Get a JWT (time limit 20 s), then POST the bill (time limit 45 s), using `AbortController`.
4. Save the result as Sent / Failed / Needs review. **Never clear an existing `trackingId`.**
5. Never log the payload or the vendor reply body. Log only the call number, status and HTTP code.

**Stale lock:** if Submitting is older than 5 minutes, show it as Needs review.

**Status storage needs approval (§14 Q1):**
- **Option A (recommended):** add-only migration on `FireRecoveryIncidentBilling` with `submitStatus String @default("")` and `submitStartedAt DateTime?`. Optional second table `FireRecoveryAttempt` for attempt history (who, when, status, HTTP code, short message; no payload).
- **Option B (no migration):** status kept in `lastSubmitError` with a prefix (`SUBMITTING:`, `NEEDS_REVIEW:`) and the lock done by a conditional update on that column. It works, but it's fragile and harder to read.

### 7.5 Sandbox switch (D-3)

- Read `process.env.FIRE_RECOVERY_MODE` on every preview and submit.
- Sandbox mode:
  - Department ID is always `FD12345678`.
  - The preview and the Export Details panel show a yellow banner: "SANDBOX — Fire Recovery will not bill this."
- Live mode:
  - Department ID is `Tenant.nerisEntityId`, which must match `FD########`.
  - Refuse if it equals `FD12345678`.
  - The preview shows a red banner: "LIVE — this creates a real bill."
- Unset: preview works (shows "Fire Recovery is switched off on this server"); submit refuses.
- **Tests:** all three modes.

### 7.6 Older incidents (D-19)

- Export Details shows "Export to NERIS again, then bill" when the report is Exported but no server receipt exists.
- The button runs the same export the report page uses, then opens the preview.
- **Before building it (blocker), the operator and agent check on staging:**
  - What NERIS does when an already-exported incident is exported again: update or duplicate. This is security fix 5b.
  - Whether the export endpoint accepts a re-export of an Exported report.
  - If NERIS duplicates, stop and ask the operator.

---

## 8. Front-end design

- **Export Details** (`src/App.tsx` about line 6036): replace the instant "Send to Fire Recovery" with a **Fire Recovery panel**:
  - status chip, tracking ID, invoice status, amount due, amount paid, last updated
  - **Preview & Send** (needs `billing.submit`)
  - **Update billing status** (needs `billing.submit`)
  - **Resolve review** (admin, shown only in Needs review)
  - the missing-fields list with a link to the report's Fire Recovery Billing tab
  - the re-export button (§7.6)
- **Preview modal:**
  - mode banner (§7.5)
  - department ID that will be used
  - call details
  - each party as a readable card
  - "Recommended, missing" list
  - buttons **Confirm and send** and **Cancel**
  - While sending, disable both buttons and show "Sending…". Repeat clicks are ignored in the browser too.
- **Resolve review modal (admin):** text "Log in to Recovery Hub and search for run number {X}." Two choices:
  - "Fire Recovery has it": enter the tracking ID; status becomes Sent.
  - "Fire Recovery does not have it": status becomes Failed, which allows resending.
- **Queue column and Fire Recovery list:** show the statuses from §7.4 instead of only `-` / `DataSent`.
- Use existing button and chip classes. Use style codes from `cursoragent-context.md` §6 (`QC`, `DD-S`, `RO-BOX`, `STAT-CHIP`, `SEC-H`).

---

## 9. Waves (build order). Tick boxes as you go

Each wave: lint + build + test, commit, push, add a line to §15. Promote to staging only at the points marked **Promote**.

### Wave 0 — Planning (done)
- [x] Review, questions, vendor docs saved, decisions recorded, this plan in the repo.

### Wave 1 — Sandbox switch (§7.5)
- [x] `FIRE_RECOVERY_MODE` handling in the submit route; refuse when unset.
- [x] Mode and department ID returned by the settings GET (for display).
- [x] Tests: sandbox forces `FD12345678`; live refuses `FD12345678`; unset refuses.
- **Done when:** tests pass, and no code path can send a non-sandbox ID while the mode is `sandbox`.

### Wave 2 — Fire Recovery Billing tab (§5, §6)
- [x] Shared requirements module plus unit tests.
- [x] `fire_recovery_billing_json` metadata in `src/nerisMetadata.ts`.
- [x] Tab UI in `NerisReportFormPage.tsx`, shown only for the D-2 types and read-only when locked.
- [x] Copy from Person/Owner (resolve names at copy time; bug 2.1.6).
- [x] Print summary block.
- [x] Admin NERIS Required Fields: "Fire Recovery Billing" group saved as `fireRecoveryFieldRequirements`.
- [x] Confirm the NERIS export payload is unchanged (compare `buildIncidentPayload` output before and after on a test report).
- **Done when:** a two-party vehicle accident can be filled, saved, printed and exported to NERIS with billing fields empty, and the chip shows what is missing.

### Wave 3 — Mapping and data source (§7.1–7.3)
- [x] Read billing from the Exported draft plus the receipt.
- [x] Rewrite the mapping as a pure function with unit tests: a two-party payload, uninsured, commercial, time format, personnel count, NERIS code not cut short.
- [x] Server-side required-field check.
- **Done when:** unit tests show the exact vendor JSON for a sample report.

### Wave 4 — Preview, lock, safe results (§7.4)
- [x] §14 Q1 and Q2 approved (2026-11-01).
- [x] Add-only migration: `submitStatus`, `submitStartedAt` on `FireRecoveryIncidentBilling`. Leave existing columns unchanged.
- [x] Preview route + hash; submit with hash; atomic lock.
- [x] Time limits; `Status 1` check; Sent / Failed / Needs review; never clear a tracking ID.
- [x] Resolve-review route.
- [x] Permission map entries plus tests (signed out 401; regular user 403; officer with grant allowed).
- **Done when:** fake-vendor tests (Wave 6) prove one bill per incident under double clicks, timeouts and errors.

### Wave 5 — Front end (§8)
- [x] Export Details Fire Recovery panel, preview modal, resolve-review modal.
- [x] Statuses in the queue column and the Fire Recovery list/detail.
- [x] Update button with a time limit and a clear error.
- **Promote** Waves 1–5 to staging (pull request into `submenu/neris-golive-cifpd`; operator approves the merge).

### Wave 5b — Older incidents (§7.6)
- [ ] Staging check of NERIS re-export behaviour (operator with agent), recorded in `docs/plans/security-remediation-plan.md` under fix 5b.
- [ ] Re-export-then-bill button, only if the re-export updates cleanly.
- **Blocked on:** operator asking to start it. Not required to finish Wave 8.

### Wave 6 — Fake-vendor tests
- [x] New `server/fireRecovery.test.mjs`, added to the `npm test` script in `package.json`.
- [x] Start a local HTTP server and point `FIRE_RECOVERY_BASE_URL` at it.
- [x] Cases: success; HTTP 400 refusal = Failed; HTTP 500 = Needs review; timeout = Needs review; 200 without `Status 1` = Needs review; double submit = one vendor call; resubmit after Sent refused; sandbox/live/unset; missing required field refused; another department's call number refused.
- [x] Use the existing test database rule (`postgresql://fu:fu@127.0.0.1:5432/fu_session_test?sslmode=disable`). Never point tests at Neon.
- **Done when:** `npm test` passes against local `fu_session_test` only. This also closes Wave 4's "done when" proof.

### Wave 7 — Staging sandbox test (operator, §11.2)
- [x] Render settings on staging, login entered, two-party sandbox bill, billing status checked, results recorded in §15. Tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`. A second Confirm and send closed the window. One Sent row is stored.
- [x] Fire Recovery confirmed 2026-11-13: sandbox import “successfully imported without errors.”

### Wave 8 — Production release and first real bill (§11.3)
- [x] Merge foundation export-stamp commit into staging (PR #43), then production (PR #44).
- [x] Release checklist on production. Backup `backup-2026-11-13-wave8-fire-recovery` (63 incidents). Migrations were already on production. Crescent sender inserted before the code release.
- [x] Operator set **fireultimate** production API to `FIRE_RECOVERY_MODE=live` and a new credential key. Do not print the key.
- [x] Crescent Fire Recovery login entered on production (Welcome login is allowed for real bills).
- [x] Billing permissions and Is Resident required were set before the live bill.
- [x] One real motor-vehicle incident sent. Tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2`. Recovery Hub imported it as a Draft.
- [ ] Archive this plan only after the operator says the Recovery Hub follow-ups are done.

---

## 10. Files expected to change

- **Server:**
  - `server/fireRecoveryMapping.mjs` (rewrite)
  - `server/fireRecoveryClient.mjs` (time limits, `Status 1`)
  - `server/neris-proxy.mjs` (routes, about lines 3772–4290)
  - `server/auth/permissions.mjs` (new routes; approval)
  - new `server/fireRecovery.test.mjs`
- **Shared:** new `src/fireRecovery/billingRequirements.ts` (or `.mjs`), imported by both sides.
- **Front end:**
  - `src/pages/NerisReportFormPage.tsx` (tab, print)
  - `src/nerisMetadata.ts`
  - `src/App.tsx` (Export Details panel, required-fields admin group, queue column)
  - `src/pages/FireRecoveryIncidentsPage.tsx`, `src/pages/FireRecoveryIncidentDetailPage.tsx`, `src/api/fireRecovery.ts`
- **Schema (only if §14 Q1 = A):** `prisma/schema.prisma`, plus a new add-only migration folder.
- **Docs:** this plan, `docs/procedures/FIRE_RECOVERY_USA_API_REFERENCE.md`, `docs/plans/canvases/repair-plan.canvas.tsx`, `docs/plans/task-2-multitenant-domain-plan.md`, `docs/procedures/RELEASE_CHECKLIST.md` (Fire Recovery steps), handoff files.

---

## 11. Operator steps (exact)

### 11.1 Create the credential key (do this at Wave 7, not before)

Repeat this separately for staging and production. Each gets its **own** key.

1. On your Mac, open **Terminal** and run:
   ```
   openssl rand -base64 48
   ```
   It prints one long line of random characters. Copy it.
2. Save that line in your password manager as "FIRE_RECOVERY_CREDENTIAL_KEY — staging" (or "— production"). If it's lost, the saved Fire Recovery password can't be read, and you'll need to re-enter it.
3. Open the Render dashboard, then **fireultimate-api-staging** (or **fireultimate-api-prod** at Wave 8), then **Environment**.
4. Add these settings with **Add Environment Variable**:
   - Key `FIRE_RECOVERY_CREDENTIAL_KEY`, value = the line from step 1.
   - Key `FIRE_RECOVERY_MODE`, value `sandbox` on staging (`live` on production, only at Wave 8).
5. Click **Save Changes**. Render redeploys. Wait until the service shows **Live**.
6. Do **not** add `NODE_ENV` in the dashboard (it breaks the build; see ACTIVE_CONTEXT).

### 11.2 Staging sandbox test (Wave 7)

Apply the billing-status columns to the staging database before the clicks. `npx prisma migrate deploy` by itself fails because Prisma does not load `.env.server`. From the repo folder:

```
cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0
node --env-file=.env.server ./node_modules/.bin/prisma migrate deploy
```

This Mac's `.env.server` points at the staging database. Do not run `npm run db:seed`.

1. Sign in at `https://cifpdil.staging.fireultimate.app` as an admin.
2. Go to **Admin Functions → Setup/Configuration → Fire Recovery**.
   - Enter the department name "Crescent Iroquois Fire Protection District".
   - Enter the Welcome email's username and password. Click **Save Fire Recovery**.
   - Expect "Fire Recovery settings saved." and "password is saved".
   - Then go to **Admin Functions → Reporting → NERIS Required Fields → Fire Recovery Billing**, set **Is Resident?** to **Required**, and click **Save**. Expect "Saved."
3. Create a test incident with type **MEDICAL: INJURY: MOTOR_VEHICLE_COLLISION**. Fill the NERIS report.
   - On **Fire Recovery Billing**, add two parties: one insured, one with Uninsured checked. Use made-up names.
4. Export the report to NERIS.
5. Go to **Reporting → NERIS → View Exports**, open the incident, and look at the **Fire Recovery panel**.
   - Before the first successful send, Tracking ID, Invoice status, Amount due, Amount paid, and Last updated stay blank, and **Update billing status** stays gray. That is expected.
   - On the site as of November 2, the yellow SANDBOX banner and department ID `FD12345678` are inside the window that opens after **Preview & Send**. After the next staging deploy they also show on the panel itself.
6. Click **Preview & Send**. Check every value, including the yellow banner and `FD12345678`. Click **Confirm and send** twice quickly.
   - Expect: status **Sent**, one tracking ID, no error.
   - If the window says "Fire Recovery is switched off on this server," stop. The Render sandbox setting is not live.
7. Click **Update billing status**. Expect a reply or a clear "not available yet" message. Write down what you see.
8. Try **Preview & Send** again. Expect it to refuse ("Already sent…").
9. Tell the agent the tracking ID and any messages. The agent records them in §15 and adds them to the vendor email.

### 11.3 Production release (Wave 8)

Follow `docs/procedures/RELEASE_CHECKLIST.md` in full:
- backup
- the 3 new migrations plus the approved billing-status migration (§14 Q1)
- Crescent sender
- `NODE_ENV` handled by Render

Then:
1. Do §11.1 on **fireultimate-api-prod** with `FIRE_RECOVERY_MODE=live`.
2. Enter Crescent's real Fire Recovery login on the production site. If the vendor says the Welcome login is sandbox-only, wait for the real one.
3. Go to **Admin Functions** and grant officers "Send a NERIS report for billing" and "View billing information". Then set **Is Resident?** to **Required** under **Admin Functions → Reporting → NERIS Required Fields → Fire Recovery Billing**, and save.
4. Choose one real, complete motor-vehicle incident. Preview, check the red LIVE banner, and Confirm.
5. Record the tracking ID in §15.
6. Check it in Recovery Hub.

---

## 12. Definition of done

- [x] Staging: a two-party sandbox bill returned tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`. One Sent row is stored. Invoice status Unassigned. Vendor confirmed import without errors.
- [x] Tests: the Wave 6 cases pass in `npm test` (44 tests on the practice branch against local `fu_session_test`).
- [x] Production: Stage B + C released; `FIRE_RECOVERY_MODE=live`; real bill tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2` is visible in Recovery Hub as a Draft.
- [ ] Docs: this plan's §15 is filled in; the canvas copy, task-2 plan, API reference and handoff files are updated.
- [ ] Plan moved to `docs/plans/completed/` (see the top note).

---

## 13. Fire Recovery email (operator sends from `support@fireultimatehq.com` to `support@firerecoveryusa.com`)

> Subject: Fire Ultimate — NERIS incident billing API questions (Crescent Iroquois FPD)
>
> Hello,
>
> We are finishing Fire Ultimate's connection to Add NERIS Incident for Billing for Crescent Iroquois Fire Protection District. On November 2, 2026 we sent one sandbox bill with department ID FD12345678. Fire Recovery accepted it. Tracking ID: c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418. Billing status came back as Unassigned, with no amount due and no amount paid. Could you help with these questions?
>
> 1. Login: is the RH public API login in our Welcome email for the sandbox only, or also for Crescent's real bills?
> 2. Sandbox: please confirm that submissions with FD12345678 are never billed. Can sandbox incidents be cleared after testing?
> 3. Party role: the API has InvolvementType and InvolTypeDescript fields. We plan to leave them blank. Is that okay? If not, what is expected for these data fields?
> 4. NERIS code: should IncidentType and PrincipleIncidentType hold the full NERIS incident type value (for example MEDICAL||INJURY||MOTOR_VEHICLE_COLLISION)? Which format matches the NERIS Code dropdown in Recovery Hub?
> 5. Commercial trucking: how do we mark a Commercial Trucking Incident through the API — CommercialVehicle on the party's vehicle, or something else?
> 6. Lost tracking ID: if our request times out, how do we find the tracking ID? Get Incident Tracking Id still lists a SubscriptionKey, and we do not have one.
> 7. Corrections: are corrections made only in Recovery Hub? How should a corrected report be matched to the original tracking ID?
> 8. Billing status: how soon after submitting is billing status available, and how often may we check it?

**Answered by the operator on 2026-11-01 (removed from the email):**
- **Dates:** send the department's local time with no time zone.
- **Law enforcement:** send one report number only.
- **Minimum fields:** in §6.
- **Run number:** Recovery Hub shows one "Run Number" box, which is our incident/run number. We send it in both `IncidentNumber` and `IncidentID`.
>
> Thank you,
> Jeremy Wichtner, Fire Ultimate

**Vendor answers received 2026-11-13** (Fire Recovery reply, pasted by the operator):

| Email # | Topic | Answer | What we do |
|---|---|---|---|
| 1 | Welcome login for real bills? | Yes — usable for Crescent’s real bills as well. | **Q5 closed.** Wave 8 may use that login. |
| 2 | Sandbox bills / FD12345678 | Never submitted for billing; can be cleared on request. | Keep staging on sandbox. No change required. |
| 3 | Party InvolvementType / InvolTypeDescript | Not required; leave blank (context only, e.g. driver/passenger). | Keep sending blank (already coded). |
| 4 | NERIS incident type format | Same as NERIS schema, e.g. `MEDICAL\|\|INJURY\|\|MOTOR_VEHICLE_COLLISION`. | Keep sending the full code (already coded on the main payload). |
| 5 | Commercial trucking mark | No API mark yet; they will add fields later and notify. | **Park.** No code until they send field names. |
| 6 | Lost tracking ID after timeout | Waiting on their development team. | **Park.** Keep Needs review + admin resolve for now. |
| 7 | Corrections | Re-submit via API if never edited in Recovery Hub; if already edited/submitted there, fix in Recovery Hub. | Document; no Correct/Resubmit auto-update for edited runs. |
| 8 | Billing status timing / poll rate | Waiting on their development team. | **Park.** Keep manual Update billing status. |

Sandbox import confirmation (same reply thread): staging test “successfully imported without errors.” Tracking ID remains `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`.

### 13a. Vendor answers received 2026-12-11 (Eric Hoffmann — Nov 17 follow-up)

Operator pasted Fire Recovery support reply. Points 1–5 map to PRIORITY **A2–A6**.

| # | Topic (PRIORITY) | Answer | What we do |
|---|---|---|---|
| 1 | Cleared time ISO (A2) | Call cleared times should still come through even in ISO; if the blank continues, Fire Recovery will correct it. | **Monitor.** No mapping change. Re-check Recovery Hub later. |
| 2 | Is Resident No (A3) | Elevated to their development team. | **Wait.** No mapping change until they finish or ask. |
| 3 | Commercial trucking (A4) | Continue sending; staff can update the run in Recovery Hub to a commercial trucking incident. | **Park API mark.** Manual Recovery Hub update until they ship field names. |
| 4 | Subscription key / lost tracking ID (A5) | Subscription key should no longer be required (also given to their development team). | Document in API reference. Keep Needs review + admin resolve until Get Incident Tracking Id is verified Bearer-only. |
| 5 | Billing status timing (A6) | Status available immediately; call as often as desired; Draft is expected. | Keep manual **Update billing status**. Draft after submit is normal. Auto-refresh stays F8. |

---

## 14. Open questions (need the operator's answer before the named wave)

| # | Question | Needed before | Agent's recommendation |
|---|---|---|---|
| Q1 | ~~Approve an add-only database change for billing status?~~ **Approved 2026-11-01 (operator):** Option A, two add-only columns on `FireRecoveryIncidentBilling`, `submitStatus String @default("")` and `submitStartedAt DateTime?`. The attempt-history table is **not** approved; keep it out. The migration must be rehearsed on staging before production (Wave 8) | — | — |
| Q2 | ~~Approve permission-map changes for the new routes?~~ **Approved 2026-11-01 (operator):** `POST /api/fire-recovery/preview` and `POST /api/fire-recovery/submit` = `billing.submit`; `POST /api/fire-recovery/resolve-review` = admin only. Add the tests listed in Wave 4 | — | — |
| Q3 | ~~Which report time is "Time Alarm Received"?~~ **Answered 2026-11-01:** call arrival at dispatch (`incident_time_call_arrival`) | — | — |
| Q4 | ~~Is "Run Number" Crescent's incident number?~~ **Answered 2026-11-01:** yes (`incident_internal_id`, e.g. `26-079`) | — | — |
| Q5 | ~~Is the Welcome login also for real bills?~~ **Answered 2026-11-13 (vendor):** yes, usable for Crescent’s real bills | — | — |

---

## 15. Progress log (newest last)

- 2026-11-01 — Plan written. Vendor docs saved (`docs/procedures/vendor/`). Blank Recovery Hub screenshot saved (`docs/plans/assets/phase-c-fire-recovery/`). Billing agreement confirmed. Render keys not yet created on staging or production.
- 2026-11-01 — Wave 1 done on `cursor/stage-b-foundation-b5ff` (practice only). Submit reads `FIRE_RECOVERY_MODE`: `sandbox` always sends `FD12345678`; `live` sends the department NERIS Entity ID and refuses `FD12345678`; unset or anything else refuses and does not call Fire Recovery. Settings GET and PATCH return `mode`, `departmentId`, and `banner`. The Fire Recovery settings screen shows that line. `npm run lint`, `npm run build`, and `npm test` (27) passed against local `fu_session_test` only. Not deployed. Render, Neon, staging, and production were not touched. Next is Wave 2 after review.
- 2026-11-01 — Wave 2 done on `cursor/stage-b-foundation-b5ff` (practice only). A motor-vehicle NERIS report shows a Fire Recovery Billing section after Person/Owner. The section stores `fire_recovery_billing_json`, copies Person/Owner names at copy time, prints a summary, and is read-only when the report is In Review or Exported. Admin NERIS Required Fields can save `fireRecoveryFieldRequirements`. `server/neris-proxy.mjs` does not read the billing field, so NERIS export stays unchanged. `npm run lint`, `npm run build`, and `npm test` (33) passed against local `fu_session_test` only. The billing tab was not clicked in a browser. Not deployed. Render, Neon, staging, and production were not touched. Next is Wave 3 after review.
- 2026-11-01 — Follow-up on the same branch. The operator found that Validate ignored the Fire Recovery fields. Validate on a motor-vehicle report now lists the missing Required billing fields and stays on Draft until they are filled. Form Filed By is not on that list. Export still does not check billing fields.
- 2026-11-01 — Follow-up on the same branch. Required Fire Recovery labels show an asterisk, the same mark used on Core and Medical. Time Call Cleared reads Incident clear time, then the latest Resources clear time. Total Personnel On-Scene counts the people selected on Resources units that were not canceled en route.
- 2026-11-01 — Follow-up on the same branch. The report tab is named Motor Vehicle Collision. The Recovery Hub heading, the export sentence, the required/recommended legend, and the colored field bars are removed. Copy from Person/Owner copies people and vehicles even when a vehicle has no person link.
- 2026-11-01 — Wave 3 done on `cursor/stage-b-foundation-b5ff` (practice only). Submit reads the Exported report plus the NERIS receipt. The vendor JSON keeps the full NERIS code, sends two parties, clears insurance when Uninsured is checked, and counts selected personnel. Missing required billing fields are refused before any vendor call. `npm test` (40) passed against local `fu_session_test` only. Not deployed. Next is Wave 4 after review.
- 2026-11-02 — Follow-up on the same branch. Person/Owner no longer has a vehicle section or an owner insurance company. Copy from Person/Owner copies name, phone, and address into the party and leaves vehicle and insurance already on that party. Core has street, city, state, and ZIP for dispatch and for the incident. Same as dispatch copies dispatch into the incident. Motor Vehicle Collision location boxes stay read-only and do not write back to Core.
- 2026-11-02 — Wave 4 done on `cursor/stage-b-foundation-b5ff` (practice only). Preview returns the payload, department ID, mode, missing Required and Recommended lists, and a hash that ignores CatchCreated. Submit requires that hash, takes one lock, and saves Sent, Failed, or Needs review. A second send of the same incident returns 409 and does not call Fire Recovery again. Resolve-review is admin only. The migration adds `submitStatus` and `submitStartedAt` only. `npm run lint`, `npm run build`, and `npm test` (42) passed against local `fu_session_test` only. The new Core address fields were not clicked in a browser. Not deployed. Render, Neon, staging, and production were not touched. Next is Wave 5. The fuller fake-vendor file remains Wave 6.
- 2026-11-02 — Wave 5 done on the same branch. Export Details has a Fire Recovery panel, a preview window, and an admin resolve-review window. The queue, the Fire Recovery list, and the detail page show Not sent, Submitting, Sent, Failed, or Needs review. Update billing status shows the server's error, including a time-limit failure. The Core dispatch and incident lines are locked and built from the street, city, state, and ZIP fields, which collapse with an arrow and sit on two lines. Same as dispatch sits beside the Incident location label. Not deployed. Do not click Confirm and send on this Mac. Next is Wave 6 on this Mac, or Wave 5b only with the operator on staging.
- 2026-11-02 — Location follow-up on the same branch. Incident location keeps one state and one ZIP. Country and county sit in that section. Country defaults to US. The separate State/Territory and Postal code fields are hidden; the NERIS payload still sends state, postal code, country, and county. The Motor Vehicle Collision NERIS code box is hidden and the bill uses the Core primary incident type. The NERIS Entity ID screen is Admin Functions → Setup/Configuration → NERIS Configuration → NERIS Export Configuration. Incident 12345 then exported successfully: Exported, 201 Created at 11:14:04 America/Chicago. Not deployed. Do not start Wave 5b or Wave 6 until the operator says so.
- 2026-11-02 — Wave 6 done on the same branch. `server/fireRecovery.test.mjs` talks to a local pretend Fire Recovery server. One incident can be billed once. A clear refusal is Failed and can be fixed. A timeout, HTTP 500, or a reply without Status 1 is Needs review and cannot be resent. Sandbox sends FD12345678. Live sends the department NERIS ID and refuses FD12345678. Unset refuses before any vendor call. A missing required field is refused. Another department's call number is refused. `npm test` passed 44 tests against local `fu_session_test` only. Not deployed. Wave 7 is the operator's staging sandbox test. Do not click Confirm and send on this Mac.
- 2026-11-02 — Wave 7 sandbox bill on Crescent staging. Tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`. Invoice status Unassigned. Second send stayed one Sent row. Export-stamp fix `746ed5e` stayed on the practice branch only.
- 2026-11-13 — Fire Recovery replied to the §13 email. Q5 closed (Welcome login works for real bills). Sandbox import confirmed without errors. Commercial mark, lost-tracking-ID recovery, and billing-status poll timing remain parked until Fire Recovery’s development team answers.
- 2026-11-13 — Wave 8 production release. Backup `backup-2026-11-13-wave8-fire-recovery` (63 incidents). PR #44 merged to `main`. Real Crescent bill tracking ID `412c2d90-6489-4b63-9fa0-6570adf33bb2` (run `2026-006`). Recovery Hub shows Draft. Later the same day: Filed By uses the full name; a successful NERIS export marks the report Exported on the server; the NERIS Reporting Incident Type column shows the last primary-type segment as words (Motor Vehicle Collision). Cleared time and Is Resident No still need a vendor answer before code changes.
- 2026-12-11 — Eric Hoffmann (Fire Recovery) replied to the 2026-11-17 follow-up. Filed in PRIORITY A2–A6, §13a above, API reference, and repair-plan Decisions. A2/A4/A5/A6 answered; A3 still with their development team. No billing mapping code changes in this docs pass.
- 2026-11-02 — Wave 7 click stopped at Preview & Send. The Crescent test report had a NERIS 201 receipt, but the saved report stayed In Review because the export stamp also writes the NERIS id and the locked-report save rejected that change. Preview then said "Export this report to NERIS first." That one saved report was set to Exported so Preview & Send can open without another deploy. The yellow banner and FD12345678 are inside that window on the current site. Tracking ID and Update billing status stay empty until Confirm and send. The practice branch now lets the export stamp save, treats a successful receipt plus In Review as ready to preview, and shows the banner on the panel after the next deploy. Do not start Wave 5b. Do not click Confirm and send on this Mac.
- 2026-11-02 — Wave 7 sandbox bill accepted on cifpdil staging at 12:21 p.m. America/Chicago. Yellow SANDBOX banner and FD12345678 were in the preview. Party, run number, incident type, alarm, cleared time, location, and personnel looked correct. Status Sent. Tracking ID `c7aaf46a-fd7b-4ea8-9bd6-d644bbfd3418`. A second Confirm and send closed the window. One Sent row is stored. Update billing status at 12:22 p.m. said "Billing status updated." Invoice status Unassigned. Amount due and amount paid were blank. Last updated changed to that time. Do not start Wave 5b. Production is not updated.
- 2026-11-02 — Handoff. The operator sent the Fire Recovery email the night of 2026-11-01 and is waiting. Q5 blocks Wave 8. Do not start Wave 8, Wave 5b, or production until the vendor answers and the operator says to go ahead. Staging is pull request 34 at `4c80de8`. The practice branch is two commits ahead (`746ed5e`, `286051c`). Those two are not deployed. The next agent starts at `agent-handoffs/branches/cursor--stage-b-foundation-b5ff/sessions/2026-11-02-wave-7-handoff.md`.

---

## 16. Out of scope / later

- Attachments
- POP-score-style completeness score
- Address validation
- Search Incidents
- Structure Fire / Other run types
- Automatic billing status refresh
- Bulk status, payment reconciliation, totals
- Invoice and inspection billing
- Further Person/Owner simplification beyond the 2026-11-02 removal of the vehicle section and owner insurance company
- CAD Stage D
- Parked items in ACTIVE_CONTEXT
