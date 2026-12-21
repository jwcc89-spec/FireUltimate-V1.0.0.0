import {
  Callout,
  Card,
  CardBody,
  CardHeader,
  Divider,
  H1,
  H2,
  Pill,
  Row,
  Stack,
  Table,
  Text,
  useHostTheme,
  useState,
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
}

interface StageDef {
  id: string;
  name: string;
  summary: string;
  steps: Step[];
}

const stages: StageDef[] = [
  {
    id: "0",
    name: "Stage 0 — Groundwork: official files, tools, and a gap list",
    summary:
      "Get every official NEMSIS and Illinois file into the repo, approve the XML tools, and measure exactly what the chart cannot capture yet. No app changes.",
    steps: [
      {
        n: "0.1",
        title: "Save the official NEMSIS 3.5.1 files in the repo",
        status: "Done",
        problem:
          "The pre-testing package has the test cases but only 2 pre-test rules per dataset. The official XSD files and the full national Schematron (version 3.5.1.251001CP2) are separate downloads.",
        why: "Everything we build is checked against these files. Without them we are guessing.",
        fix:
          "Download the 3.5.1.251001CP2 XSDs and national Schematron from nemsis.org into docs/ems/nemsis-3.5.1/ (xsd/, schematron/). Record the source URL and date in docs/ems/README.md.",
        who: "Agent (operator only if a download needs the vendor login)",
        done: "XSDs and national Schematron are in the repo with their version number.",
      },
      {
        n: "0.2",
        title: "Get the Illinois Schematron and Illinois state data set",
        status: "Done",
        problem:
          "IDPH publishes its own rules (Schematron) and a StateDataSet file (agency, facility, and code lists). We do not have either in the repo.",
        why: "IDPH validation runs the Illinois rules. The state data set fills agency and hospital lists.",
        fix:
          "Download from the IDPH Illinois NEMSIS Specifications page into docs/ems/illinois/. If a file is not public, ask Kelly Vrablic in the same reply thread.",
        who: "Agent; operator if IDPH must send it",
        done: "Illinois Schematron and StateDataSet saved, or the request to Kelly is logged in Still open.",
      },
      {
        n: "0.3",
        title: "Approve the XML tools (new packages)",
        status: "Done",
        problem:
          "The server runs on Node only (no Java on Render). NEMSIS Schematron uses XSLT 2.0, which needs a real XSLT 2.0 engine.",
        why: "Decided: validation runs inside FireUltimate on the server.",
        fix:
          "Approved 2026-12-09: xmllint-wasm (XSD check, no native build) and saxon-js + xslt3 (Schematron, compiled to a .sef file by a script). Agent confirms licences and bundle size when installing.",
        who: "Agent installs (approved)",
        done: "Packages approved and added; build still passes on Render.",
      },
      {
        n: "0.4",
        title: "Gap report: test-case elements vs the chart",
        status: "Done",
        problem:
          "Result (docs/ems/pretest-coverage.md, 2026-12-09): the 5 EMS test cases use 396 elements. 254 have a place on the chart, 7 are written by the software, 135 are missing. The DEM case uses 150 more agency elements; none have a screen yet except dAgency.01/.02 on EMS Settings (counted in the EMS rows).",
        why: "TAC testing means entering these cases through our screens, so every element must have a place to go.",
        fix:
          "Extend scripts/ems/build-field-map.mts to also read the pre-test XML and write docs/ems/pretest-coverage.md (element, case, where it lives, or MISSING / AUTO).",
        who: "Agent",
        done: "Coverage report committed; Stage 4 and 5 lists come from it.",
      },
    ],
  },
  {
    id: "1",
    name: "Stage 1 — Validator on the server",
    summary:
      "FireUltimate checks any NEMSIS file against the XSD, the national Schematron, and the Illinois Schematron, and explains errors in plain language.",
    steps: [
      {
        n: "1.1",
        title: "Validation engine",
        status: "Done",
        problem: "Nothing checks our XML today; the draft export has never been validated.",
        why: "Every later stage depends on a trustworthy pass or fail.",
        fix:
          "server/modules/emsNemsisValidate.mjs: XSD check, then national Schematron, then Illinois Schematron. Returns a list of {level, element, message} and the raw NEMSIS diagnostic.",
        who: "Agent",
        done:
          "Pre-test files in xml/full and xml/national pass; each file in xml/fail fails with the expected rule. Covered by npm test.",
      },
      {
        n: "1.2",
        title: "Validate button on the chart and in EMS Settings",
        status: "Updated",
        problem: "Crews and reviewers need to see problems before a report is locked or sent.",
        why: "Plain-language errors with links are faster than reading XML.",
        fix:
          "POST /api/ems/reports/:id/validate (ems.write, same tenant only). Review tab lists errors and warnings with jump links, like the existing missing-field list.",
        who: "Agent",
        done: "On staging, a made-up chart shows its NEMSIS errors on the Review tab.",
      },
    ],
  },
  {
    id: "2",
    name: "Stage 2 — Correct patient care report XML (EMSDataSet)",
    summary: "Rebuild the draft export so it matches the official structure exactly.",
    steps: [
      {
        n: "2.1",
        title: "Build the XML from the XSD structure",
        status: "Done",
        problem:
          "server/modules/emsNemsisXml.mjs (135 lines) writes groups flat. Blood pressure, GCS, patient name and other sub-groups must be nested, and element order must follow the XSD.",
        why: "Any order or nesting error fails the XSD before Schematron even runs.",
        fix:
          "Generate a structure map from the XSDs (script, like build-nemsis-elements.mjs) and write the XML by walking that map. Add PatientCareReport UUIDs, the Header DemographicGroup, software name and version.",
        who: "Agent",
        done: "A full made-up chart exports XSD-valid XML.",
      },
      {
        n: "2.2",
        title: "Not Values, pertinent negatives, and code mapping",
        status: "Done",
        problem:
          "Blank required elements need Not Values (Not Recorded / Not Applicable). Cities must be GNIS codes, counties FIPS codes, and times need the UTC offset.",
        why: "These are the most common national Schematron failures.",
        fix:
          "Fill Not Values by element rules from the dictionary; map city names to GNIS and counties to FIPS (from the state data set); keep the America/Chicago offset already added.",
        who: "Agent",
        done: "National Schematron has no errors on a full made-up chart.",
      },
    ],
  },
  {
    id: "3",
    name: "Stage 3 — State data set import and custom elements",
    summary:
      "Import a NEMSIS StateDataSet (STATE-1 for testing, Illinois for real) and show the state's custom elements in the chart.",
    steps: [
      {
        n: "3.1",
        title: "Import a StateDataSet file",
        problem:
          "The pre-test includes 2026-STATE-1 (3 custom elements, certification levels, permitted procedures, medications, protocols, agencies, facilities). Software must load it.",
        why: "TAC testing checks import. Illinois lists (agencies, hospitals) come from the same format.",
        fix:
          "Upload on EMS Settings (ems.manage). Parse and store per department in EmsAgencySettings JSON (decided 2026-12-10, no migration). Deferred until after the Illinois work (TAC is optional for Illinois).",
        who: "Agent; operator approves storage",
        done: "STATE-1 imports; its agencies, facilities, and levels appear in pick lists for that department only.",
      },
      {
        n: "3.2",
        title: "Custom elements in the chart and the export",
        problem: "STATE-1 adds eHistory.904 Recent International Travel and extends eDisposition.21 and dFacility.01.",
        why: "Custom results must export as eCustomResults / dCustomResults.",
        fix: "Render imported custom elements in the matching chart section; export them in the custom results groups.",
        who: "Agent",
        done: "EMS-1 to EMS-5 cases can record the STATE-1 custom values and they export correctly.",
      },
      {
        n: "3.3",
        title: "Illinois must-pass rules (from the IDPH 3.5.1 rules list)",
        status: "Done",
        problem:
          "IDPH sent its 3.5.1 rules list (201 rules, 2026-12-10). Fatal rules reject the whole file: agency ID from the IDPH list, dAgency.02 and eAgency.01 equal to it, and the custom element 'Illinois EMS System Number' (4 digits, every record). eResponse.13 must be a 2-digit unit number, NT, or 6-digit agency+unit; the chart stores apparatus names.",
        why: "Without these, IDPH rejects every file from Crescent-Iroquois EMS, whatever else is right.",
        fix:
          "EMS Settings: Illinois EMS System Number (Crescent-Iroquois = 0746 from the IDPH agency list) and an IDPH vehicle number per unit; export them as eCustomConfiguration/eCustomResults and eResponse.13. Default ePatient.25 Sex to Not Recorded when blank (IDPH memo allows it). Compare the 3.5.1 rules list with our 3.5.0 Schematron and note differences (rules 55, 149, 150 changed).",
        who: "Agent",
        done: "A made-up Crescent-Iroquois chart exports with no Fatal or Error results from the Illinois rules. Built 2026-12-10: the export adds the System Number custom element and the IDPH Vehicle # (new column on EMS Settings > Units); the File Check flags Fatal settings problems; the Illinois check now runs a working copy of the Schematron that follows the 3.5.1 list (docs/ems/illinois/rules-3.5.1-vs-3.5.0.md). Operator click-tested OK 2026-12-13 (Units IDPH Vehicle # + chart File Check).",
      },
    ],
  },
  {
    id: "4",
    name: "Stage 4 — Agency demographics (DEMDataSet)",
    summary:
      "Illinois requires a DEM file. Build the admin screens for agency, contacts, configuration, stations, vehicles, personnel, devices and facilities, plus its XML.",
    steps: [
      {
        n: "4.1",
        title: "Agency demographics screens",
        status: "Done",
        problem: "The DEM test case has 153 elements across dAgency, dContact, dConfiguration, dLocation, dVehicle, dPersonnel, dDevice, dFacility.",
        why: "No DEM file means no IDPH submission and no TAC pass.",
        fix:
          "New tabs on EMS Settings. Reuse what exists: vehicles from Apparatus, people from Personnel Management (EMS level/license already there), facilities from the destination list. Any new person field needs your OK first.",
        who: "Agent; operator approves storage and person fields",
        done: "DEM-1 test case can be fully entered on staging in a test department.",
      },
      {
        n: "4.2",
        title: "DEM XML export and validation",
        status: "Done",
        problem: "Nothing writes DEMDataSet today.",
        why: "Sent with the EMS data and tested by TAC.",
        fix: "GET /api/ems/dem.xml (ems.manage), same structure-map writer as Stage 2, validated by Stage 1.",
        who: "Agent",
        done: "Exported DEM-1 passes XSD and national Schematron.",
      },
    ],
  },
  {
    id: "5",
    name: "Stage 5 — Fill the chart gaps from the test cases",
    summary: "Add the patient care report fields the test cases use but the chart cannot capture yet.",
    steps: [
      {
        n: "5.1",
        title: "Add missing EMS elements",
        status: "Done",
        problem:
          "About 110 to 130 EMS elements (count from 0.4) such as eOutcome, eLabs, eDevice, parts of eHistory, ePayment, eScene, eDispatch, eDisposition, eTimes, eSituation.",
        why: "Each test case must be entered through the screens.",
        fix:
          "Add them to emsForm.ts in the right ESO-style tab, keyed by element ID. Software and agency elements (eRecord, eResponse.01/02) fill automatically.",
        who: "Agent",
        done: "Coverage report shows no MISSING rows for EMS-1 to EMS-5. Built 2026-12-10: EMS now 396 used, 380 on the chart, 16 filled automatically, 0 missing (docs/ems/pretest-coverage.md). New Outcome tab, repeating cards (other agencies, devices, labs with images, protocols, crew safety, attachments, hospital procedures), list inputs, file attach (250 KB), and a dictionary built from the local XSDs. Click-tested OK on staging 2026-12-11.",
      },
      {
        n: "5.2",
        title: "Crew from the schedule",
        status: "Done",
        problem:
          "Picking a unit (for example Ambulance 1) does not fill the crew rows, even when people are on the Personnel > Schedule for that day. Asked 2026-12-06, never built (found in click test 2026-12-10).",
        why: "Crews retype names and levels on every chart; Illinois wants at least two licensed crew IDs per run (rule 23).",
        fix:
          "When a unit is picked, offer to fill eCrew rows from the people on that apparatus for the chart's date and dispatch time (saved schedule days plus the trade and Kelly-day rules the schedule page uses), with level and license from Personnel Management. Crew stays editable. No schema change expected.",
        who: "Agent; operator reviews on staging",
        done: "Ambulance 1 on a scheduled day fills the crew with the scheduled people; changing the unit or date asks before replacing. Built 2026-12-10: Personnel table shows a Schedule offer (Use this crew / Replace / Add only people not listed / Keep what I have) and a Fill from Schedule button; nothing fills by itself. Name and level only (license is not on the chart's crew rows). Click-tested OK on staging 2026-12-11.",
      },
    ],
  },
  {
    id: "6",
    name: "Stage 6 — Pre-test rehearsal on staging",
    summary: "Enter every test case on staging, export, validate, and compare with the expected files.",
    steps: [
      {
        n: "6.1",
        title: "Test department and comparison script",
        status: "Done",
        problem: "We need proof that what crews type produces what NEMSIS expects.",
        why: "This is what the TAC web meeting checks.",
        fix:
          "A staging test department (not demo, not cifpdil) loaded with STATE-1. Script compares our export with xml/full, ignoring the [Your ...] placeholders (UUIDs, timestamps, report numbers).",
        who: "Agent builds; operator enters cases on staging",
        done: "Completed 2026-12-11 on ciems.staging.fireultimate.app: DEM-1 and EMS-1 to EMS-5 all exported and passed XSD + National + Pretest Schematron with 0 errors (0 clinical mismatches, 0 extra elements across all 5 EMS charts); all 4 official fail files failed validation. Added npm run ems:compare-pretest, DEM CodeType dropdown (9924003/9924005), full US STATE_FIPS map, and SuperAdmin test-only Import NEMSIS XML (EMS_TEST_IMPORT_SLUGS=ciems kept on staging Render until closer to go-live). Optional TAC XML attributes (CodeType, ETCO2Type, PhoneNumberType, EmailAddressType, StreetAddress2) parked for Stage 7.",
      },
    ],
  },
  {
    id: "6b",
    name: "Stage 6b — Create the Crescent-Iroquois EMS department (ciems)",
    summary:
      "Crescent-Iroquois EMS gets its own department: ciems.staging.fireultimate.app for testing and IDPH test submissions, then ciems.fireultimate.app for go-live.",
    steps: [
      {
        n: "6b.1",
        title: "Staging department ciems.staging.fireultimate.app",
        status: "Done",
        problem: "Crescent-Iroquois EMS is its own agency (decided 2026-12-09), not part of cifpdil.",
        why: "IDPH test submissions in Stage 8 must come from agency 6773's own department, with its own DEM data and settings.",
        fix:
          "Create the department with npm run tenant:create (slug ciems), add the staging host on Render and DNS, set EMS agency settings (IDPH agency ID 6773), load the Illinois state data set, enter DEM data. Demo banner stays on.",
        who: "Agent prepares exact steps; operator runs DNS/Render steps",
        done: "ciems.staging.fireultimate.app signs in and shows its own empty EMS list; no other department's data visible. Completed and click-tested OK on staging 2026-12-11 (agency 6773, system 0746 via npm run ems:seed-agency; tenant isolation verified). Illinois state data set load waits for 3.1/3.2.",
      },
      {
        n: "6b.2",
        title: "Production department ciems.fireultimate.app",
        status: "New",
        problem: "Go-live needs a production host, but production must not hold real patient data before HIPAA sign-off.",
        why: "Stage 10 go-live.",
        fix:
          "Create the production department and host only when Stage 8 (IDPH approval) and Stage 9 (HIPAA) are close to done; copy agency settings, not test charts.",
        who: "Operator + agent",
        done: "ciems.fireultimate.app ready with agency 6773 settings and live IDPH credentials configured server-side.",
      },
    ],
  },
  {
    id: "7",
    name: "Stage 7 — NEMSIS TAC Collect Data compliance",
    summary:
      "Formal testing with NEMSIS. Optional for Illinois: IDPH said on 2026-12-10 it does not require compliance testing. Starts only after Stage 6 is green and the vendor login works.",
    steps: [
      {
        n: "7.1",
        title: "Apply and test with NEMSIS TAC",
        status: "Updated",
        problem: "The formal application starts a 90-day clock. Vendor accounts (VSA + Okta) requested from NEMSIS 2026-12-10.",
        why: "Not an Illinois gate (Kelly, 2026-12-10). Still useful as a national listing and for agencies in other states.",
        fix:
          "When the Okta/CTA login works and Stage 6 passes: submit the compliance application, run the test cases, attend the web meeting.",
        who: "Operator (agent prepares the files and a checklist)",
        done: "FireUltimate listed as NEMSIS 3.5.1 Collect Data compliant.",
      },
    ],
  },
  {
    id: "8",
    name: "Stage 8 — IDPH validation and automatic submission",
    summary: "Send reports to IDPH automatically, keep a history, and catch up monthly.",
    steps: [
      {
        n: "8.1",
        title: "Submission history table",
        status: "Done",
        problem: "We must know what was sent, when, and IDPH's answer for every report.",
        why: "Illinois requires at least monthly submission; failures must be retried.",
        fix:
          "Done 2026-12-11: applied on staging (34 migrations up to date) and click-tested OK. EmsSubmission table (tenant, EMS or DEM, report id/number, file SHA-256, status, attempts, last/next attempt, IDPH tracking number, response code + summary; no XML kept). Migration 20261211150000_add_ems_submission_and_access_log (adds two tables only). Waiting: operator runs migrate deploy on staging, then the staging merge.",
        who: "Agent; operator applies migration",
        done: "Migration applied on staging before the code merge.",
      },
      {
        n: "8.2",
        title: "IDPH web service client",
        problem:
          "Endpoint, method, and credential format come from IDPH. Kelly issues credentials when go-live is about two weeks away (2026-12-10).",
        why: "Decided: automatic submission.",
        fix:
          "Client for the NEMSIS V3 web service (SubmitData, then status checks) once IDPH confirms. Credentials only in server environment variables or an encrypted store you approve, never in payloadJson or the browser.",
        who: "Agent; operator gets credentials",
        done: "Test submissions to the IDPH test service succeed for Crescent-Iroquois EMS (agency 6773).",
      },
      {
        n: "8.3",
        title: "Submit on lock, monthly catch-up, and a status screen",
        problem: "Reports must not be missed.",
        why: "Rule 77 Ill. Adm. Code 515.350.",
        fix:
          "Send when a report is locked; a monthly job sends anything unsent or failed; EMS Settings shows the submission history (like NerisExportHistory).",
        who: "Agent",
        done: "First submissions accepted by IDPH with the credentials Kelly issues (no separate IDPH test step).",
      },
    ],
  },
  {
    id: "9",
    name: "Stage 9 — HIPAA readiness (runs alongside Stages 1 to 8)",
    summary: "Required before any real patient data. Several steps are business steps, not code.",
    steps: [
      {
        n: "9.1",
        status: "Updated",
        title: "Vendor agreements (BAAs)",
        problem: "Not started. Patient data will sit with Neon (database), Render (server), and Cloudflare.",
        why: "HIPAA requires a BAA with every vendor that stores or handles patient data.",
        fix:
          "Agent lists which plan of each vendor offers a BAA and the cost. Operator signs or chooses a different host. Start now; this can take weeks.",
        who: "Operator (agent researches)",
        done: "Signed BAAs on file for every vendor that touches patient data.",
      },
      {
        n: "9.2",
        status: "Done",
        title: "Who-viewed-what log and session timeout",
        problem: "No record of who opened each patient chart; shared station computers stay signed in.",
        why: "HIPAA access logging and safeguards.",
        fix:
          "Done 2026-12-11, click-tested OK on staging: EmsAccessLog row on chart open (view), NEMSIS file download (export), Check (check) and each chart a patient search returns (patient search). Reviewers see 'Who opened this chart' under Change history. A failed log write never blocks the chart. EMS pages (/reporting/ems) sign out after 15 minutes without keyboard, mouse or touch input in any app tab. Same migration as 8.1.",
        who: "Agent; operator applies migration",
        done: "Reviewer can see the access history for a chart on staging.",
      },
      {
        n: "9.3",
        title: "Data handling review",
        problem: "Charts can hold SSN (ePatient.12), signatures, and other sensitive data.",
        why: "Minimum necessary, encryption, and no patient data in texts, emails, or logs.",
        fix:
          "Check logs and alerts for patient data; field encryption for SSN if needed; written policies and risk assessment (operator).",
        who: "Agent + operator",
        done: "Checklist signed off; demo banner removed only for the live agency.",
      },
    ],
  },
  {
    id: "10",
    name: "Stage 10 — Go live with Crescent-Iroquois EMS",
    summary: "First real agency once IDPH approves.",
    steps: [
      {
        n: "10.1",
        title: "Contract, setup, first live month",
        problem: "No contract yet; they sign once the state approves.",
        why: "Real reports and real submissions.",
        fix:
          "Contract signed; department set up (agency 6773, DEM entered, Illinois state data set loaded); live IDPH credentials; HIPAA checklist done; crew training.",
        who: "Operator + agency; agent supports",
        done: "First month of reports accepted by IDPH.",
      },
    ],
  },
  {
    id: "11",
    name: "Stage 11 — Chart fixes from the operator review (2026-12-13)",
    summary:
      "The operator's list of fixes to the EMS chart. Small fixes come first. Lock, view limits, and admin-only fields need answers first (see Still open).",
    steps: [
      {
        n: "11.1",
        status: "Done",
        title: "Quick chart fixes",
        problem:
          "The red dot stays on Additional Response Mode and Additional Transport Mode after a value is entered. Number of Patients at Scene buttons are in the wrong order. Long Personnel > Level text runs over. Complaint Type starts blank. Initial Patient Acuity is a dropdown. The Flowchart timeline shows every time. The signature label says 'Primary Provider (Crew)'.",
        why: "Crews lose time on every chart.",
        fix:
          "Fix the red dot on multi-select fields. Number of Patients button order: Single, Multiple, None. Personnel Level text wraps or is cut off with the full text on hover. Complaint Type defaults to Chief (Primary). Initial Patient Acuity uses buttons. Stroke Scale Type shows CPSS and RACE as buttons, with the rest under Other. The Flowchart timeline shows only On Scene, At Patient, Depart Scene, and At Destination. Rename the signature to 'Primary Provider'. Check that Work-Related = Yes shows Occupational Industry and Occupation; the chart is already built to do this.",
        who: "Agent",
        done: "Each item checked on ciems staging.",
      },
      {
        n: "11.2",
        status: "Done",
        title: "Time first, then date, and times checked for order",
        problem:
          "In Times, typing '20' in the year jumps out of the box. The date fills in by itself once a time is entered. Times are never checked for order, and Last Known Well can be later than Symptom Onset.",
        why: "Wrong times make bad data and fail state checks.",
        fix:
          "Every date and time pair (Times, Symptom Onset, Last Known Well) shows time on the left and date on the right; leaving the time box fills in the date. Fix the year box. A warning appears when times are out of order (for example Dispatched before PSAP, Depart Scene before On Scene, At Destination before Depart Scene) and when Last Known Well is after Symptom Onset.",
        who: "Agent",
        done: "On staging, an out-of-order time shows a warning beside the field and in the Review list.",
      },
      {
        n: "11.3",
        status: "Done",
        title: "Patient tab: gender, height, address lookup",
        problem:
          "Gender is a dropdown. The chart has no height field. Ethnicity has no Hispanic or Latino choice. Country does not fill itself. Out-of-town addresses need city, state and county typed by hand.",
        why: "Faster entry and complete demographics.",
        fix:
          "Decided 2026-12-13: Gender becomes buttons (Female, Male, Unknown, Other). Corrected 2026-12-14: it is still exported as ePatient.13, because NEMSIS marks it deprecated but the Illinois rules still require it when patient contact is made. Height is a custom field in feet and inches, not exported. No ethnicity field: 'Hispanic or Latino' is already a Race choice. Country fills from the state. A small search button beside County fills city, state, county and country from the street and ZIP using the US Census lookup we already use (County plus the button are as wide as State). Patient home address lookup is enabled too (2026-12-17): staging uses made-up patients, and BAAs will be done before a live department release.",
        who: "Agent",
        done: "Patient tab on staging has the new controls and exports valid XML.",
      },
      {
        n: "11.4",
        status: "Done",
        title: "Crew: multiple roles and non-crew members",
        problem: "Crew Role allows one choice. Students and ride-alongs have no place on the chart.",
        why: "NEMSIS eCrew.03 Crew Member Response Role can repeat, so multiple roles are allowed. No Illinois limit was found in our files.",
        fix:
          "Role becomes a multi-select. Add '+ Non Crew Member' under '+ Add Crew Member', with a free-text name. Decided 2026-12-13: non-crew members show on the chart and the printout only, not in the NEMSIS file.",
        who: "Agent",
        done: "Two roles on one crew member export as two eCrew.03 values. A non-crew member appears on the chart and on the printout.",
      },
      {
        n: "11.5",
        status: "Done",
        title: "Vitals: required vitals, Unable to Obtain, and stroke scale",
        problem:
          "Admins cannot choose which vitals are required. One Unable to Obtain (UTO) button covers everything. The stroke scale is entered twice: in Vitals and on the Forms tab. The vitals row does not show the stroke result.",
        why: "Faster vitals and no double entry.",
        fix:
          "Admin setting for required vitals. Defaults: Blood Pressure, Pulse, Respirations, scoring (GCS) and Pain Scale. Each vital box gets its own UTO button. The top UTO button opens a pop-up with every vital box; ticking one sets it to UTO. Choosing CPSS or RACE opens a side panel with the same questions as the Forms tab and keeps one saved answer. The vitals row shows the result, for example 'RACE 2 Negative' or 'CPSS Positive'.",
        who: "Agent",
        done: "On staging, one stroke entry shows in both places and the UTO pop-up fills the chosen boxes.",
      },
      {
        n: "11.6",
        status: "Done",
        title: "Multiple assessments and Quick Ax (do early, right after 11.1 and 11.2)",
        problem: "Only one assessment per chart, entered one body area at a time. Assessments are not on the timeline.",
        why: "Crews reassess patients; Quick Ax makes a normal exam a few clicks. NEMSIS eExam allows repeated assessment groups, each with its own time (eExam.03).",
        fix:
          "Assessments tab like ESO (operator screenshots 2026-12-14): each assessment has time then date, Delete Ax and Quick Ax at the top, then rows grouped as Mental Status; Skin; HEENT (Head, Face, Eyes, Neck); Chest (Chest, Heart Sounds, Lung Sounds); Abdomen; Back; Pelvis/GU/GI; Extremities (Left Arm, Right Arm, Left Leg, Right Leg); Neurological. Untouched rows read 'Not Assessed'. The bottom bar shows 'Total N Assessments' with Add Assessment (blank) and Add Ongoing Assessment (copies the last assessment's findings as the starting point). Quick Ax opens a pop-up with 9 cards; each card has Normal Baseline (Mental Status, Neurological) or No Abnormalities (others), Not Assessed (default), and an 'Assess >>' link to the detail rows. The pop-up note says that 'No Abnormalities' means every listed problem for that area was checked and not found. Choosing it fills that area's NEMSIS 'normal' value. Each assessment shows on the timeline at its time.",
        who: "Agent",
        done: "On staging, Quick Ax fills a normal exam in a few clicks; two assessments at different times export as two eExam groups and show on the timeline. Built 2026-12-14 (no migration): Assessments as eExam.AssessmentGroup rows; Quick Ax kept. UI polish same day (operator feedback): ESO-style list (blue area links, checkmarks / Not Assessed), area popup with left nav and Normal/Not Assessed always visible, Findings side drawer (not a dropdown), per-assessment comments (custom, not exported). Length-Based Tape (eExam.02) stays once per chart — NEMSIS places it on eExam, not inside AssessmentGroup. Operator click feedback applied same day (list bleed, click-anywhere, Not Assessed findings drawer, Add Location for Abdomen/Back, Flowchart bar). Ready for any remaining click check on ciems staging.",
      },
      {
        n: "11.7",
        status: "Done",
        title: "Signature rules",
        problem: "Only one crew signature. Nothing requires patient or receiving-facility signatures.",
        why: "Agency policy and billing.",
        fix:
          "Primary Provider and Secondary Provider both required. Any patient contact requires Patient, Patient Representative, or Refusal signature. On a refusal, a Witness (for example police) can replace the Secondary Provider. Any transport requires Receiving Facility Staff.",
        who: "Agent",
        done: "Validate is blocked until the right signatures for that disposition are present.",
      },
      {
        n: "11.8",
        status: "Done",
        title: "Lock button in the top bar; header buttons",
        problem:
          "Locking is on the Review tab ('Approve and Lock', reviewers only). 'Crew member completing this report' can be changed. Print Chart is on the Review tab. Every user sees Change Incident and NEMSIS XML.",
        why: "Clear finish step and a fixed author for the record.",
        fix:
          "Decided 2026-12-13: a 'Lock' button in the top bar, grey with an open padlock; once locked it turns blue with a closed padlock. It locks right away, but only when every required field is filled (admin-only fields do not count) and the check shows no Errors. Locked means no one without admin rights can edit; only an admin can unlock. The locked chart goes to QM (11.12). 'Crew member completing this report' is filled automatically with whoever clicks Lock and cannot be edited. Print Chart moves to the top bar, left of Close. Change Incident and NEMSIS XML show for admins only.",
        who: "Agent",
        done: "On staging, a crew member locks a complete chart and is recorded as author; an incomplete chart cannot be locked; an admin can unlock.",
      },
      {
        n: "11.9",
        status: "Done",
        title: "Who can see a locked chart (HIPAA)",
        problem: "Any member with EMS access can open any chart.",
        why: "HIPAA minimum necessary rule.",
        fix:
          "Once locked, only admins (or a group given EMS review, such as an EMS Review Group) and the members on that call's crew (Incident > Personnel) can open it. Approved by the operator 2026-12-13 (access change).",
        who: "Agent",
        done: "On staging, a member not on the crew cannot open a locked chart; the list hides it too.",
      },
      {
        n: "11.10",
        status: "Done",
        title: "Admin-only fields (billing)",
        problem:
          "Billing > Primary Method of Payment (ePayment.01) and CMS Service Level (ePayment.50) are required by both NEMSIS and Illinois (Not Values allowed), but crews do not know these answers.",
        why: "Billing staff finish these after the crew is done.",
        fix:
          "Admins mark fields as 'admin only'. Crews do not see them. Admins or assigned staff (for example a secretary) can still edit them after the chart is locked. Decided 2026-12-13: access comes from the existing Groups & Permissions (for example a Billing group gets the admin-only EMS fields permission).",
        who: "Agent",
        done: "A locked chart lets billing staff fill payment fields; crews do not see them.",
      },
      {
        n: "11.11",
        status: "Done",
        title: "Loaded miles from scene to hospital",
        problem: "Loaded miles are typed by hand.",
        why: "Fewer billing errors.",
        fix: "Work out the driving distance from the scene address to the destination and fill Loaded Miles (the crew can change it). Decided 2026-12-13: a free routing service, scene to hospital only (no patient home address).",
        who: "Agent",
        done: "A transport chart on staging fills Loaded Miles after the destination is chosen.",
      },
      {
        n: "11.12",
        status: "Updated",
        title: "QM (quality management) queue",
        problem: "Locked reports have nowhere to go for review.",
        why: "Agencies review charts after they are done.",
        fix: "Moved to Stage 13 (Quality Management) after the operator sent ESO screenshots on 2026-12-13. Built in Batch C (13.3 to 13.6).",
        who: "Agent",
        done: "See Stage 13.",
      },
      {
        n: "11.13",
        status: "Done",
        title: "Anatomical Assessment (body picture) — nice to have, near the end",
        problem: "Injuries are picked from lists; there is no body picture.",
        why: "Faster and clearer injury entry. The operator called it a nicety, not a necessity (2026-12-14), so it comes after the required work.",
        fix:
          "An 'Anatomical' button on each assessment opens a body model like ESO's: a list of injury types on the left (Abrasion, Amputation - Acute/Previous, Avulsion, Bleeding - Controlled/Uncontrolled, Burn - Blistering/Charring/Redness/White-Waxy, Contusion, Crush Injury, Decapitation, Deformity, Dislocation, Edema, Flail Segment, Foreign Body, Fracture - Closed/Open, Gunshot Wound, Laceration, Open Globe, Pain, Puncture/Stab Wound, Swelling, Tenderness, Other). Front, back and side views; a male/female model; a zoom button. Pick an injury type, click the body, choose the affected area (for example Right Upper Leg or Right Leg - Whole); a dot is placed and each injury type shows a count. OK adds the findings to that assessment's rows (for example Back > Sacral: Left: Laceration x2, Right: Laceration) using NEMSIS eExam location and finding codes. Use simple flat drawings we can legally use, not ESO's 3D images.",
        who: "Agent",
        done: "On staging, clicking the body adds the right findings to the assessment and they export correctly.",
      },
    ],
  },
  {
    id: "12",
    name: "Stage 12 — Admin field editor (Edit Fields)",
    summary:
      "Admins shape the screens themselves: quick buttons, hidden fields, required rules, custom fields, and custom fields shared between NERIS and NEMSIS. Start with the Incident screen for the demo.",
    steps: [
      {
        n: "12.1",
        status: "Done",
        title: "Quick buttons or dropdown for each field",
        problem: "Only some fields (for example Unit Level of Care) show common answers as buttons.",
        why: "One click for the answers an agency uses most.",
        fix:
          "For each pick-list field, the admin picks dropdown or up to 4 buttons plus an 'Other' dropdown, and chooses which answers are the buttons. The layout matches Unit Level of Care (ALS Ambulance, BLS Ambulance, ALS Engine (Non-Transport), Other).",
        who: "Agent",
        done: "An admin changes a field to 3 buttons on staging and crews see it on new and open charts. Built 2026-12-14 (Batch C): Edit Fields > field > 'Answers shown as' Standard / Dropdown only / up to 4 buttons + Other; saved in EMS settings (fieldButtons). Click-test fixes 2026-12-14 evening: long labels kept; multi-select buttons stay; dialog layout cleaned. Operator reported Batch C click checks complete with no remaining issues (2026-12-16).",
      },
      {
        n: "12.2",
        status: "Done",
        title: "Edit Fields mode: hide, require, conditionally require, add custom fields",
        problem: "Admins cannot hide unused fields, require fields, or add their own.",
        why: "Each agency collects different things.",
        fix:
          "An 'Edit Fields' button at the top of the screen turns on edit mode; the demo starts with the Incident tab of the EMS chart (decided 2026-12-13). In edit mode the admin can add a custom field, make a field required or required only when another answer is given, and hide a field. NEMSIS Mandatory and state-required fields cannot be hidden. Custom fields stay out of the NEMSIS and NERIS exports unless they are linked to a real element.",
        who: "Agent; operator approves the migration (new tables decided 2026-12-13)",
        done: "On the EMS Incident tab on staging, an admin adds a field, hides one, and makes one required. Built 2026-12-14 (Batch C): 'Edit Fields' button (EMS manage permission) works on every chart tab; per-field dialog for hide, required, required-only-when, buttons; 'Add department field' per group (new or reuse, optional NEMSIS element link). Department-required fields get the red dot, count on the tab, and block Lock. Operator reported Batch C click checks complete (2026-12-16).",
      },
      {
        n: "12.3",
        status: "Done",
        title: "Shared custom fields and linking NERIS and NEMSIS",
        problem: "Departments may enter the same item, such as District, on both the NERIS and the NEMSIS report.",
        why: "Enter it once, use it everywhere.",
        fix:
          "A list of custom fields already added. The admin can reuse one on another screen, or link a field to an existing field, and give it a different label there (for example 'District' on NERIS shown as 'In District Engine Response' on NEMSIS). A change on one updates the other. Charts not yet started get the change automatically. Started charts get a Sync button at the top that lists the fields that will change before they update. The NERIS export and NerisDraft are not changed.",
        who: "Agent; operator approves the migration",
        done: "District entered on NERIS shows on the linked NEMSIS chart after Sync. Built 2026-12-14 (Batch C): a 'Department Fields' card at the bottom of every NERIS tab (add/remove with NERIS settings permission); answers saved per incident in CustomFieldValue (NerisDraft and the NERIS export untouched). New EMS charts on the call start with the shared answers; started charts show a 'Review & Sync' banner listing each change. Operator reported Batch C click checks complete (2026-12-16).",
      },
      {
        n: "12.4",
        status: "Done",
        title: "Edit Fields on the Vitals tab, including required vitals",
        problem: "Edit Fields works on most chart tabs, but the Vitals tab is a vital-set table, so the admin cannot set rules such as 'ECG is required on chest-pain calls' from that screen. The Required Vitals list still lives in EMS Settings, away from the other field rules.",
        why: "Admins should change field rules in one place. Chest-pain and similar calls need ECG or other vital boxes to become required only when a complaint or impression says so.",
        fix: "When Edit Fields is on, the Vitals tab lists each vital box (Blood Pressure, Pulse, ECG, and the rest of the Required Vitals list). The admin can require a box always, or only when another field has certain answers. Required-when can use fields on other tabs, such as Chief Complaint, Dispatch complaint, or Primary Impression, because chest pain is not a Vitals-tab field. Move the Required Vitals editor out of EMS Settings and into this Edit Fields view, so both tasks sit with the same button. No schema change: required vitals already live in EMS settings JSON. Lock still fails while a required vital box is empty, unless that set is marked Unable to Obtain.",
        who: "Agent; operator confirms which fields can trigger a vital rule",
        done: "Built 2026-12-17 (Batch D): Edit Fields on the Vitals tab lists every vital box (always required + Required when… using any chart-tab field). Required Vitals removed from EMS Settings. Lock uses requiredVitalsWhen. Click-test on staging.",
      },
    ],
  },
  {
    id: "13",
    name: "Stage 13 — Quality Management (QM) and the print view",
    summary:
      "Locked charts go to QM for documentation, clinical and billing review, modeled on ESO. QM is its own submenu under Reporting. The print view is redesigned first because the QM PCR tab shows it. Decided with the operator 2026-12-13.",
    steps: [
      {
        n: "13.1",
        status: "Done",
        title: "Print view redesign (ESO-style PCR)",
        problem: "Our print view is hard to read and does not look like the PCR reviewers are used to.",
        why: "Reviewers read the chart in QM through this view, and agencies print or fax it.",
        fix:
          "Lay out the print view like ESO's PCR: header (department, patient name, incident #, date, patient 1 of 1); boxed sections for Patient Information, Clinical Impression, Medications/Allergies/History, Vital Signs, Vitals Calculations, ECG, Flow Chart, Assessments, Narrative, Incident / Destination / Times, Crew Members, Insurance, Mileage and Delays, Next of Kin, Patient Transport, Billing Authorization and signature pages. Footer: Report #, Page X of Y, Printed on (24-hour), Locked by, and our report ID. Not ESO's PCRID, Template Version or Data Version; no rule requires them.",
        who: "Agent",
        done: "A full made-up chart prints on staging in the new layout, all times in 24-hour format.",
      },
      {
        n: "13.2",
        status: "Done",
        title: "QM tables and permission (migration)",
        problem: "Nothing stores reviews, feedback, notes or messages.",
        why: "QM history must be kept and stay within each department.",
        fix:
          "New tables, every row tagged with the department (tenant): review types (name, statuses, auto-create on lock, reviewer groups), reviews (chart, type, status, reviewer, rating), feedback (category, text, sent to crew), notes (reviewers only), messages (thread with the crew). Admin pick lists (feedback categories, ratings) can live in EMS settings JSON. New permission 'EMS Quality Management' given through Groups & Permissions; admins always have it. Approved in principle 2026-12-13; the operator reviews the migration before it is applied (Neon backup, staging first). Built 2026-12-14: schema + migration 20261214180000_add_custom_fields_and_ems_qm (SQL identical to the approved draft, additive only) and permission ems.qm (admin by default, does not include ems.write). Applied on the staging database by the operator 2026-12-14; the ems.qm permission click test passed.",
        who: "Agent; operator reviews and applies the migration",
        done: "Migration applied on staging; a second department cannot see the first department's reviews.",
      },
      {
        n: "13.3",
        status: "Done",
        title: "QM admin settings",
        problem: "Each agency reviews charts differently.",
        why: "Admins decide which reviews happen and who does them.",
        fix:
          "QM settings: review types start as Documentation (Info Needed, Approved, Approved - Do Not Bill), Clinical (In Progress, Review Committee, Review Complete, Closed) and Billing (Incomplete, Pending, Reviewed, Billed, Do Not Bill). The admin can rename, add or remove types and edit each type's statuses, and marks one status per type as 'needs feedback' (Info Needed). Per type: create automatically on lock (yes/no) and the reviewer groups (for example Billing staff see only Billing Reviews). Feedback categories start with ESO's list (Assessment, Billing Details, Consumables, Impressions/S&S, Incomplete Vitals, Insufficient Narrative, Interventions, Less than 2 Sets of Vitals, Medical Necessity, Patient Demographics, Patient Refusal, Signatures, Spelling/Typos, Times/Mileage). Ratings default to Meets Standard, Needs Improvement, Exceeds Standard.",
        who: "Agent",
        done: "An admin on staging adds a review type with its own statuses and limits it to one group. Built 2026-12-14 (Batch C): EMS Settings > Quality Management tab (own Save). Every review starts In Progress; statuses marked 'Sends to crew' are the Info Needed statuses. Operator reported Batch C click checks complete (2026-12-16).",
      },
      {
        n: "13.4",
        status: "Done",
        title: "QM list (Reporting > Quality Management)",
        problem: "Reviewers have nowhere to find charts waiting for review.",
        why: "This is the reviewer's work queue.",
        fix:
          "New Reporting submenu, shown only with the QM permission. Top bar like ESO: Reviews (My Reviews / All), Type (the review types the user may see), Status (Show All or one status), and the Filters panel. Locked charts get the auto-create types; reviewers can add other types by hand. Anyone in a type's reviewer group can claim a review, or an admin can assign it to a person.",
        who: "Agent",
        done: "Locking a chart on staging puts its reviews in the list; a crew member without the permission cannot see the submenu or the API. Built 2026-12-14 (Batch C): Reporting > Quality Management (/reporting/qm) with My Reviews / All, Type, Status, search and the table filters. Operator reported Batch C click checks complete (2026-12-16). Follow-up 13.7: one row per call, with a status column for each review type.",
      },
      {
        n: "13.5",
        status: "Done",
        title: "Review screen: Summary, PCR, Files, Messages",
        problem: "Reviewers need the chart and their tools on one screen.",
        why: "Matches how reviewers work in ESO today.",
        fix:
          "Header: review type and number (switch between this chart's reviews), incident #, review status dropdown. Tabs: Summary (reviewer, rating; incident date, unit, lead provider; patient age, gender and sex only, no name; dispatch complaint, impressions, dispositions), PCR (the 13.1 print view with zoom and Pop out PCR), Files (chart attachments), Messages (thread with the crew). Right side: Add Feedback (category plus required text), Add Note, and the Feedback and Notes lists. Billing statuses are labels only for now (they can feed a billing export later). Every opening is written to the who-viewed-what log (9.2).",
        who: "Agent",
        done: "A reviewer on staging opens a review, reads the PCR, adds feedback and a note, and changes the status. Built 2026-12-14 (Batch C) with Summary, PCR (zoom + open chart in a new tab) and Messages; Claim / Unassign / admin Assign; Rating; Add Feedback; Add Note; switch between and add reviews on the chart. Not built: the Files tab, because EMS charts have no file attachments yet (see Still open). Operator reported Batch C click checks complete (2026-12-16). Follow-up 13.8: Clinical summary hides the lead provider and lets the admin choose which summary rows show.",
      },
      {
        n: "13.6",
        status: "Done",
        title: "Info Needed: feedback, notification and the fix loop",
        problem: "Crews are not told when a chart needs fixing.",
        why: "Charts get corrected quickly and the fix is recorded.",
        fix:
          "Setting a 'needs feedback' status (Info Needed) requires at least one feedback item. The crew member who locked the chart gets an in-app alert (badge on the EMS menu plus a 'Needs my fix' list) and an email showing only the report or incident number and that feedback is waiting, never patient information. The chart unlocks for its crew only; they fix it and click Lock again, and the review returns to the reviewer as In Progress.",
        who: "Agent",
        done: "On staging: Info Needed with feedback, the author gets the alert and email, fixes, re-locks, and the reviewer sees In Progress. Built 2026-12-14 (Batch C): chart status Info Needed, 'EMS chart needs my fix (QM)' alert (report number only), red count on Reporting > EMS, 'Needs my fix' card on the EMS list, QM panel with feedback and replies at the top of the chart. Operator reported Batch C click checks complete (2026-12-16).",
      },
      {
        n: "13.7",
        status: "Done",
        title: "QM list: one row per call, with a status column for each review type",
        problem: "The QM list adds a new row each time a different review type is done on the same report. Reviewers have to hunt through several rows for one call. ESO shows one call, with incident date, incident number, assigned date, reviewer, and the type chosen from a dropdown at the top. Not every type needs to be completed on every call.",
        why: "A reviewer should see the whole call at a glance, including which types are still open and which were never started.",
        fix: "One row per locked chart/call. Starting columns: incident date, incident number, assigned date, reviewer, chart/report number, then one column per review type in use, showing that type's status or a blank / Not started mark when that type was never opened. The type dropdown at the top stays, so a reviewer can filter or work one type at a time. Clicking a row opens the review for the type chosen in the dropdown, or the first unfinished type if All types is selected. A type that was never started can be added from inside the review, as today. Existing review rows stay in the database; this is a list layout change. No schema change unless later questions require a stored 'assigned date' that we do not already have (lock time can stand in).",
        who: "Agent; operator tweaks columns after a first staging look",
        done: "Built 2026-12-17 (Batch D): QM list is one row per call with incident date, incident #, assigned date (lock time), EHR #, Chart, Unit, Reviewer (for the selected type), and a status column per review type (Not started when missing). Click opens the selected type or the first unfinished type; Not started creates that type. Click-test on staging.",
      },
      {
        n: "13.8",
        status: "Done",
        title: "Clinical QM summary: hide lead provider; admin chooses summary rows",
        problem: "The QM Summary shows the lead provider's name. Clinical review should not show that name. Admins also cannot choose which summary rows a Clinical review shows.",
        why: "Clinical review should judge the care, not the named provider, unless the department later chooses otherwise. Each agency may want a different summary.",
        fix: "Default Clinical Summary hides Lead provider. In QM settings, the admin ticks which summary rows show on Clinical reviews (incident number, date, unit, age, gender, sex, complaints, impressions, dispositions, locked by, and lead provider if they later want it back). Documentation and Billing summaries can keep today's list unless the operator wants the same show/hide control for every type. Summary still never shows the patient name. No schema change: the show/hide list can live in EMS settings JSON.",
        who: "Agent; operator picks the default Clinical summary rows",
        done: "Built 2026-12-17 (Batch D): Clinical Summary hides Lead provider by default; EMS Settings > Quality Management has Clinical Summary row checkboxes. Documentation and Billing keep the full list. Follow-up 2026-12-17: when Lead provider is unchecked, the Clinical PCR also hides crew/provider names (Crew Members, Flow Chart By, Locked by, completing provider, signature names). Operator Batch D click checks passed 2026-12-17.",
      },
      {
        n: "13.9",
        status: "Done",
        title: "A user who can only do Clinical QM reviews",
        problem: "A User already sees many parts of the platform (incidents, schedule, messaging, EMS charts, and more). There is no account that can open only Clinical Quality Management.",
        why: "Outside or dedicated clinical reviewers should not see crew charts, personnel, or other department modules.",
        fix: "Needs an access/auth change, so it waits for operator OK. Two paths: (A, recommended first) keep the User role, put the person in a Clinical Review group, grant only EMS Quality Management for the Clinical type, and block every other page and action. (B) add a new role below User with no default page grants, then grant only Clinical QM. Path B is cleaner isolation and is still an auth change. Either path must keep tenant isolation and must not give ems.write or unlock. The clinical reviewer can open the QM list, Clinical reviews, Summary, PCR, feedback, notes and messages for charts in their department. They cannot open Reporting > EMS, NERIS, Admin Functions, or other modules.",
        who: "Agent after operator approves the access approach; this is an auth change",
        done: "Built 2026-12-20 (path A). Operator reported all 13.9 staging click checks passed on 2026-12-21. A User in a Clinical Review group with only Allow on ems.qm.clinical signs in, lands on Quality Management, sees Clinical reviews only, and is blocked from every other page and API. No schema or migration. Edit Access stays Super Admin only.",
      },
      {
        n: "13.10",
        status: "Next",
        title: "Clinical review starts only after Documentation is finished",
        problem: "A reviewer still has to add a Clinical review by hand. Clinical can also be started before Documentation is done.",
        why: "Clinical review should follow a finished documentation review, without an extra click, and should not start on a chart whose documentation is still open.",
        fix: "When the Documentation review reaches a finished status (Approved or Approved - Do Not Bill, unless the operator names other finished statuses), create the Clinical review automatically if the chart does not already have one. Hide the + Add Clinical review action until Documentation is finished. The server refuses to create or open a new Clinical review before that. Charts that already have a Clinical review keep it. Billing stays manual. No schema change: this uses the existing review tables and statuses.",
        who: "Agent after operator OK; operator click-check",
        done: "On staging, finishing Documentation opens a Clinical review with no Add click, and Clinical cannot be started while Documentation is still open.",
      },
      {
        n: "13.11",
        status: "New",
        title: "Call the EMS chart ePCR in the screens people see",
        problem: "Menus, page titles, settings and messages say EMS. The operator wants the patient-care record named ePCR (electronic Patient Care Report).",
        why: "Crews and reviewers already use that name.",
        fix: "Replace user-facing EMS labels for the chart and Reporting menu with ePCR, everywhere those labels appear (menu, chart, list, print, QM, settings, alerts, help text). Keep internal names: /api/ems routes, ems.* permission keys, database tables, and NEMSIS XML. NERIS wording stays NERIS. List the screens that change before editing, then change them in one pass.",
        who: "Agent after operator OK; operator click-check",
        done: "A crew member and a reviewer see ePCR on the menu and chart screens, and no leftover EMS label for the same thing.",
      },
      {
        n: "13.12",
        status: "New",
        title: "Resident from the patient ZIP, for billing",
        problem: "Billing already has Patient Resides in Service Area (ePayment.08), but it is filled by hand. There is no admin list of resident ZIP codes.",
        why: "Billing uses residency when insurance does not cover the full bill. A 60901 patient should be marked resident when the admin has set 60901.",
        fix: "Do not add a second box. Keep ePayment.08. In agency settings the admin enters one or more resident ZIP codes. When the patient home ZIP matches, set ePayment.08 to Resident Within EMS Service Area; when it does not match and a ZIP list exists, set Not a Resident. An admin or billing user can still change the answer. Store the ZIP list in existing EMS settings JSON. No schema change unless a later question needs one. Matching uses the patient home ZIP, not the scene ZIP.",
        who: "Agent after operator OK; operator sets the first ZIPs and click-checks",
        done: "With resident ZIP 60901, a patient address with ZIP 60901 shows Resident, and another ZIP shows Not a Resident; billing can still change it.",
      },
    ],
  },
  {
    id: "14",
    name: "Stage 14 — EMS|MC billing integration (research first)",
    summary:
      "Most departments bill through EMS|MC (https://emsmc.com/). Find what it takes to send locked, billed PCRs to them before building an export or live send. No patient data leaves FireUltimate until a BAA and the operator approve.",
    steps: [
      {
        n: "14.1",
        status: "New",
        title: "Find what EMS|MC needs from an ePCR",
        problem: "FireUltimate has no EMS|MC connection. Public notes show EMS|MC importing PCRs from charting systems (ImageTrend NEMSIS 2/3, First Due and others) over a secure server, then billing specialists code from the imported record, including the narrative.",
        why: "If most departments already use EMS|MC, billing hand-off is part of making the chart usable after QM.",
        fix: "Research only until the operator approves a vendor conversation. Collect: whether EMS|MC accepts NEMSIS 3.5.1 EMSDataSet XML; file drop vs API vs NEMSIS web services; how often files go; credentials; whether they need DEM; import confirmation reports; BAA; and whether they want only charts QM marked billable. FireUltimate already builds NEMSIS XML for IDPH; a billing export can reuse that file if EMS|MC accepts it. Secrets stay on the server. No live send, and no call to EMS|MC, until the operator approves.",
        who: "Agent research; operator contacts EMS|MC or a department that already sends them charts",
        done: "A short written list of what EMS|MC requires, what FireUltimate already has, and what would need to be built, with no live connection yet.",
      },
    ],
  },
  {
    id: "14b",
    name: "Stage 14b — Physio cloud and the LifePak 15 (research first)",
    summary:
      "Find how FireUltimate can bring LifePak 15 monitor data into the ePCR through Physio cloud. No live connection and no patient data leaves the product until a BAA and the operator approve.",
    steps: [
      {
        n: "14b.1",
        status: "New",
        title: "Find what Physio cloud can send from a LifePak 15",
        problem: "Crews retype monitor information that the LifePak 15 already recorded. FireUltimate has no Physio cloud connection.",
        why: "Vitals, 12-leads and events are faster and more accurate if they come from the monitor.",
        fix: "Research only until the operator approves a vendor conversation. Collect: whether Physio cloud (or LIFENET) offers an API or file export for a department's LifePak 15 cases; which fields map to NEMSIS vitals, ECG and events; credentials; timing (during the call or after); BAA; and whether the department already has a Physio account. Secrets stay on the server. No call to Physio and no import of a real patient case until the operator approves.",
        who: "Agent research; operator contacts the Physio / LifePak account holder",
        done: "A short written list of what Physio cloud provides, what would map onto the ePCR, and what would need to be built, with no live connection.",
      },
    ],
  },
  {
    id: "15",
    name: "Stage 15 — Chart speed-ups from the FirstDue meeting (2026-12-20)",
    summary:
      "Ideas from the FirstDue demo (docs/meetings/2026-12-17-firstdue-demo-notes.md) that make the EMS chart faster and safer. 15.1 to 15.3 need no schema and can start after 13.9 and 14.1. Exposures on the chart are planned on the Health and wellness canvas (Shared foundations Stage 6). The AI narrative is on the AI assistant canvas.",
    steps: [
      {
        n: "15.1",
        status: "New",
        title: "One 'No Delay' for the whole Delays section (P2-5)",
        problem: "Incident tab > Delays has five fields (Dispatch, Response, Scene, Transport, Turn-Around: eResponse.08 to .12). Crews pick None/No Delay in each one.",
        why: "Most calls have no delays; one click should cover them.",
        fix: "Add a 'No delays' check box at the top of the Delays section. Checked: every active (shown) delay field gets None/No Delay, and fields hidden by Edit Fields or by 'applies' rules (Transport Delays when not transported) are left alone. Unchecking clears only the values the box set. Choosing a real delay in any field unchecks the box.",
        who: "Agent; operator click-check",
        done: "One click fills No Delay in every visible delay field; Transport Delays stays empty on a non-transport chart; the export validates.",
      },
      {
        n: "15.2",
        status: "New",
        title: "Required Fields button on the EMS chart, on by default (P2-4)",
        problem: "The NERIS report has a 'show required fields only' switch (showRequiredOnly in src/pages/NerisReportFormPage.tsx). The EMS chart has none.",
        why: "Crews should see only what they must fill first.",
        fix: "Add a Required Fields switch to the EMS chart header, on when the chart opens. On: fields that are not required (by NEMSIS, Illinois, or Edit Fields rules, including required-when) are hidden. Off: those fields show again, but fields an admin hid in Edit Fields stay hidden. Required-when fields appear as soon as their condition becomes true.",
        who: "Agent; operator click-check",
        done: "A new chart opens with only required fields; turning the switch off shows the rest except admin-hidden fields.",
      },
      {
        n: "15.3",
        status: "New",
        title: "Default medication doses with admin ranges and a confirm box (P2-2)",
        problem: "Adding a medication fills time, name, code, crew, and authorization, not the dose (addTreatments in src/pages/ems/EmsFlowchart.tsx). Medication list items are seeded from Region VII (server/modules/emsDefaults.mjs) with routes only.",
        why: "Example: albuterol defaults to 2.5 mg. A typed 25 instead of 2.5 should be caught.",
        fix: "1) Each medication list item gets an optional default dose, unit, and allowed range (min and max) stored in its existing details JSON (no schema). 2) Seed defaults from the Region VII Standing Medical Orders. 3) EMS Settings: admin edits defaults and ranges and turns defaults on or off for the department. 4) On the chart, a default fills dose and unit and shows an unchecked 'Confirm dose' box beside it; the chart cannot lock until every defaulted dose is confirmed. 5) A dose outside the range shows bold red with a warning but can still be saved (the crew may have a reason).",
        who: "Agent; operator supplies or confirms the Region VII dose list; operator click-check",
        done: "Albuterol fills 2.5 mg with an unchecked confirm box; typing 25 shows red; the chart will not lock until the box is checked.",
      },
      {
        n: "15.4",
        status: "New",
        title: "Suggest the CMS service level (BLS, ALS1, ALS2 and others) (P2-7)",
        problem: "CMS Service Level (ePayment.50) is an admin-only field picked by hand.",
        why: "The level follows Medicare rules from what was done: for example ALS2 needs three or more separate IV/IO medication administrations or certain procedures (such as intubation, cardiac pacing, defibrillation, central line, chest decompression, surgical airway, IO line). Getting it right matters for billing.",
        fix: "Research first: write the CMS ambulance level rules (42 CFR 414.605 definitions and the CMS ALS2 procedure list) into a table and have the operator or billing contact confirm. Then compute a suggested level from the chart's medications, procedures, and transport, show it with the reason, and let the admin accept or change it. Never overwrite a level an admin already set.",
        who: "Agent research, operator or EMS|MC contact confirms, then agent builds",
        done: "A chart with intubation suggests ALS2 with the reason shown; an admin can override.",
      },
      {
        n: "15.5",
        status: "New",
        title: "Restock list from procedures and medications (P1-9)",
        problem: "Charting an IV does not tell anyone that a catheter, start kit, and lock kit were used.",
        why: "After a cardiac arrest the crew needs a restock list without guessing.",
        fix: "Admin maps each procedure and medication to supply items and quantities (EMS Settings). The chart builds a Restock list from what was charted, shown on the chart and printable. When Logistics supplies exist (Logistics plan 4.1 and 4.2), the crew can post the list to the unit's stock.",
        who: "Agent; operator gives the first mappings (IV start, IO, intubation, CPR)",
        done: "A chart with an IV start lists catheter, start kit, and lock kit on the Restock list.",
      },
      {
        n: "15.6",
        status: "New",
        title: "Call-type workflow rules: required fields and required procedures (P2-3, P2-6)",
        problem: "Edit Fields can require a field when another field has a value. FirstDue lets admins write workflows such as 'when the call type is Chest Pain, require these fields and these procedures'.",
        why: "Protocol-driven charts are more complete and QM finds fewer gaps.",
        fix: "Extend Edit Fields rules so a condition can require procedures or medications (for example a 12-lead on Chest Pain), not only fields, and so several conditions can combine. Use the shared rule format from Shared foundations Stage 7 so NERIS uses the same rules later.",
        who: "Agent after the rule format is approved; operator click-check",
        done: "A Chest Pain chart cannot lock until a 12-lead is charted; other call types are unaffected.",
      },
    ],
  },
  {
    id: "16",
    name: "Stage 16 — QM extras from the FirstDue meeting (2026-12-20)",
    summary:
      "Who can change what during each review type, and scores that build each member's score card. AI pre-review of charts is on the AI assistant canvas (Stage 2) and shows inside the QM review screen built here.",
    steps: [
      {
        n: "16.1",
        status: "New",
        title: "Fields each review type may edit (P2-14)",
        problem: "Admin-only fields (ems.adminFields) can be edited on a locked chart, but there is no per-review-type list.",
        why: "A billing reviewer should fix billing fields only; a documentation reviewer may fix other fields; clinical may fix none.",
        fix: "EMS Settings > Quality Management: for each review type (Documentation, Billing, Clinical, and admin-added types), pick which chart fields the reviewer may edit while that review is open. Every edit is logged with reviewer, time, old and new value. Stored with the QM settings in EmsAgencySettings.detailsJson. Touches who can edit, so it needs operator OK.",
        who: "Agent after operator OK (access rule change); operator click-check",
        done: "A billing reviewer can change ePayment fields on a locked chart and nothing else; the change log shows the edit.",
      },
      {
        n: "16.2",
        status: "New",
        title: "Reviewer scores and a personal score card (P2-15, P2-16)",
        problem: "QM has a rating list but no score per chart that rolls up per member.",
        why: "Members should see how they are doing. Scores can feed Analytics and maybe year-end awards.",
        fix: "Documentation and Clinical reviewers give a score (admin-set scale or checklist). The AI pre-review score (AI assistant plan 2.3) shows beside it when that exists. Each member's dashboard shows their own score card (average by month, recent feedback). Analytics plan 6.1 reports on it. Members see only their own scores.",
        who: "Agent; operator picks the scale",
        done: "A reviewer scores a chart; the crew member sees it on their score card; another member cannot.",
      },
    ],
  },
];

const timeline = [
  ["Stages 0 to 2", "Agent work", "Aim: by about Dec 16"],
  ["Stages 3 to 6", "Agent work + operator data entry on staging", "Aim: by Dec 24 (the software target)"],
  ["Stage 6b", "ciems.staging department now-ish; production ciems later", "Staging before Stage 8"],
  ["Stage 7", "Optional for Illinois; waits on NEMSIS vendor login, then up to 90 days", "Not a go-live gate"],
  ["Stage 8", "Contact Kelly about two weeks before go-live for credentials", "Depends on IDPH"],
  ["Stage 9", "BAAs start now; code parts fit between stages", "Depends on vendors"],
  ["Stage 10", "After IDPH approval and HIPAA sign-off", "After approvals"],
  ["Stages 11 and 12", "Operator review fixes (2026-12-13) and the admin field editor", "Order set by the operator"],
  ["Stage 13", "QM and print view redesign (needs a migration)", "After the Lock button (11.8)"],
  ["Stage 14", "EMS|MC billing research, then an export if they accept NEMSIS 3.5.1", "After QM list follow-ups; no live send until a BAA"],
  ["Stage 14b", "Physio cloud / LifePak 15 research", "After the operator orders it; no live connection until a BAA"],
  ["Stages 15 and 16", "FirstDue meeting ideas: chart speed-ups and QM extras", "Proposed after 13.9 and 14.1; operator sets the order (FirstDue intake canvas)"],
];

const decided = [
  ["Scope", "Full path: valid XML, validation, NEMSIS TAC, IDPH validation, live monthly submission, and HIPAA (2026-12-09). TAC is optional for Illinois since 2026-12-10 (see IDPH testing)."],
  ["Validation", "Inside FireUltimate on the server, with plain-language errors on the chart (2026-12-09)."],
  ["Submission", "Automatic IDPH web service submission, monthly catch-up job, and submission history (2026-12-09)."],
  ["Pilot / test agency", "Crescent-Iroquois EMS, IDPH agency ID 6773. Kankakee FD ID unknown; not needed now."],
  ["NEMSIS version", "3.5.1 only (Illinois since 2026-09-01). Files version 3.5.1.251001CP2."],
  ["Target", "Software ready by 2026-12-24; approvals depend on NEMSIS and IDPH replies."],
  ["Plan model", "Opus designed this plan. Build stages default to Sonnet + medium unless the operator says Opus."],
  ["Formal TAC application", "Not submitted until Stage 6 passes (90-day clock)."],
  ["XML packages", "Approved and installed (2026-12-09): xmllint-wasm, saxon-js (runtime), xslt3 (dev). Compiled Schematron (.sef.json, 15 MB, 0.5 MB gzipped) is committed in server/nemsis/schematron/; saxon-js licence allows our own server use, not redistribution."],
  ["Validator runs in a child process (1.1)", "Each check forks a short-lived process (about 0.5 s) so the Saxon engine's ~100 MB per rule file is freed; the web server stays near 50 MB."],
  ["Export rebuilt from the XSD (2.1)", "server/nemsis/emsStructure.generated.json is built from the XSDs by scripts/ems/build-nemsis-structure.mjs. The writer walks it, so order and nesting follow the XSD. Round trip of all 5 pre-test EMS cases passes XSD + national + pre-test rules."],
  ["City codes (2.2)", "City names become GNIS codes from the Census 2023 Gazetteer (IL, IN, IA, MI, MO, WI; townships for IL) in server/nemsis/gnis-cities.generated.json. Unmatched cities are left out and shown as a warning. States and counties were already FIPS codes."],
  ["Report UUID (2.1)", "PatientCareReport/@UUID is derived (SHA-1) from tenant + report id, so no schema change is needed."],
  ["Department", "Crescent-Iroquois EMS is its own department: ciems.staging.fireultimate.app, then ciems.fireultimate.app (Stage 6b)."],
  ["Staging rule", "Every response with changes: commit + push NEMSIS/compliance, then pull/merge/push staging/staging-checks."],
  ["IDPH testing (Kelly, 2026-12-10)", "IDPH does not require compliance testing from vendors or agencies. Credentials are issued about two weeks before go-live. Stage 7 (NEMSIS TAC) is optional for Illinois. Emails logged in docs/ems/correspondence.md."],
  ["Illinois rules source (2026-12-10)", "docs/ems/illinois/IL_v3.5.1_State_Rules.pdf (201 rules, Fatal/Error/Warning) and the 2026-08-13 IDPH memo. No 3.5.1 .sch file yet. Since 2026-12-10 (3.3) the validator runs IL_v3.5.1_FireUltimate.sch: the 3.5.0 file changed only where the 3.5.1 list differs (rules 51, 53, 55, 149, 150, and the rule 200 XPTY0004 fix). Replace with the IDPH file when published."],
  ["Illinois export (3.3, 2026-12-10)", "Illinois departments get the custom element 'Illinois EMS System Number' (value from the EMS System pick list) in every file, and eResponse.13 = the unit's IDPH Vehicle # (stored per unit in EmsAgencySettings JSON, no migration). Agency fields always come from settings. Blank ePatient.25 Sex goes out as Not Recorded (allowed by the IDPH memo)."],
  ["Legal name (2026-12-10)", "Fire Ultimate HQ is the legal business name (a DBA). The parent company name must not appear on anything: not in software identity (dRecord.01 = 'Fire Ultimate HQ'), exports, screens, or docs."],
  ["Click-test fixes (2026-12-10)", "EMS Settings opens only from the top-bar gear (extra button removed). Agency tab: grey format hints; EMS System is a type-to-search pick list of the 56 IDPH systems (code saved, e.g. 0746 Riverside Medical Center); report number = year (yy or yyyy) + digits after it, with live example. A call address now splits into street, city, state, ZIP, county (Census lookup for ZIP/county). EMS list has an Address column. Linking an incident later fills blank fields."],
  ["Order of work (2026-12-10)", "Illinois first: 3.3, then Stage 4, then the Illinois-list part of Stage 5, then 6b. STATE-1 import (3.1, 3.2), TAC-only gaps, Stage 6 and Stage 7 come after."],
  ["Storage (2026-12-10)", "Per-department settings (Illinois EMS System Number, IDPH unit numbers, an imported StateDataSet) go in EmsAgencySettings.detailsJson, no migration. Statewide lists (Illinois agencies, hospitals, EMS systems) stay as server data files from docs/ems/illinois/, not copied per department. New tables only for growing records: EmsSubmission (8.1) and EmsAccessLog (9.2), each needs migration approval."],
  ["8.1 + 9.2 (2026-12-11)", "Approved with Neon backup. EmsSubmission and EmsAccessLog keep their rows if a department is deleted (onDelete Restrict, HIPAA retention). EMS pages sign out after 15 minutes idle (client side, input in any app tab counts; server session stays 60 minutes). Viewing the change history or the access list is not logged; the DEM file is not logged (no patient data)."],
  ["Locked chart read-only (2026-12-14)", "While Locked, regular fields are greyed out and not editable — including for admins — until Unlock. Admin-only fields (billing / ems.adminFields) may still be filled on a locked chart. Decided so admins do not accidentally change crew data."],
  ["Lock crew rule (2026-12-14)", "Lock is limited to people listed on the chart crew (eCrew), EMS reviewers (ems.review), or holders of ems.adminFields (billing). A non-crew member who only has ems.write gets 403: not on the crew. Decided after Adam Heid locked a chart crewed by Landon Leduke and Bruce Lane."],
  ["Batch B (2026-12-14)", "Built 11.8, 11.9, 11.10, 11.13 and 13.1 in one wave; click-tested Done on staging 2026-12-14 evening. A crew member on the chart (or an EMS reviewer / billing with admin-only fields) can Lock; a non-crew member with only ems.write cannot; the screen blocks Lock while required fields (not admin-only) are missing, and the server refuses Lock while the NEMSIS check shows Errors. 'Crew member completing this report' (eOther.08) is set to whoever clicks Lock. Locked charts are read-only even for admins until Unlock (admin-only/billing fields may still be filled). Admins unlock via the Lock button. New permission 'See and fill admin-only EMS fields (billing)' (ems.adminFields) lets e.g. a Billing group fill admin-only fields, also on locked charts; defaults are ePayment.01 and ePayment.50, changed in EMS Settings > Fields. A locked chart opens only for admins, EMS reviewers, holders of the admin-fields permission, the crew on the chart and the person who locked it; others do not see it in the list. NEMSIS XML and changing an already linked incident are admin only. Anatomical: dots are not saved; findings go into the assessment rows and counts plus 'Other' go into its comments. Print footer uses the page margin (Report #, Page X of Y, Printed on, Locked by, report ID); signatures print on their own page."],
  ["Stage 12+13 migration (2026-12-14)", "Operator approved the draft in docs/plans/migration-drafts/stage-12-13-custom-fields-and-qm.md. Still required before it is applied: show the final SQL, Neon backup, apply on staging first, then merge code. Not applied yet; Batch C starts after Batch B."],
  ["13.2 applied (2026-12-14)", "Operator ran migrate deploy on the staging database and click-tested the ems.qm permission (passed). Migration file written (SQL identical to the draft, 8 new tables, nothing changed or dropped). Render does not run migrations: operator takes a Neon backup and runs migrate deploy from .env.server against staging. Merging the file to staging before apply is safe because no code reads the tables yet; 13.3+ code waits until it is applied. New permission ems.qm: admin by default, does not grant ems.write."],
  ["Multi-select quick buttons stay (2026-12-14)", "On multi-select fields (e.g. Additional Response Mode), Edit Fields buttons stay on screen after each tap so the crew can pick several; they toggle on/off. Other still adds answers outside the four buttons."],
  ["Hidden fields cannot be required (2026-12-14)", "Edit Fields: Hide clears Required and required-when, and disables those controls. The server also drops required/requiredWhen for any hidden field on save."],
  ["Edit Fields buttons keep all picks (2026-12-14)", "When the admin picks up to 4 answers as buttons, those buttons always show — even if the full NEMSIS labels are long (e.g. EMD Performed). The old one-row character trim only still applies to auto-picked buttons. The button row may wrap. Multi-select fields can also choose dropdown or buttons."],
  ["Batch C click test (2026-12-16)", "Operator reported the Batch C staging click checks complete, with no remaining issues. 12.1–12.3 and 13.3–13.6 marked Done."],
  ["Batch D (2026-12-17)", "Built 13.7 (one QM row per call, type status columns, lock time as assigned date, Not started cells), 13.8 (Clinical Summary hides lead provider; admin show/hide in QM settings), and 12.4 (Edit Fields on Vitals with always-required and required-when across tabs; Required Vitals removed from EMS Settings). No schema or auth change. Defaults: click opens selected type or first unfinished; blank type cells say Not started."],
  ["Patient home address lookup (2026-12-17)", "County search on the Patient tab is enabled (same US Census lookup as scene). Staging uses made-up patients; BAAs will be done before a live department release."],
  ["Same place for field rules (2026-12-16)", "Required vitals and Vitals-tab field rules belong on Edit Fields, not a separate EMS Settings tab. Not built yet (12.4)."],
  ["QM list shape (2026-12-16)", "One row per call, with a status column for each review type. Not every type is required on every call. First layout in 13.7; operator will tweak after seeing it."],
  ["Batch C built (2026-12-14)", "12.1–12.3 and 13.3–13.6 in one wave, no new migration (uses the 13.2 tables). Edit Fields rules (required, required-only-when, dropdown/buttons) live in EmsAgencySettings.detailsJson, not a table. Department fields: one definition, placed on EMS and/or NERIS screens with their own label; EMS charts store the answer as custom.cf.<key>, or under the NEMSIS element when linked (EMS only, never on NERIS); NERIS answers live in CustomFieldValue per incident, so NerisDraft and the NERIS export are untouched. QM: every review starts In Progress and returns to In Progress when the crew locks again. Info Needed is a chart status: the chart opens and edits only for its crew, the person who locked it, and EMS reviewers. ems.qm does not grant ems.write. The Info Needed alert and email show only the report number. Reviewers can claim a review; only admins assign it to someone else."],
  ["Stage 11/12 decisions (2026-12-13)", "Order: 11.1 and 11.2 first, then 11.6 Multiple assessments + Quick Ax (2026-12-14), then the rest of Stage 11, with 11.13 Anatomical body picture near the end; 9.3 continues alongside. Lock: a top-bar 'Lock' button (grey open padlock, blue closed padlock) replaces Validate / Approve and Lock; it locks right away once all required fields (except admin-only) are filled and there are no Errors; only admins edit or unlock a locked chart; it then goes to QM, which can send it back. Gender: buttons (Female, Male, Unknown, Other). Corrected 2026-12-14: still exported as ePatient.13, because the Illinois rules require Gender when patient contact is made. Ethnicity: none (already a Race choice). Height: feet and inches custom field, not exported. Non-crew members: chart and printout only. Maps: US Census lookup plus a free routing service, scene to hospital only until BAAs. Edit Fields demo: the EMS chart's Incident tab. Storage: new tables for custom fields and links (migration to be reviewed before applying). Admin-only fields: through existing Groups & Permissions. 11.9 locked-chart view limits: approved."],
  ["QM (2026-12-13)", "Own submenu under Reporting, gated by a new 'EMS Quality Management' permission through Groups & Permissions (approved). Admin-editable review types (defaults Documentation, Clinical, Billing with ESO's statuses); the admin picks which types are created automatically on lock; reviewer groups per type; claim or admin-assign. Info Needed requires feedback, notifies the crew member who locked the chart (in-app plus email, no patient information), and unlocks the chart for its crew until they lock it again. Feedback goes to the crew; notes stay with reviewers. Admin rating list. All four tabs (Summary, PCR, Files, Messages) in the first version. Billing statuses are labels only. New tables approved in principle; the migration is reviewed before it is applied. Print view redesigned before or alongside QM; footer = Report #, Page X of Y, Printed on, Locked by, our report ID (ESO's PCRID, Template Version and Data Version are not required)."],
  ["NEMSIS vendor accounts (2026-12-10)", "Requested from Bengie Alexandre (NEMSIS TAC): Vendor 'Fire Ultimate HQ', Software 'Fire Ultimate', jeremy@fireultimatehq.com."],
  ["FirstDue meeting (2026-12-20)", "EMS ideas from the FirstDue demo are Stages 15 (No Delay, Required Fields switch, default doses with ranges, CMS level, restock list, call-type workflow rules) and 16 (field edit rights per review type, score card). Source: docs/meetings/2026-12-17-firstdue-demo-notes.md. Order is set on the FirstDue intake canvas."],
];

const stillOpen = [
  ["Migration on staging (2026-12-11)", "20261211150000_add_ems_submission_and_access_log applied on staging Neon by the operator; migrate status reports 34 migrations, up to date. Staging code includes 8.1 + 9.2."],
  ["IDPH details", "Draft reply to Kelly in docs/ems/correspondence.md (operator sends): go-live likely January, not signed yet; confirm TAC not required; 3.5.1 .sch file; Illinois StateDataSet XML; web service + test endpoint; System Number 0746 and eResponse.13 format."],
  ["NEMSIS login", "Account details sent to NEMSIS 2026-12-10; waiting for VSA + Okta accounts. VSA credentials go in server environment only."],
  ["Crescent-Iroquois commitment", "Not signed yet (2026-12-10). Go-live date drives when to contact Kelly."],
  ["Stage 5 decisions (2026-12-10)", "Pertinent negatives show only on elements that allow them (nillable). Hospital outcome (eOutcome) left blank exports as Not Recorded and is not starred. Custom elements count as filled automatically in coverage. The old free Chest exam is replaced by the NEMSIS Lungs and Chest exams (old custom.examChest data is not carried over; demo data only). Old flat protocols, other-agency and crew-safety answers move into repeating cards when a chart opens. Files attach as base64 up to 250 KB each; the chart is capped near 1.5 MB. Crew from schedule only offers; it never fills on its own."],
  ["Stage 5 follow-ups (2026-12-10)", "Other Agencies at Scene: admins keep a list in EMS Settings > Other Agencies (name, ID, type of service); the chart card picks from it or accepts any typed name. Medication and procedure Given By and Role are not starred when 'by another unit' is Yes (blank is sent as Not Recorded). Reperfusion Checklist is now answered on the Cincinnati and RACE panels and saved with Record in Vitals."],
  ["Gap report result (0.4)", "135 EMS elements missing: 126 go to Stage 5, 9 to Stage 3 (state custom elements). 147 DEM elements missing go to Stage 4. Only 20 of the missing EMS elements are on the Illinois list: eOutcome (11 of them, hospital outcome), eMedications.10, eProcedures.10, eSituation.20, eVitals.31, plus custom results. 'On form' means a field exists, not that export or code lists are correct. Elements missing from the dictionary (235 rows) show '(not in dictionary)' for the name."],
  ["Mandatory elements (found 2.1)", "Mandatory elements (eResponse.05/.07/.13/.14/.23, eDispatch.01, eTimes.03/.13, eDisposition.27) cannot be sent as Not Recorded. If a chart leaves them empty the check shows an error. Not a bug; the crew must fill them."],
  ["Pertinent negatives on non-nil elements (found 2.1)", "The chart stores a pertinent negative instead of a value. Some elements (for example eExam.07) are not nillable, so a PN there is dropped on export. Decide in Stage 5 whether to store PN beside the value."],
  ["Illinois rule bug (found 0.3)", "It is rule 200 (matches() on eCustomResults.01, which can repeat). Fixed in our working copy (3.3). Still tell Kelly, together with the rule 3 typo (eAgency.01) and rules 39/42 having no level; see docs/ems/illinois/rules-3.5.1-vs-3.5.0.md."],
  ["Software identity", "Match the NEMSIS vendor account: Creator (dRecord.01 / eRecord.02) = 'Fire Ultimate HQ', Name (dRecord.02 / eRecord.03) = 'Fire Ultimate', Version = a real release number (package.json says 0.0.0). Operator to confirm 'Fire Ultimate HQ' is the legal name. Illinois collects dRecord.01-03."],
  ["BAAs", "Which vendors and plans; whether to move hosting if a vendor will not sign."],
  ["Requirement answers (2026-12-13)", "Secondary Impressions (eSituation.12), Other Associated Symptoms (eSituation.10), Primary Method of Payment (ePayment.01) and CMS Service Level (ePayment.50) are 'Required' in both NEMSIS and Illinois. Required means the field must be answered, but Not Recorded or Not Applicable are accepted. They are not Mandatory. Crew Role (eCrew.03) can repeat. Gender (ePatient.13) is no longer used in 3.5.1 (Sex replaces it). Ethnicity is part of Race. NEMSIS has no patient height element."],
  ["Still waiting (Stage 11/12/13)", "All requested ESO screenshots received. Stage 12/13 migration applied on staging 2026-12-14. Batch C click test reported complete 2026-12-16."],
  ["QM list columns (2026-12-16)", "Decided with Batch D defaults: assigned date = lock time; Reviewer = selected type (or first unfinished when All); blank type cells say Not started."],
  ["Vitals required-when (2026-12-16)", "Batch D: Required when on Vitals can use any pick-list on any chart tab (CAD Call Type, Chief Complaint, Primary Impression, Dispatch complaint, and the rest)."],
  ["Depart Scene / eTimes.09 (2026-12-17)", "Editable whenever Unit Disposition is not Cancelled Prior to Arrival (4227005), including No Patient Found. Was wrongly tied to transport only; Illinois and national rules require left-scene time for any other disposition."],
  ["Clinical PCR crew names (2026-12-17)", "When Lead provider is unchecked for Clinical Summary, the Clinical PCR hides crew/provider names too (not only the Summary tab). Documentation and Billing PCR stay full. Open chart in a new tab still shows names for people who hold full EMS access; a Clinical-only reviewer (13.9) has no Open chart button."],
  ["QM look (2026-12-17)", "QM list and review screens use the app's searchable dropdowns (not plain browser selects). Review status badges: yellow In Progress / Incomplete / Pending / Not started; green Done / Do Not Bill / Complete / Closed / Billed; blue Reviewed / Approved; red Info Needed. Clinical PCR with crew hidden also hides the signature page. Redesign same evening (ESO-style): page title and helper text removed (breadcrumb already says Reporting > Quality Management); Reviews / Type / Status filter bar under the header; review screen has a dark top bar (review switcher with + Add review, Incident, EHR, Review Status with color dot, Claim), icon tabs (Summary, PCR, Messages), and a sectioned Summary (Review with reviewer/assign/rating, Incident, Clinical) showing labels instead of NEMSIS codes. Sidebar: Feedback (category chips, sent-to-crew marker) and Internal notes (sticky-note style)."],
  ["QM Summary fields per type (2026-12-17)", "EMS Settings > Quality Management: each review type has its own Summary page fields (tap the built-in rows, plus 'More fields from the chart' to add any single-value chart field, about 278). Saved in EmsAgencySettings.detailsJson.qm.summaryFieldsByType keyed by type name; no schema change. Clinical's older list is the fallback for Clinical. Patient name and identifiers are never offered. Turning off Lead provider on any type hides crew names and signatures on that type's PCR. Impressions show wording (Shortness of Breath (R06.02)), not just the ICD code. Messages tab is a chat thread (bubbles, yours on the right, Enter to send)."],
  ["QM settings look (2026-12-17)", "EMS Settings > Quality Management redesigned: 'How reviews move' intro, one card per review type (inline name, In use / Start when locked switches, trash icon), status rows with color dots and a Sends to crew switch (In Progress shown fixed first), Reviewed by group chips, Summary page fields, dashed Add review type, chip editors for Feedback categories and Ratings, sticky Save bar with unsaved-changes notice. Same saved data."],
  ["QM polish click test (2026-12-17)", "Operator reported all click checks complete for the same-day QM polish (status colors, ESO-style screens, per-type Summary fields, impression wording, chat Messages, QM settings redesign) and the Depart Scene / County lookup fixes."],
  ["Batch D click test (2026-12-17)", "Operator reported Batch D staging click checks passed. Only follow-up was Clinical PCR still showing crew names with Lead provider unchecked — fixed same day."],
  ["Edit Access (2026-12-21)", "Edit Access is Super Admin only. Admin, subadmin and User accounts do not get it. Click checks must not ask a department admin to turn on Edit Access. This stays as it is."],
  ["13.9 click test (2026-12-21)", "Operator reported all 13.9 staging click checks passed. 13.9 is Done."],
  ["Clinical-only account (2026-12-20)", "Operator approved path A: keep the User role and use a Clinical Review group. New access key ems.qm.clinical ('EMS Quality Management, Clinical reviews only'); everyone with ems.qm also holds it, so QM routes and the menu check this one key. A person who holds ems.qm.clinical but not ems.qm only sees review types named Clinical (list, detail, add, feedback, notes, messages) and can only be assigned Clinical reviews. If that person's role is User they are also locked down: every other grant is off, the app sends them to Quality Management, and the server refuses every route except sign-in, their own grants and the QM review routes, so pages added later stay closed without a deny list. They get no Open chart button, bell, dashboard or EMS access (no ems.write, unlock or manage). Roles, schema and migrations are unchanged. Setup: Admin Functions > Manage Groups, make a group 'Clinical Review', add the person, then a Super Admin uses Edit Access on the Quality Management page and Allows the group. The review type must keep the name Clinical."],
  ["Clinical after Documentation (2026-12-21)", "Operator asked: a Clinical review should open by itself when Documentation is completed, and must not start before that. Exact finished statuses still to confirm (plan default: Approved and Approved - Do Not Bill)."],
  ["ePCR name (2026-12-21)", "Operator asked to replace user-facing EMS labels with ePCR everywhere. Internal routes and permission keys stay unless a later approval says otherwise."],
  ["Resident ZIP (2026-12-21)", "Billing already has ePayment.08 Patient Resides in Service Area. Plan: admin resident ZIP list auto-fills that field from the patient home ZIP. Confirm the list can hold more than one ZIP."],
  ["Physio cloud (2026-12-21)", "Research how LifePak 15 data reaches the chart. No vendor call until the operator approves."],
  ["EMS|MC contact (2026-12-16)", "Need a department or EMS|MC contact who can say what file they accept (NEMSIS 3.5.1 XML or another format) and whether a BAA is already in place."],
  ["QM Files tab (2026-12-14)", "Not built: EMS charts have no file attachments yet (ECG strips, face sheets). Decide whether to add chart attachments (likely a storage decision, possibly a migration) before building the Files tab."],
  ["Production migration", "The Stage 12/13 migration is applied on staging only. Apply on production (Neon backup first) before Batch C reaches production."],
  ["Region VII doses (before 15.3)", "Operator: confirm the default dose and allowed range list (or send the Region VII SMO dose table)."],
  ["CMS level rules (before 15.4)", "Who confirms the CMS level rules: the operator, EMS|MC, or a department biller?"],
  ["Restock mappings (before 15.5)", "Which supplies go with IV start, IO, intubation, and CPR?"],
  ["Score scale (before 16.2)", "Score out of 100, 1 to 5, or a checklist? Do members see reviewer names on their score card?"],
];

const safety = [
  ["Patient data", "Made-up patients only until Stage 9 is signed off. NEMSIS test cases are made up and are fine to store."],
  ["Demo banner", "Stays on every department until HIPAA sign-off, then removed only for the live agency."],
  ["Outside services", "No calls to NEMSIS or IDPH services until credentials exist and the operator approves."],
  ["Secrets", "IDPH credentials never in payloadJson, the browser, or the repo."],
  ["Tenant isolation", "Every EMS read, write, export, validation and submission is scoped to request.tenant.id; tests prove a second department is blocked."],
  ["Database", "No schema, migration, auth, or session change without approval. Neon backup, then migration on staging, then merge."],
  ["Edit Access", "Super Admin only. Do not offer Edit Access to admin or other roles."],
  ["NERIS", "Never change the NERIS export or NerisDraft."],
  ["Demo tenant", "Stays as is; do not reset."],
];

const parked = [
  ["Kankakee FD", "Second agency once its IDPH agency ID is known."],
  ["Workflow", "CAD automatic drafts, hospital hand-off, offline tablets. LifePak 15 / Physio cloud research is Stage 14b. EMS|MC billing is Stage 14."],
  ["Agency custom fields", "Moved into Stage 12 (Edit Fields) on 2026-12-13."],
  ["Recertification", "NEMSIS Collect Data testing repeats every two years; future NEMSIS versions."],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card>
      <CardHeader trailing={s.status ? <Pill active={s.status === "Next"}>{s.status}</Pill> : null}>
        {s.n}. {s.title}
      </CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small"><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text size="small"><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <Text size="small"><Text as="span" weight="semibold">Fix: </Text>{s.fix}</Text>
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
          <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", ...stages.map((s) => `Stage ${s.id}`), "Decisions", "Data safety", "Parked & future"];
  const [tab, setTab] = useState<string>("Start here");
  const stage = stages.find((s) => `Stage ${s.id}` === tab);

  return (
    <Stack gap={18} style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">
          Updated Dec 21, 2026 (America/Chicago) — 13.9 click-tested Done. Next: 13.10 Clinical review only after Documentation is finished. Then 13.11 ePCR labels, 13.12 resident ZIP, 14.1 EMS|MC research, 14b.1 Physio cloud research. Stages 15 and 16 stay planning only. Branch NEMSIS/compliance; staging is staging/staging-checks.
        </Text>
        <H1>Fire Ultimate — NEMSIS 3.5.1 and Illinois IDPH compliance plan</H1>
      </Stack>
      <Row gap={6} wrap>
        {tabs.map((t) => (
          <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>
        ))}
      </Row>
      <Divider />
      {tab === "Start here" ? (
        <Stack gap={12}>
          <Callout tone="info" title="Goal">
            Make the FireUltimate EMS chart a certified NEMSIS 3.5.1 Collect Data product, pass IDPH validation, and send
            reports to IDPH automatically, so Crescent-Iroquois EMS (agency 6773) can go live.
          </Callout>
          <Callout tone="warning" title="Honest timeline">
            Dec 24 is realistic for the software (Stages 0 to 6). Certification and live submission depend on the NEMSIS
            vendor login, the IDPH reply, and vendor BAAs, so they will likely land after Dec 24.
          </Callout>
          <H2>Where we start</H2>
          <Text size="small">
            Demo EHR on staging with made-up patients. A draft XML download exists but has never been validated. No DEM file,
            no state data set import, no IDPH submission, no HIPAA work. The 2026 pre-testing package is in
            docs/ems/nemsis-pretesting/.
          </Text>
          <H2>Timeline</H2>
          <Table headers={["Stages", "Kind of work", "When"]} rows={timeline} striped />
        </Stack>
      ) : null}
      {stage ? (
        <Stack gap={10}>
          <H2>{stage.name}</H2>
          <Text tone="secondary">{stage.summary}</Text>
          {stage.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      ) : null}
      {tab === "Decisions" ? (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      ) : null}
      {tab === "Data safety" ? (
        <Stack gap={12}>
          <H2>Data safety rules</H2>
          <Table headers={["Area", "Rule"]} rows={safety} striped />
        </Stack>
      ) : null}
      {tab === "Parked & future" ? (
        <Stack gap={12}>
          <H2>Parked and future</H2>
          <Table headers={["Item", "Notes"]} rows={parked} striped />
        </Stack>
      ) : null}
    </Stack>
  );
}
