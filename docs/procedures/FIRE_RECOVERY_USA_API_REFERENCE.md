# Fire Recovery USA — API and integration reference

This document is the **project-local reference** for integrating Fire Ultimate with **Fire Recovery USA** (Recovery Hub billing). It complements [docs/integrations.md](../integrations.md).

**Primary vendor portal:** [https://doc.firerecoveryusa.com/](https://doc.firerecoveryusa.com/)

**Support:** [support@firerecoveryusa.com](mailto:support@firerecoveryusa.com)

**Scope note (product):** This repo’s near-term work targets **incident billing** flows. **Inspection billing** endpoints are listed briefly at the end for a later phase.

---

## Source of this content

The structured API details below were **captured from the Fire Recovery Postman / published API guide** (2026). If vendor URLs or fields change, update this file and the server integration together.

**Full vendor copy (2026-11-01):** [`vendor/fire-recovery-usa-api-collection-2026-11-01.json`](vendor/fire-recovery-usa-api-collection-2026-11-01.json) is the complete published Postman collection behind `https://doc.firerecoveryusa.com/`. It holds every endpoint, description, example body, and example response, and contains no credentials. To refresh it, download `https://documenter.gw.postman.com/api/collections/28810799/2sAYdmjSor?segregateAuth=true&versionTag=latest` and save it under a new date. When this file and the vendor copy disagree, the vendor copy wins.

---

## Hosts and environments

| Environment | Base host (examples in vendor docs) |
|-------------|-------------------------------------|
| **Production** | `https://process.firerecoveryusa.com` |
| **Development / test** | `https://process-dev.firerecoveryusa.com` |

All paths below are appended to the base host (e.g. `.../Primary/REST/...`).

**Fire Ultimate testing (confirmed by Fire Recovery, 2026-10-29):** We do **not** have access to `process-dev`. Fire Recovery provides a **sandbox inside production**: use the production base URL `https://process.firerecoveryusa.com` with the sandbox department NERIS ID **`FD12345678`** as `NERISDepartmentId`. No subscription key is required for **Add NERIS Incident for Billing**. API login details arrive in Fire Recovery's Welcome Message to the account email; enter them only in the app's settings, never in docs or chat. Because tests and real bills share one host, the department ID is the only separation: never test with a real department's NERIS ID. Corrections are expected to be made in Recovery Hub (`https://therecoveryhub.com/users/login`); confirm with Fire Recovery.

**Vendor follow-up (Eric Hoffmann, 2026-12-11), mapped to PRIORITY A2–A6:**
- **Cleared time (A2):** ISO cleared times should still display; if blank continues, Fire Recovery will fix on their side — do not change our mapping until they ask.
- **Is Resident No (A3):** still with their development team.
- **Commercial trucking (A4):** keep sending current payload; staff may set commercial trucking in Recovery Hub until API fields ship.
- **Subscription key (A5):** should no longer be required (including lookup flows); verify Get Incident Tracking Id without a key before coding a change.
- **Billing status (A6):** available immediately; poll as needed; **Draft** is expected early status.

---

## Overview (vendor “Getting Started”)

- **Authentication:** Obtain a **JWT** via **LoginAndGetJWTToken**, then send **`Authorization: Bearer <token>`** on API calls.
- **Recovery Hub API:** Submit **incident** or **inspection** records for billing; on success you receive a **tracking ID** for follow-up (e.g. attachments).
- **Future / roadmap (vendor copy):** “Request billing status in upcoming release” appears in high-level feature bullets for submit flows; separate **Get … Billing Status** endpoints exist below for tracking invoice state.

---

## Authentication

### POST — Login and get JWT

| | |
|--|--|
| **Path** | `/Primary/REST/AccountService/LoginAndGetJWTToken` |
| **Method** | `POST` |
| **Auth** | **HTTP Basic** (username / password from vendor **Welcome** message) |
| **Body** | `Content-Type: text/plain` or as in Postman — JSON object with: `userName`, `password`, `outputtype` = `"Json"` |

**Success (200):** `Content-Type` text/json style; body shape:

```json
{"LoginAndGetJWTTokenResult":"<JWT_TOKEN_STRING>"}
```

**Errors:**

- **401** — Invalid username or password.
- **500** — Server error; retry or contact support.

**Operational notes (vendor):**

- JWT **expires in 7 days**.
- Vendor **recommends generating a token prior to each method call** to avoid expiry during submission.

### Subsequent requests

- Header: **`Authorization: Bearer <token>`**
- **Fire Ultimate:** JWT credentials come from **per-tenant** username/password (**Admin Functions → Setup/Configuration → Fire Recovery**), not from `.env.server`.
- **Add NERIS Incident for Billing** uses Bearer auth only (no `SubscriptionKey` in the body). Some other vendor flows still reference **`SubscriptionKey`** in payloads.

---

## Incident billing (primary integration target)

### Important: legacy vs NERIS incident submit

Vendor documentation states:

- **`AddIncidentForBilling`** (`/Primary/restapi/RH/v2/AddIncidentForBilling`) is **to be deprecated (noted as 2025)**.
- **Fire Ultimate** submits incidents using **Add NERIS Incident for Billing** (below). Legacy `AddIncidentForBilling` is documented here for reference only.

### POST — Add NERIS Incident for Billing (implemented)

| | |
|--|--|
| **Path** | `/Primary/restapi/rhpublicapi/flows/v2apis/incidents/rms/addincident` |
| **Method** | `POST` |
| **Headers** | `Authorization: Bearer <JWT>`, `Content-Type: application/json` |

**Request body (top level):**

- `IncidentToBillPayload` (object)
  - `NERISDepartmentId` (string) — NERIS department identifier. As of Wave 1, the server setting `FIRE_RECOVERY_MODE` chooses it: `sandbox` always sends `FD12345678`, `live` sends the tenant NERIS Entity ID and refuses `FD12345678`, and unset refuses the submit. No database change.
  - `DepartmentName` (string) — display name for the department.
  - `IncidentsToBill` (object)
    - `incident` (object)
      - `CostRecovery` (object): `PrincipleIncidentType`, `NerisIdIncident`, `IncidentNumber`, `LawEnforcementNumber`, `CatchCreated` (ISO 8601), `TotalPersonnelOnScene`, `FiledBy` (`First`, `Last`, `Middle`), `Parties` (array; may be empty).
      - **Added in the current vendor docs (checked 2026-10-29), same `incident` object:** `AlarmDateTime`, `FirstUnitOnSceneDateTime`, `ClearedDateTime`, `CanceledInRoute`, `IncidentID`, `IncidentType`, `IncidentTypeDescription`, `Narrative`, `HazmatNarrative`, `Location` (`LocationID`, `Address`, `City`, `State`, `Zip`), `Occupancydata`, `Stations.Station`, `IncidentActionsTaken[]`, `RespondingUnits[]` (unit number, type, on-scene/clear times, canceled en route, actions, narrative).
      - **`Parties[]` item shape:** `{ "Party": { First, Middle, Last, Address, City, State, Zip, Phone, Email, DOB, SSNumber, PartySSN, Isresident (bool), AtFault (bool), InvolvementType, InvolTypeDescript, Occupant, Vehicle: { VehicleYear, VehicleMake, VehicleModel, VehicleVIN, LicensePlate, VehicleOther, CommercialVehicle (bool), Owner (bool), CompanyName, InsuranceCompanyName, InsuranceContactNumber, PolicyNumber, DOTNumber } } }`. One party per vehicle.
      - **Fire Recovery minimums (from the department, 2026-10-29):** per party: first and last name, address, Is Resident, insurance company, vehicle make and model (helpful: phone, policy number, insurance contact number, VIN, license plate). Per call: incident date, alarm time, cleared time, run number, personnel on scene, location (helpful: law enforcement report number, NFIRS code).
      - **Current gap:** `server/fireRecoveryMapping.mjs` sends only `CostRecovery` with empty `Parties`. Tracked as repair plan Step 15. Wave 2 (practice branch, 2026-11-01) stores the typed parties in the report as `fire_recovery_billing_json`. NERIS export does not read that field. The vendor mapping still does not send it.

**Vendor notes from the full documentation (checked 2026-11-01):**

- **Behavioral notes:** `RespondingUnits` should be sent when unit-level details are available. `Narrative` should be included when incident notes are needed for billing review.
- **Nested shapes:**
  - Each `RespondingUnits[]` item has `UnitNumber`, `UnitDescription`, `UnitTypeCode`, `UnitTypeDescription`, `UnitOnsceneDateTime`, `UnitClearDateTime`, `UnitCanceledEnRoute` (bool), `UnitNarrative`, and `UnitActionsTakens[]` (`UnitActionsTakenCode`, `UnitActionsTakenDescription`).
  - Each `IncidentActionsTaken[]` item has `IncidentActionsTakenCode` and `IncidentActionsTakenDescription`.
  - `Occupancydata` has `Occupancyid`, `OccupancyName`, `Address`, `City`, `State`, `Zip`, `Phone`, and `Email`.
  - Party addresses use separate `Address`, `City`, `State`, and `Zip` fields.
- **Date format:** examples use `0001-01-01T00:00:00`, with no time zone. Send the department's local time (confirmed by the operator 2026-11-01).
- **Minimum fields (operator, 2026-11-01):** listed in `docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md` §4. Send one law enforcement report number only. The run number goes in both `IncidentNumber` and `IncidentID`.
- **Required fields:** the vendor documentation marks **no** field as required and lists no allowed values for `InvolvementType`. The department's minimums above are the rule.
- **Success check:** success is `Done["API Response"].Status === 1` with `Message: "Success"` and a `Done.TrackingId`. The client should require both. Today it checks only the tracking ID.

**Decisions for Fire Ultimate (2026-11-01, final):** see `docs/plans/PHASE_C_FIRE_RECOVERY_PLAN.md` §3 (decisions), §5 (form), §6 (required fields) and §7.3 (field-by-field mapping). In short:

- Only motor-vehicle incidents are billed (three NERIS types, primary or additional).
- Billing parties are entered on a new **Fire Recovery Billing** tab in the NERIS report, laid out like Recovery Hub's "Create New Motor Vehicle Incident" form. They are not taken from the Person/Owner section, which stays as it is; a "Copy from Person/Owner" button can pre-fill them.
- A party is one card (name and address, insurance, vehicle), with no driver or owner concept. `Isresident` is required for Crescent (local ordinance); an admin can change any billing field's requirement level.
- The narrative and responding units are sent.
- Staging is forced to sandbox ID `FD12345678` by the Render setting `FIRE_RECOVERY_MODE`, and production refuses that ID.
- Recovery Hub's screen marks required fields red and recommended fields orange. A blank-form reference image is at `docs/plans/assets/phase-c-fire-recovery/recovery-hub-create-motor-vehicle-incident-blank.png`.

**Success response (example shape):**

```json
{
  "Done": {
    "API Response": {
      "ErrorCode": null,
      "Status": 1,
      "Message": "Success"
    },
    "TrackingId": "79cb6800-7814-44ce-aefc-184d8c4ee5a7"
  }
}
```

The **`Done.TrackingId`** value is the **tracking ID** for follow-up (e.g. attachments / billing status), not `Done.id`.

### POST — Add Incident For Billing (legacy path documented)

| | |
|--|--|
| **Path** | `/Primary/restapi/RH/v2/AddIncidentForBilling` |
| **Method** | `POST` |
| **Headers** | `Authorization: Bearer <JWT>`, `Content-Type: application/json` |

**Request body (top level):**

- `IncidentPayloadRequest` (object)
  - `IncidentToBill` (object)
    - `SubscriptionKey` (string)
    - `DepartmentName` (string)
    - `Incident` (object) — large nested structure including:
      - `Location`: Zip, City, Address, State, LocationID
      - `FiledBy`: First, Last, Middle
      - `FirstUnitOnSceneDateTime`, `RespondingUnits[]` (units, actions, times, etc.)
      - `Stations`, `IncidentActionsTaken[]`, `Occupancydata`, `AlarmDateTime`, `IncidentNumber`, `IncidentType` (NFIRS code example e.g. `"322"`), `Narrative`, `Party[]`, and many optional fields (see vendor full schema)

**Success response (example shape):**

```json
{
  "Done": {
    "id": "5d1ba429-cde8-4f05-b511-1234567890",
    "message": "Request processed successfully."
  }
}
```

The **`id`** value is the **incident tracking ID** for attachments and billing status calls.

**Errors (example):**

- **401** — Invalid or expired token; or invalid subscription key (vendor example body may show `Done.code` / `Done.error` such as `"Invalid Subscription Key."`).

### POST — Add Incident Attachment For Billing

| | |
|--|--|
| **Path** | `/Primary/restapi/RH/v2/AddIncidentAttachmentForBilling` |
| **Method** | `POST` |
| **Headers** | `Authorization: Bearer <JWT>` |

**Body (vendor uses raw text / JSON with fields):**

- `outputtype`: `"Json"`
- `IncidentTrackingId`: string (from successful incident submit or lookup)
- `Attachments`: array of `{ "Id", "FileName", "Contents" }` where **Contents** is **base64** (vendor examples use image/PDF-style attachments).

**Success:** Vendor examples show a `Done.message` style confirmation (exact wrapper may vary — align with latest Postman response).

**Errors:**

- **404** — Tracking ID not found: e.g. “The provided Incident tracking ID is invalid.”

### POST — Get Incident Tracking Id

Use when you **do not already have** a tracking ID.

| | |
|--|--|
| **Path** | `/Primary/restapi/RH/v2/GetIncidentForBillingId` |
| **Method** | `POST` |
| **Headers** | `Authorization: Bearer <JWT>` |

**Body (text/JSON):**

- `outputtype`: `"Json"`
- `SubscriptionKey` (listed in the 2026-11-01 vendor collection). **Eric Hoffmann (Fire Recovery, 2026-12-11):** subscription key should **no longer be required**. Prefer Bearer-only when looking up a tracking ID after a timeout; confirm in a controlled call before changing client code. Keep Needs review + admin resolve until that call succeeds.
- `IncidentNumber`
- `AlarmDatetime` (ISO-style datetime string, e.g. `0001-01-01T00:00:00` in template)

**Success (example):**

```json
{
  "Data": {
    "id": "01f7a420-b27a-4814-a4e6-fc827dd29c32",
    "message": "Request processed successfully."
  }
}
```

**Errors:**

- **404** — e.g. “Incident Not Found. Invalid Incident Number or Alarm Date Time.”

### POST — Get Billing Status for Incident

| | |
|--|--|
| **Path** | `/Primary/restapi/rhpublicapi/flows/incidentbillingstatus/getbillingstatusforincident` |
| **Method** | `POST` |
| **Headers** | `Authorization: Bearer <JWT>`, `Content-Type: application/json` |

**Body:**

```json
{
  "IncidentBillingStatus": {
    "IncidentTrackingID": "<uuid>"
  }
}
```

**Success — `Done.IncidentBillingStatusResponse` fields (vendor):**

- `IncidentTrackingID`, `InvoiceID`, `InvoiceAmount`, `InvoiceAmountDue`, `InvoiceSubmitDate`, `InvoiceStatus`, `LastPaymentDate`, `LastPaymentAmount`, `PaymentPlan` (boolean)

### POST — Get Bulk Billing Status for Incidents

| | |
|--|--|
| **Path** | `/Primary/restapi/rhpublicapi/flows/incidentbillingstatus/getbillingstatusforincidents` |
| **Method** | `POST` |

**Body:**

```json
{
  "BulkIncidentBillingStatus": [
    { "IncidentTrackingID": "<uuid>" }
  ]
}
```

**Success:** `Done.BulkIncidentBillingStatusResponse` — array of per-incident status objects (same financial fields as single call; types may be strings in bulk responses per vendor examples).

**Vendor example (single status):** amounts arrive as strings (`"InvoiceAmount": "2564.00"`), and `InvoiceStatus` is text such as `"Payment Received"`.

### Reporting endpoints (added by the vendor; not used yet)

Both need a `SubscriptionKey` in the body. Dates use `M/D/YYYY`, and results are paged with `Limit` and `Offset`.

| Purpose | Path |
|--------|------|
| Get Payment Reconciliation (payments in a date range) | `/Primary/restapi/rhpublicapi/flows/incidentbillingstatus/getpaymentreconciliation` |
| Get Totals (billing totals in a date range) | `/Primary/restapi/rhpublicapi/flows/incidentbillingstatus/gettotals` |

### Invoice billing (added by the vendor; out of scope)

`Add Invoice For Billing` (`/Primary/restapi/rhpublicapi/flows/v1apis/invoices/addinvoiceforbilling`) and `Get Invoice Billing Status` (`/Primary/restapi/rhpublicapi/flows/v1apis/invoices/getinvoicebillingstatus`) bill businesses for items such as permits and inspections. They are not part of incident billing.

---

## Inspection billing (defer — reference only)

Use these when the product is ready to support **inspection** cost recovery. Not required for the first **incident-only** milestone.

| Purpose | Path (under base host) |
|--------|-------------------------|
| Add Inspection For Billing | `/Primary/restapi/rhpublicapi/flows/v2apis/inspections/rms/addinspection` |
| Add Inspection Attachment For Billing | `/Primary/restapi/RH/v2/AddInspectionAttachmentForBilling` |
| Get Inspection Tracking Id | `/Primary/restapi/RH/v2/GetInspectionForBillingId` |
| Get Billing Status for Inspection | `/Primary/restapi/rhpublicapi/flows/inspectionbillingstatus/getbillingstatusforinspection` |
| Get Bulk Billing Status for Inspections | `/Primary/restapi/rhpublicapi/flows/inspectionbillingstatus/getbillingstatusforinspections` |

Inspection bodies are large (occupancy, person-to-bill, violations, fees, etc.). Copy the **current** schema from Postman when implementing this phase.

---

## How this affects the Fire Ultimate build

1. **Server-side JWT:** Cache or fetch JWT per Fire Recovery call (vendor suggests fresh token); store **API username/password** and optional **default base URL** in **`.env.server`**, not in `DepartmentDetails.payloadJson`.
2. **Tenant-visible settings:** **`SubscriptionKey`**, **`DepartmentName`**, and similar **non-secret** identifiers belong in **tenant-scoped** storage (e.g. `Tenant` fields / JSON) once approved — align with **Enable Features → Fire Recovery** UI.
3. **Mapping from NERIS:** Fire Ultimate’s NERIS export payload (`buildIncidentPayload` and form values) must be **mapped** into Fire Recovery’s `Incident` / `IncidentToBill` structure (field names differ from NERIS JSON).
4. **Prefer Add NERIS Incident for Billing** when confirmed with vendor; keep **legacy** path only if needed for transition.
5. **Attachments:** Optional follow-up calls with **base64** content; do not log full payloads in production logs (PHI).

---

## Related docs in this repo

- [docs/integrations.md](../integrations.md)
- [docs/incident-lifecycle.md](../incident-lifecycle.md)
- `server/neris-proxy.mjs`, `.env.server.example`

---

*Last updated: 2026-11-01 — Full vendor collection saved under `vendor/`; vendor notes and Fire Ultimate field decisions added. First populated 2026-04-11.*
