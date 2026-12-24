# ePCR data handling review (NEMSIS plan step 9.3)

Reviewed 2026-12-24 on branch `NEMSIS/compliance`. This covers the agent's part of 9.3: where patient data goes inside Fire Ultimate. The operator's part (written policies, risk assessment, sign-off) is the checklist at the end.

## What was checked

| Area | Finding | Status |
| --- | --- | --- |
| Server logs (`console.*` in ePCR, QM, notifications, error handlers) | Log lines carry only error names, codes, route paths and short messages. No chart payloads, patient names or request bodies are logged. The global error handler logs method, path, status and error type only. | OK |
| Request web addresses | Patient Lookup sent last name, first name and date of birth in the web address (`GET /api/ems/patients?lastName=…&dob=…`). Render and Cloudflare record full web addresses in their request logs. | **Fixed:** now `POST /api/ems/patients/search` with the details in the request body. |
| Other ePCR web addresses | Report and review lists only filter by ids, status and "mine". Chart ids are random, not patient data. | OK |
| Text, email and app alerts | Only two ePCR alerts exist. "ePCR needs my fix" sends the report number only. "Restock list" sends supply names and counts that come from the admin's Pick Lists, never chart free text. ePCR sends no email. | OK |
| Browser storage | The ePCR pages store only the last-activity time (for the 15-minute sign-out). No chart data is kept in the browser. | OK |
| Outside analytics / error trackers | None in the app (no Sentry, analytics or tracking scripts). | OK |
| Who opened a chart | Every chart open, NEMSIS file download, Check and patient search hit is written to `EmsAccessLog` (9.2). | OK |
| Printed chart | The Social Security number is masked on the print view. | OK |
| Social Security number (`ePatient.12`) on screen and in the database | Stored as plain text inside the chart's JSON. Neon encrypts the whole database on disk and all connections use TLS, but anyone who can open the chart sees the full number on screen. | **Decision needed** (below) |
| Locked-chart edits (16.1) | History stores the old and new value of each reviewer edit, cut to 80 characters. If a reviewer edits the SSN, the old and new numbers would appear in History. | Covered by the SSN decision below |

Not part of ePCR, noted only: CAD dispatch emails can contain short patient descriptions (for example age and complaint). They are stored with incidents, outside the ePCR module.

## Decisions for the operator

**Decided 2026-12-24: Option B (keep as is).** Revisit if the agency or a BAA review asks for field encryption.

1. **SSN field encryption.** Option A: encrypt `ePatient.12` on the server with a key kept only in the server environment (Render), and show it masked (last 4) unless an ePCR reviewer clicks Show. Option B: keep as is (whole-database encryption at Neon). Option A needs a new server secret and touches how charts are saved, so it needs operator OK first. SSN is optional in national NEMSIS 3.5.1; confirm whether the Illinois state data set requires it before deciding to drop it.
2. **Keep SSN out of History.** If Option A is chosen, History would record "changed" instead of the numbers.

## Operator checklist (before the demo banner comes off for the live agency)

- [ ] Signed BAAs on file for Neon, Render and Cloudflare (step 9.1), and for Twilio if alert texts ever carry patient data (today they do not).
- [ ] Written HIPAA policies: who gets ePCR access, how access is removed when someone leaves, the 15-minute sign-out on shared station computers.
- [ ] Risk assessment written and dated (the table above can be its technical section).
- [ ] SSN decision made (above).
- [ ] Breach response plan: who to call, and how the access log is pulled for a chart.
- [ ] Sign-off: operator name and date.
