# EMS|MC billing hand-off — research (NEMSIS plan step 14.1)

Updated: 2026-12-23 (America/Chicago). Research only. No contact with EMS|MC, no live connection, and no patient data sent.

Sources are public city and county bid documents, not EMS|MC technical specs. Anything marked **Ask EMS|MC** must be confirmed by the operator or by a department that already sends charts to EMS|MC.

## Sources

- EMS|MC proposal to Tempe, AZ (2017): https://public.destinyhosted.com/casagdocs/2026/CCREG/20260615_2807/9836_4-EMSMC_Proposal-Tempe.pdf
- Teton County, WY staff report and EMS|MC proposal (Feb 2026): https://www.tetoncountywy.gov/DocumentCenter/View/39211/02032-Bid-Award-for-Ambulance-Billing-Vendor
- Haines Borough, AK agenda bill with EMS|MC proposal (2025): https://www.hainesalaska.gov/media/97906
- Oakland Park, FL agenda attachment with EMS|MC proposal: https://oaklandpark.novusagenda.com/agendapublic/AttachmentViewer.ashx?AttachmentID=39446&ItemID=11408
- First Due and EMS|MC partner page: https://www.firstdue.com/partners/ems-mc
- ImageTrend Elite Auto Billing Exports (how the largest EMS|MC partner sends charts): https://www.imagetrend.com/product-feature-sheets/auto-billing-exports-elite/
- ESO billing file extracts (how another ePCR hands off to billing companies): https://www.firehousesoftware.com/webhelp/ESO_Admin/Content/Admin/Extracts/00_BillingFileExtractIntro.htm

## What EMS|MC needs (from public sources)

| Question | What the sources say | Confidence |
| --- | --- | --- |
| NEMSIS 3.5.1 EMS dataset XML? | EMS\|MC says it has imported ImageTrend NEMSIS 2 and NEMSIS 3 data. ImageTrend sends billing exports as NEMSIS v3.5 files. No source names 3.5.1 directly. | Likely yes. **Ask EMS\|MC** |
| How files arrive | "Direct import … into our billing system through a secure server." ImageTrend offers two methods: SFTP file drop (password or SSH key) or the NEMSIS v3 web service (near real time). ESO drops billing files on its own FTP server for the billing company to pick up. | SFTP or NEMSIS web service. **Ask EMS\|MC** which one, and who hosts it |
| How often | EMS\|MC describes "daily receipts" and "transports imported daily". | Daily at least |
| Login | Not public. Expect an SFTP account or web service login issued per agency. | **Ask EMS\|MC** |
| Agency (DEM) file | Not mentioned. They load agency, rates and payers during onboarding (EMStart, 45–60 days). | Probably not needed. **Ask EMS\|MC** |
| Import confirmation | Yes. A daily Import Confirmation Report (ICR) and a run reconciliation report go to the agency. | Confirmed |
| Attachments and PDF | Billing staff review "each portion of the transport, including all attachments & narratives". ImageTrend exports can include file attachments and a PDF copy of the chart. Missing signature or PCS forms put the trip on hold. | They want the narrative, signatures and attachments. **Ask EMS\|MC** whether a PDF copy is required |
| BAA | Onboarding starts only "after the contract & BAA are fully executed". | Confirmed. The BAA is between the department and EMS\|MC. Ask whether Fire Ultimate also needs one as the sender |
| Only billable charts? | Not stated. ImageTrend lets the agency choose which incidents export. | **Ask EMS\|MC**. Our QM "Approved – Do Not Bill" status can do this filter |
| Corrections after send | ImageTrend and ESO both allow sending a chart again. | **Ask EMS\|MC** how they handle a resent or changed chart |

EMS|MC also pulls hospital face sheets and runs its own insurance lookup (EMSurance), so missing insurance details on our chart do not block their import.

## What Fire Ultimate already has

- **NEMSIS 3.5.1 EMS dataset XML per chart**: `GET /api/ems/reports/:id/nemsis.xml` (`server/modules/ems.mjs`, built by `server/modules/emsNemsisXml.mjs`). Admin only, scoped to the tenant, and every download is written to the access log. The file passes the national and Illinois checks we already run for IDPH.
- **Billing fields on the chart**: ePayment section, with resident ZIP auto-fill for ePayment.08 (step 13.12). The lock skips ePayment.01 and ePayment.50.
- **Narrative, signatures and attachments**: in the chart and written into the XML. Attachment and signature images go out as base64 (eOther.11, eOther.18).
- **Agency (DEM) file**: `GET /api/ems/dem.xml`.
- **Billable filter**: QM review statuses include "Approved" and "Approved – Do Not Bill" (`server/modules/emsQm.mjs`).
- **Printable PCR**: `EmsPrintView` prints from the browser. There is no server-made PDF.
- **Identity**: the files name Fire Ultimate HQ as creator, Fire Ultimate as software, and the version from `package.json`.

## What would need to be built (after the operator approves)

1. **Billing export setting per agency** (EMS settings): on or off, method (SFTP or NEMSIS web service), host, folder, and which charts to send (locked only, QM-approved only, skip "Do Not Bill"). The password or SSH key stays in server environment or secret storage, never in `payloadJson` or the client.
2. **Batch or queue**: collect qualifying charts (locked, and QM-approved if the agency asks), build each XML with the existing builder, and record which chart was sent, when, and the result. This probably needs a new table, so it needs schema approval.
3. **Sender**: SFTP upload or NEMSIS web service client, run on a daily (or more frequent) schedule, plus a manual "send again" for one chart. Use the same `logAccess` audit trail.
4. **Server-made PDF of the chart**, only if EMS|MC requires it. Today's print is browser-only.
5. **Import confirmation handling**: at first, the agency reads the EMS|MC ICR emails. Later we could match ICRs to sent charts if EMS|MC returns them in a readable form.
6. **Before any real data**: an executed BAA (department and EMS|MC, and Fire Ultimate if required), a test agency on the EMS|MC side, and test files with made-up patients only.

A first build that needs no schema: a "download billing batch" button. It would let an admin download a zip of the locked, QM-approved charts' XML for a date range, so the department could upload them by hand while the automatic send waits on the decisions above.

## Questions for the operator to ask EMS|MC

1. Do you accept NEMSIS 3.5.1 EMS dataset XML from a new ePCR vendor? Do you have a vendor spec or test process?
2. SFTP or NEMSIS v3 web service? Who hosts the SFTP server? How are logins issued per agency?
3. Do you need a PDF copy of the chart, separate signature or PCS images, or only what is inside the XML?
4. Do you need the DEM file, or any custom (non-NEMSIS) fields?
5. Should we send every locked chart, or only charts a department marks billable? How do you handle a chart sent again after a correction?
6. What does the Import Confirmation Report look like, and can it come back to us electronically?
7. Does Fire Ultimate need its own BAA with EMS|MC as the sending vendor?
8. Is there a vendor partner program (like the ImageTrend and First Due partnerships), and what does it cost?
