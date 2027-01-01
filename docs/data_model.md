# Data Model

This project uses a mixed data model:

1. **Core relational entities** stored in the database via Prisma
2. **Structured department configuration** stored in `DepartmentDetails.payloadJson`
3. **Schedule assignment data** stored in `ScheduleAssignments.assignmentsJson` (tenant-scoped by shift type and date)

This document helps developers and AI agents understand where data lives and how tenant isolation works. For UI-to-field mapping, see `docs/department-details-field-reference.md`.

---

## AI Guardrail

**Not all business objects have Prisma models.**

Before creating database logic, confirm whether the source of truth is:

1. **Prisma relational table**
2. **DepartmentDetails.payloadJson**
3. **API-generated data** (e.g. external NERIS API)

This prevents creating unnecessary tables.

---

## 1. Tenant

Represents a fire department/customer workspace.

**Key fields**

- `id` (cuid)
- `slug` (unique)
- `name`
- `status`
- `nerisEntityId` (optional; used for NERIS reporting)
- `createdAt`, `updatedAt`

**Notes**

- Every tenant is isolated from every other tenant.
- Valid `status` values (enforced by admin API): `sandbox`, `trial`, `active`, `suspended`, `archived`. Default in schema is `active`.

---

## 2. TenantDomain

Maps a hostname to a tenant for domain-based routing.

**Key fields**

- `id` (cuid)
- `tenantId`
- `hostname` (unique)
- `isPrimary`
- `createdAt`

**Notes**

- Used for host-based tenant resolution (request `Host`). `X-Forwarded-Host` is ignored unless `TRUST_PROXY=1`. Localhost resolves to the `demo` tenant.
- A hostname may belong to only one tenant.

---

## 3. User

Login account for a tenant. Auth is stored only in this table, not in `DepartmentDetails.payloadJson`.

**Key fields**

- `id` (cuid)
- `tenantId`
- `username` (unique per tenant: `@@unique([tenantId, username])`)
- `passwordHash`
- `role`
- `pinHash`, `pinSetAt`, `pinFailedAttempts`, `pinLockedUntil` (signing PIN, added 2026-12-23)
- `createdAt`, `updatedAt`

**Notes**

- Passwords must be stored as bcrypt hashes.
- The signing PIN (4–6 digits) is stored only as a bcrypt hash in `pinHash`. Five wrong tries set `pinLockedUntil` 15 minutes ahead. Members set it in My Profile with their password; admins with `users.manage` can clear it. See `server/auth/pin.mjs`.
- Roles in use: `user`, `subadmin`, `admin`, `superadmin`. A higher role can do everything a lower role can do.

---

## 4. DepartmentDetails

One row per tenant. Holds department-level configuration and editor-managed collections in JSON.

**Key fields**

- `id` (cuid)
- `tenantId` (unique: one DepartmentDetails per tenant)
- `departmentName`
- `payloadJson` (JSON object; see below)
- `createdAt`, `updatedAt`

**Notes**

- Auth secrets must **never** be stored in `payloadJson`. Login and password hashes live in the `User` table only.
- The API strips `userRecords` from the payload on GET and does not require them on POST; user management is via `/api/users`.

---

## 5. ScheduleAssignments

Tenant-scoped schedule data keyed by shift type and date.

**Key fields**

- `id` (cuid)
- `tenantId`
- `shiftType`
- `dateKey`
- `assignmentsJson` (JSON: `assignments`, `overtimeSplit` and related structure)
- `createdAt`, `updatedAt`

**Notes**

- Unique per tenant + shift type + date: `@@unique([tenantId, shiftType, dateKey])`.
- Consumed by Personnel Schedule UI via `GET/POST /api/schedule-assignments`.

---

## 6. DepartmentDetails.payloadJson

`payloadJson` holds department-specific configuration and collections. Keys and shapes are defined by the frontend and API; below are the ones in current use.

**Scalar / single-value (examples)**

- `departmentName`, `departmentStreet`, `departmentCity`, `departmentState`, `departmentZipCode`
- `departmentTimeZone`, `mainContactName`, `mainContactPhone`, `secondaryContactName`, `secondaryContactPhone`
- `departmentLogoFileName`
- `schedulerEnabled`, `standardOvertimeSlot`
- `incidentsSetup` (incident setup config)
- `selectedMutualAidIds` (array of NERIS entity IDs)

**Collections (array keys)**

- `stationRecords` — stations
- `masterApparatusRecords` — apparatus (unitId, commonName, unitType, make, model, year, etc.)
- `schedulerApparatusRecords` — scheduler-specific apparatus (minPersonnel, personnelRequirements, station, etc.)
- `shiftInformationEntries` — shift definitions
- `schedulerPersonnelRecords` — personnel used for scheduling (name, shift, apparatusAssignment, station, userType, qualifications)
- `personnelQualifications` — array of strings (hierarchy for scheduling)
- `userTypeValues` — tenant-defined user types
- `additionalFields` — extra field definitions
- `kellyRotations` — Kelly rotation entries
- `uiPreferencesByUser` — per-user UI preferences (e.g. column widths)

**Server-maintained (do not overwrite blindly)**

- `userFullNames` — map of user id → display name (used with `User` table)
- `userTypeLabels` — map of user type value → label (used with `User` table)

**Important**

- This data is tenant-scoped and belongs only to the owning tenant.
- Do not store auth credentials or secrets in `payloadJson`.

---

## 7. Department configuration collections (payloadJson keys and shapes)

The following collections live inside `DepartmentDetails.payloadJson` under the keys listed. Field names match the current frontend/API usage.

### Stations (`stationRecords`)

- `name`, `address`, `city`, `state`, `phone`, `mobilePhone`

### Apparatus (`masterApparatusRecords`)

- `unitId`, `commonName`, `unitType`, `make`, `model`, `year` (and any other UI-defined fields)

### Scheduler apparatus (`schedulerApparatusRecords`)

- Scheduler-specific apparatus fields (e.g. `minimumPersonnel`, `personnelRequirements`, `station`)

### Personnel / scheduler personnel (`schedulerPersonnelRecords`)

- `name`
- `shift` (references shift information)
- `apparatusAssignment` (references apparatus)
- `station` (references stations)
- `userType` (references `userTypeValues`)
- `qualifications` (array; references `personnelQualifications`)

### Shift information (`shiftInformationEntries`)

- `shiftType`, `shiftDuration`, `recurrence`, `recurrenceCustomValue`, `location`

### User types (`userTypeValues`)

- Array of tenant-defined user type strings (e.g. "Career", "Volunteer"). Labels may be in `userTypeLabels` for display.

### Personnel qualifications (`personnelQualifications`)

- Array of strings; order can denote hierarchy for scheduling.

### Mutual aid departments (`selectedMutualAidIds`)

- Array of NERIS entity IDs. Full entity list may come from NERIS API; this stores the tenant’s selected IDs.

---

## 8. Tenant isolation rules

- All reads and writes for tenant-specific data must be scoped by `tenantId` (from `request.tenant.id` after host resolution).
- Tenant is resolved from the request host via `TenantDomain` (localhost → `demo` tenant).
- No tenant’s data may be mixed or reused for another tenant.
- The `demo` tenant is persistent unless explicitly reset.

---

## 9. Reporting / NERIS-related notes

- NERIS-related tenant configuration must resolve from tenant-scoped data (e.g. tenant’s `nerisEntityId`, department details, selected mutual aid).
- Do not fall back to global environment defaults for tenant traffic unless explicitly intended and documented.
- Tenant entity ID is stored on `Tenant.nerisEntityId`. An admin sets it in Admin Functions → Setup/Configuration → NERIS Configuration → NERIS Export Configuration. Saving that screen must copy it onto `Tenant.nerisEntityId`, and export must use that value. Department reporting metadata and options live in `DepartmentDetails.payloadJson` or derived from it. Departments do not have their own NERIS logins; the vendor client id and secret stay in server env.

---

## 10. Storage evolution notes

Some business/domain data currently lives in `DepartmentDetails.payloadJson` (and schedule data in `ScheduleAssignments.assignmentsJson`). Over time, some collections may be promoted to dedicated relational tables if needed for:

- search and filtering
- auditability
- scheduling logic
- reporting/export integrity

Agents must **not** migrate JSON-backed structures into new database tables without explicit approval and a documented migration plan.

---

## 11. RolePermission

One row per department per named action. It stores the lowest role allowed to do that action.

**Key fields**

- `id` (cuid)
- `tenantId`
- `permission` (for example `incidents.create` or `billing.submit`)
- `minimumRole` (`user`, `subadmin`, `admin`, or `superadmin`)
- `createdAt`, `updatedAt`

**Notes**

- Unique on `tenantId` + `permission`. If a department has no row, the server uses the built-in default.
- Add-only. Approved October 29, 2026. Not applied to staging or production yet.

---

## 12. AccountAuditLog

One row each time an account is created, edited, reset, or deleted.

**Key fields**

- `id` (cuid)
- `tenantId`
- `actorUserId` (optional; the person who made the change)
- `actorUsername`
- `action`
- `targetUsername`
- `detail` (plain text; never a password)
- `createdAt`

**Notes**

- Add-only. Approved October 29, 2026. Not applied to staging or production yet.

---

## 13. NerisReportChange

One row each time a NERIS report is saved or unlocked. It records who, when, which report, and which field names changed. It does not store the old or new text.

**Key fields**

- `id` (cuid)
- `tenantId`
- `callNumber` (the incident id the report is saved under)
- `actorUserId` (optional)
- `actorUsername`
- `fieldNames` (list of names only)
- `createdAt`

**Notes**

- Add-only. Rows are kept forever and shown inside that report. Approved and built October 30, 2026. Not applied to staging or production yet.
- Department logo, dispatch workflow states, submenu visibility, and submenu cards are stored in `DepartmentDetails.payloadJson.sharedDepartmentSettings`. That object holds no passwords. The logo is limited to 500 KB.

---

## 14. Groups and messaging (Stages 1–10)

Add-only tables under tenant isolation. Migrations through `20261211180000_add_conversations`. Staging has them; production needs Stage 11 migrate before Stage 10 code.

| Table | Purpose |
|-------|---------|
| `Group` / `GroupMember` / `GroupAccessGrant` | Named groups, members, permission grants |
| `Notification` / `NotificationRule` / `NotificationPreference` | Bell inbox, auto rules, per-user channel choices |
| `PhoneVerificationChallenge` | 6-digit SMS verify for text consent |
| `MessageOutbox` | Email/SMS queue (`MESSAGING_MODE=log` or live) |
| `Conversation` / `ConversationParticipant` / `ConversationGroup` / `Message` | Threads to groups **or** named people (not both); group threads use live membership |

`message.new` preferences default to bell + email + text on. No auth secrets in `payloadJson`.

## 15. Controlled substances (Logistics Stage 2)

Add-only tables under tenant isolation, migration `20261223180000_add_controlled_substances` (approved 2026-12-23). Routes in `server/modules/controlled.mjs`.

| Table | Purpose |
|-------|---------|
| `ControlledDrug` | Department drug list (name, concentration, unit, DEA schedule). Seeded with Fentanyl, Ketamine, Morphine, Versed; turned off, never deleted |
| `ControlledLot` | Lot number and expiration per drug |
| `ControlledEvent` | Append-only ledger: count, receive, restock, transfer, administer, waste, dispose, correction. Seal tag, flagged, `reversesEventId`; `detailsJson` holds notes, reason, incident number and signer explanations (no patient details) |
| `ControlledEventLine` | Signed change to one lot in one box (`kitId`); count lines keep `expected` and `counted` with quantity 0 |
| `ControlledSignature` | Two per event: user, name, EMS level copied at signing, method `pin`. The PIN is never stored |
| `ControlledSettings` | One row per department: count frequency, tag number required/off, allowed signer EMS levels, expiration warning days |

Drug boxes are `Kit` rows with `detailsJson.drugBox = true`. On hand is always summed from `ControlledEventLine`. There are no update or delete routes for the ledger; corrections reverse an event once.

**Sealed kits (Logistics 2.5, no schema).** `Kit.detailsJson.seal` is `"tag"` or `"none"` and `Kit.detailsJson.signers` is 1 or 2 (always 2 for a drug box). An Open and Reseal is a `ControlledEvent` with `eventType: "reseal"`, numbered `CS-` for a drug box and `KIT-` for any other kit; `KIT-` events are left out of the controlled Event Log. Its `detailsJson` adds `openReason`, `foundTag` (`color`, `number`, `missing`) and `contents` (each kit item's `used`, `counted`, `expiresOn`, `flags`). Drug box reseals also write controlled move lines and count lines. Reseals cannot be corrected. The rig check Seal row (item type `kitSeal`) saves `sealColor`, `sealNumber`, `sealMissing`, and on submit `expectedSeal` and `noWorkOrder: true`. Kit expirations use the latest reseal or rig check per item plus controlled lots on hand, warned by `ControlledSettings.expirationWarningDays` for every kit. Routes in `server/modules/kitSeals.mjs`.

## 16. Sprint tables (Kankakee A1)

Add-only tables under tenant isolation. Migration `20270101120000_sprint_tables` (approved December 29, 2026, Day 1 approvals 1 and 21). Every row has `id`, `tenantId`, `createdAt` and `updatedAt`. Person links use `userId`. No existing table gained a column. Follow-up migration `20270101180000_keep_history_after_user_delete` (approval 26, January 1, 2027): `OtEqualizationCharge`, `PpeItem` and `ReportPullLog` keep `userId` as a plain id and add `userName`, so their rows stay and still read after an account is deleted. Write `userName` on every new row. Time-off requests, availability, callout contacts, job sign-ups and vacation picks still go with the account. Time-off types stay in Scheduler Settings, not in a table. Screens are stubs until the later sprint batches write these tables.

| Table | Purpose |
|-------|---------|
| `TimeOffRequest` | One request: type name, date keys, full shift or 24-hour hours, status, and `decidedAsSeat` when an approving seat decides |
| `MemberAvailability` | A member marking a date, or hours on a date, as available |
| `OtCallout` | One overtime hiring run for a day. Seats live in `seatsJson`; the published sheet lives in `sheetJson` |
| `OtCalloutContact` | One member contacted in a run, with eligibility, answer and hours |
| `JobPosting` / `JobSignup` | A posted job and each member's sign-up |
| `VacationBid` / `VacationBidPick` | One bid per shift per year, and each picked day |
| `OtEqualizationCharge` | Add-only hour charges: worked, refused, no_answer, manual_adjust, opening_balance, reset |
| `OtRuleSetPublication` | A published overtime rule-set version. The rule logic stays in code |
| `SupplyItem` / `SupplyLot` / `SupplyTransaction` | Supply catalog, lots by station, apparatus or kit, and the signed ledger. On hand is the sum of transactions |
| `PpeType` | PPE intervals per type. Defaults 6, 12 and 12 months, and 10 years |
| `PpeItem` / `PpeEvent` | Gear issued to a member, and its inspection, cleaning, exposure, repair and note history. Retirement date is computed |
| `JournalEntry` | A manual station or apparatus journal line. The automatic feed is a query |
| `ReportTemplate` | A saved Analytics report. Filters only, never result rows |
| `AnalyticsDashboard` | An Insight Board: layout, sharing, and optional `menuPath` |
| `ReportPullLog` | Add-only log of each report export or print |
| `ReportSchedule` | A scheduled email of one saved report, 24-hour time |
