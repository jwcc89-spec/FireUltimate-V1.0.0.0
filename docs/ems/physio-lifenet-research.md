# Physio (Stryker) LIFENET and the LIFEPAK 35 — research (NEMSIS plan step 14b.1)

Updated: 2026-12-24 (America/Chicago). The department's monitor is the **LIFEPAK 35** (corrected from LIFEPAK 15 on 2026-12-24). The LIFENET findings below apply to both models; emsCharts lists LIFEPAK 15 and 35 on the same LIFENET API. Research only. No contact with Stryker / Physio, no live connection, and no patient data imported.

Physio-Control is now part of Stryker. Its cloud is the **LIFENET System**. Sources are public Stryker documents and other ePCR vendors' help pages, not a Stryker developer spec. Items marked **Ask Stryker** need the operator or the department's LIFENET account holder.

## Sources

- Stryker LIFENET security and technical information: https://www.stryker.com/content/dam/stryker/ems/resources/tech-specs-security-info/LIFENET_Security_Information_US.pdf
- Stryker LIFENET product page: https://www.stryker.com/us/en/emergency-care/products/lifenet-system.html
- Stryker enterprise BAA for LIFENET: https://www.stryker.com/content/dam/stryker/legal/it-direct-channel/lifenet/Stryker%20Enterprise%20BAA%20.pdf
- emsCharts LIFENET API integration (LIFEPAK 15 and 35): https://help.zollonline.com/emscharts/Content/Integrations/ECG/LifeNet%20API%20Integration.htm
- AngelTrack LIFENET / LIFEPAK integration: https://support.angeltrack.com/help/stryker.htm
- CloudPCR cardiac monitors (Nov 2026): https://university.unified-solutions.io/cloudpcr/cardiac-monitors
- Mobile Medic / Digital EMS (Oct 2026): https://www.digitalemsinc.com/blog/zoll-lifepak-monitor-ingestion-epcr/
- ESO cardiac monitor setup: https://www.firehousesoftware.com/webhelp/ESO_Admin/Content/Admin/EHR/03_ConfigureCardiacMonitors.htm
- Physio-Control LIFENET server-to-ePCR announcement (2013, LIFEPAK SDK): https://www.jems.com/patient-care/physio-control-introduces-cloud-based-li/

## What LIFENET provides (from public sources)

| Question | What the sources say | Confidence |
| --- | --- | --- |
| API or file export? | Two paths. **LIFENET API** (cloud to cloud; emsCharts, CloudPCR, Mobile Medic, AngelTrack use it) and the older **LIFEPAK SDK** server-to-server path, which emsCharts says the API replaces. LIFENET Export also sends 12-leads as **HL7 aECG XML** to hospital systems. Stryker's security sheet describes SOAP over HTTPS to lifenetsystems.com. | API exists. **Ask Stryker** for the vendor/partner spec |
| What data comes over | Case vitals, 12-lead and 15-lead ECGs, rhythm strips and events (shocks, NIBP, annotations, code markers), and a PDF case report. emsCharts lets the agency choose which attachments to import. Raw LIFEPAK case files (for example LIFEPAK 15 PCO files) were not available in emsCharts' first API release; ask whether LIFEPAK 35 raw files are. | Confirmed by several vendors |
| How a case is matched to a chart | By **monitor serial number** plus time: the case start must fall between patient contact and back in service (AngelTrack). Crews can also search by time window, serial number or patient name (Mobile Medic) or pick a Case ID (emsCharts). | Confirmed |
| When | After the monitor transmits a case to LIFENET (during or after the call). emsCharts reports about 5 seconds from LIFENET to chart. | Confirmed |
| Login / setup | Department's **Stryker LIFENET account ID**, every monitor registered with its serial number, monitors synced to LIFENET, and correct time zone on each monitor. The ePCR vendor needs its own Stryker partner access. | Department side confirmed. Vendor side: **Ask Stryker** |
| BAA | Stryker has a standard enterprise BAA that the department accepts when it orders LIFENET. Stryker says it does not store patient data long term (12-lead reports kept up to 7 days for LIFENET Alert). | Department BAA exists. **Ask Stryker** whether an ePCR vendor signs its own |
| Cost / partner program | Not public. Developer contact: Stryker Data Solutions, 800-732-3081, solutionssupport@stryker.com (from the security sheet). | **Ask Stryker** |

**Snapshotting matters.** A LIFEPAK case holds many readings. NEMSIS and state registries expect a few well-filled vitals rows, so AngelTrack only makes a vitals row and an ECG row at 12-lead, 15-lead, shock, NIBP and annotation events. It then fills each row from the next 60 seconds of readings. We would need the same rule, or the chart fills up with hundreds of thin vitals rows.

## What Fire Ultimate already has

- **Vitals section** with about 70 eVitals elements, plus ECG fields (eVitals.03 rhythm, eVitals.04 ECG type, eVitals.05 interpretation method).
- **Device section** (eDevice.01–.07), including eDevice.05 waveform file, stored as base64 (up to 400,000 characters on the server).
- **File attachments** (eOther.11) and the NEMSIS export of all of the above.
- **No** monitor list per department, no LIFENET account setting, and no server-side job that calls an outside API for chart data.

## What would need to be built (after the operator approves)

1. **Monitor list per department** (EMS settings): name, serial number, maker. Stored in the existing EMS settings JSON (no schema).
2. **LIFENET account setting**: department's Stryker account ID in settings, plus our vendor credentials in the server environment only (never `payloadJson` or the browser).
3. **Server client for the LIFENET API**: find cases by serial number and time window, scoped to the tenant, every call logged.
4. **"Import from monitor" on the chart**: crew picks a case; the server converts it to vitals and ECG rows using snapshot rules; the crew reviews before saving. Imported rows can be edited like typed rows.
5. **Attachments**: 12-lead PDF or images into eOther.11 / eDevice.05. Large files may need real file storage instead of base64 in the chart; that is a storage decision and may need schema approval (same open question as the QM Files tab).
6. **Before any real data**: Stryker partner agreement, a test LIFENET account with made-up cases, and the department's BAA with Stryker.

## Questions for the operator to ask Stryker (or the department's LIFENET account holder)

1. Does the department (Crescent-Iroquois) already have a LIFENET account, and are its LIFEPAK 35s sending cases to it?
2. How does a new ePCR vendor get LIFENET API access? Is there a partner program, a cost, and a test account?
3. Is the LIFENET API REST or SOAP, and is there a written spec (data format for vitals, events, 12-leads)?
4. Does the ePCR vendor sign its own BAA with Stryker, or is the department's BAA enough?
5. Can the API return the PDF case report and 12-lead images, and the raw LIFEPAK 35 case file?
6. How long do cases stay available to pull (the security sheet says up to 7 days for LIFENET Alert)?
