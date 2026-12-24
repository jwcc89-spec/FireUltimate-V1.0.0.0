# NEMSIS / IDPH correspondence log

Newest first. Facts that change the plan are copied into the canvas (`docs/plans/canvases/nemsis-compliance-plan.canvas.tsx`).

## 2026-12-24 — Kelly Vrablic (IDPH): data submission credentials

**Received.** Kelly sent the data submission login for Crescent-Iroquois EMS (agency IL-6773, system 0746), active 5 minutes after her email.

- Username: `IL-6773-a`. **The password is not recorded here or anywhere in the repo.** The operator keeps it in a password manager; it goes only into the server environment when step 8.2 is approved.
- Web service (biospatial, the state's NEMSIS repository): `https://data.biospatial.io/NemsisWsService/?wsdl`
- Static IPs for that service: `13.248.137.244`, `76.223.11.60` (for outbound allow-lists; Render does not restrict outbound traffic).
- Kelly said on 2026-12-10 there is **no test endpoint**: anything sent goes to the live state repository. Made-up charts must never be submitted.

**Not done:** no call has been made to the service. Step 8.2 needs operator approval first.

## 2026-12-23 — EMS|MC (billing, plan step 14.1)

**Sent by operator (emsmc.com Contact Us form):** the 8 questions from `docs/ems/emsmc-billing-research.md` ("Questions for the operator to ask EMS|MC"). No direct email address was found. No patient data was sent.

**Waiting:** EMS|MC reply, likely after the holidays. Step 14.2 (billing hand-off) waits on it.

## 2026-12-22 — NEMSIS TAC ticket NEMSD-7883

**Received.** Bengie Alexandre said a Compliance Testing Application account is required before testing, a Vendor Service Account submits test data, and the Okta user account logs in to view results. He asked us to review the account details and submit the application so they can set up the VSA and Okta accounts. Amanda Pope said email replies to the support desk are disabled; reply on the ticket.

**Sent by operator (help desk, NEMSD-7883):** follow-up posted on the ticket. Exact ticket text was not pasted into this log.

**Waiting:** NEMSIS reply. Do not treat a Jira “join team nemsis.jira” prompt as ticket access; that queue URL is a staff page. Use the customer portal.

**Product identity decided the same day:** Creator `Fire Ultimate HQ`, software name `Fire Ultimate`, version `2.1.2`.

## 2026-12-10 — Kelly Vrablic (IDPH EMS Data Manager)

**Received.** Kelly wrote:

> We don't require compliance testing from software vendors/agencies.
>
> I have attached a memo we had sent out several times throughout this year regarding NEMSIS v3.5.1 as well as our 3.5.1 state rules.
>
> When does Crescent-Iroquois (IL-6773) plan to go live with you? If this is happening within the next 2 weeks—let me know and I will provide you credentials to report to us/NEMSIS. If this won't be occurring for some time, we ask the vendors to reach out closer to the go live date.

**Attachments (filed in `illinois/`):**
- `IDPH_NEMSIS_3.5.1_memo_2026-08-13.pdf` — IDPH memo (Bobby Van Bebber, 2026-08-13) to EMS systems, providers and vendors. IDPH accepts NEMSIS 3.5.1; 3.4.0 not accepted after 2026-09-01. ePatient.25 Sex must be filled to pass validation (defaulting to Not Recorded is acceptable); ePatient.13 Gender is still collected. Elements Illinois added: dRecord.01–03 (software creator, name, version), eMedications.13, eOutcome.21, ePatient.13, ePatient.23, ePatient.24, ePatient.25, eProcedures.14, eProcedures.15, eScene.25, eVitals.34.
- `IL_v3.5.1_State_Rules.pdf` — the plain-language list of the 201 Illinois validation rules for 3.5.1 (the human-readable version of the Illinois Schematron). Each rule has an alert level: **Fatal** (file rejected), **Error**, or **Warning**. Rules marked "updated in 3.5.1": 55 (ePatient.14 Race accepts any pertinent negative), 149 and 150 (eMedications.04/.05 not required when the medication was given before this unit's care).

**What it means for the plan:**
- IDPH has no vendor test step. NEMSIS TAC certification (Stage 7) is not an Illinois gate; it becomes optional.
- Live/test credentials come from Kelly about two weeks before go-live. Contact her then.
- Illinois Fatal rules to build for: dAgency.01 from the IDPH agency list, dAgency.02 and eAgency.01 equal to dAgency.01, and the custom element "Illinois EMS System Number" (4-digit, every record, not equal to the agency number). Crescent-Iroquois EMS (6773) is in EMS System `0746` per `illinois/ems-agency-numbers.json`.
- eResponse.13 (unit) must be a 2-digit number, `NT`, a 6-digit agency+unit number, or a 4-digit number + `NT`. Our chart stores apparatus names today.

**Draft reply (not sent; operator to send):**

> Hi Kelly,
>
> Thank you for the memo and the 3.5.1 state rules — that is exactly what we needed.
>
> On timing: Crescent-Iroquois (6773) has not signed with us yet. Our software target is the end of December, so if they commit, go-live would most likely be in January rather than within the next two weeks. We will reach out about two weeks before a real go-live date for credentials, as you suggested.
>
> A few questions so we can build to your rules now:
> 1. Just to confirm: IDPH does not require NEMSIS TAC compliance certification before an agency can submit through our software? We have requested our NEMSIS vendor account and plan to complete it, but want to know whether Illinois requires it.
> 2. Is there an Illinois 3.5.1 Schematron (.sch) file? The newest on the IDPH page is IL_v3.5.0_20231120. While testing it we noticed one rule calls matches() on an element that can repeat, which fails in some validators when a record has two values (for example BS and DO). Happy to send details.
> 3. Is there an Illinois StateDataSet XML we should load, or should we use the agency and destination code lists on the IDPH page?
> 4. When the time comes, will submission be through the NEMSIS V3 web service, and is there a test endpoint we can use before go-live?
> 5. Two data checks: we have Crescent-Iroquois in EMS System 0746 for the "Illinois EMS System Number" custom element — is that right? And for eResponse.13, do you prefer the 2-digit unit ID or the 6-digit agency + unit ID (for example 677301)?
>
> Thanks,
> Jeremy Wichtner
> Fire Ultimate HQ
> 815-383-0799

## 2026-12-10 — Bengie Alexandre (NEMSIS TAC) — vendor accounts

**Received.** NEMSIS asked us to confirm details for two accounts. The **Vendor Service Account (VSA)** submits test data and is not used to log in. The **personal Okta account** logs into the Compliance Testing Application (CTA) to view results.

**Sent by operator:**

Vendor Service Account
- Vendor Name: Fire Ultimate HQ
- Software Name: Fire Ultimate
- Email: jeremy@fireultimatehq.com
- User responsible: Jeremy Wichtner
- Phone (user): 815-383-0799
- Phone (vendor): 779-301-5847

Personal Okta Account
- Name: Jeremy Wichtner
- Vendor Name: Fire Ultimate HQ
- Software Name: Fire Ultimate
- Email: jeremy@fireultimatehq.com
- Phone: 815-383-0799

**Waiting:** NEMSIS to create both accounts. VSA credentials are a secret: server environment only, never in the repo or `payloadJson`.

**Note:** the names registered here should match what the software writes in dRecord.01 (Software Creator = "Fire Ultimate HQ") and dRecord.02 (Software Name = "Fire Ultimate"). Confirmed 2026-12-10: "Fire Ultimate HQ" is the legal business name (a DBA). The parent company name is not to appear on anything. Kelly's reply was sent by the operator 2026-12-10.

## Kelly (IDPH) follow-up, 2026-12-10
- State does not require vendor testing; check NEMSIS for its own requirements.
- About a week before go-live, email Kelly for endpoint credentials. There is no test endpoint.
- Kelly supplies system numbers with the credentials; system 0746 for Crescent-Iroquois is correct.
- IDPH does not dictate vehicle labels. Most agencies use agency number + an arbitrary unit number; this agency's one unit is 677302 (agency 6773 + 02).
