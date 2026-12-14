import {
  Callout, Card, CardBody, CardHeader, Divider, Grid, H1, H2,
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
}

interface StageDef { id: string; name: string; summary: string; steps: Step[] }

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Plan and answers (no app code)",
    summary: "Compare the two screens, agree on the layout, and record decisions before any code changes.",
    steps: [
      { n: "0.1", title: "Compare the EMS chart and the NERIS report", status: "Done",
        problem: "The NERIS report looks and works differently from the EMS chart: normal page header, main menu always showing, one section at a time, and a plain * on required fields.",
        why: "Crews will use both reports. They should feel like the same product.",
        fix: "Reviewed src/pages/ems/EmsReportFormPage.tsx, the EMS styles in src/App.css (the ems-ehr classes), and src/pages/NerisReportFormPage.tsx (8,531 lines). Findings are in the 'Findings' tab.",
        who: "Me.",
        done: "Completed December 12, 2026 (Chicago)." },
      { n: "0.2", title: "Answer the layout questions", status: "Done",
        problem: "Several choices change what gets built (tabs, saving, where the admin items go).",
        why: "Building the wrong layout in an 8,500-line file is expensive to undo.",
        fix: "Both rounds answered December 12, 2026 (see 'Decisions').",
        who: "You.",
        done: "Completed December 12, 2026 (Chicago)." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Full-screen report and EMS-style header",
    summary: "Opening a NERIS report hides the main menu and top bar (desktop), like the EMS chart, and shows the thin pinned EMS header.",
    steps: [
      { n: "1.1", title: "Hide the main menu sidebar while a NERIS report is open", status: "Done",
        problem: "The main menu and top bar stay on screen and take space from the report.",
        why: "The EMS chart hides them so the whole screen is the report.",
        fix: "When the NERIS report opens, add a page marker (neris-ehr-open) and remove it on close, the same way EMS uses ems-ehr-open. Add matching CSS next to the EMS rules in src/App.css. EMS files are not changed. Built December 12, 2026 (commit 53c7cd3); checked in a local browser. Passed the cifpdil staging click check.",
        who: "Me.",
        done: "On staging (cifpdil): open a NERIS report and the left main menu and top bar disappear; close it and they come back. EMS charts still behave the same." },
      { n: "1.2", title: "EMS-style pinned header", status: "Done",
        problem: "The NERIS header is a tall page header with change history and the compare panel stacked inside it.",
        why: "The EMS header is one thin bar pinned to the top, so actions are always reachable.",
        fix: "Header line: back button 'NERIS Queue', incident number with incident type, address and incident date beneath it, status pill (Draft, In Review, Exported), last-saved text (becomes the live save indicator in Stage 5), then every current button: RequiredFields, Import and Get Incident (Test) (super admin), Print and Delete (admin), Validate, Validate/Export and Export (admin), Unlock (when allowed), and Close. Buttons keep their current role rules. Errors, save messages and the 'report is off the NERIS list' notice show below the header. Built December 12, 2026 (commit 53c7cd3). Change history and Submitted vs Retrieved stay just below the header until Stage 4 moves them to the Admin tab.",
        who: "Me.",
        done: "Header stays pinned while scrolling, and every button does exactly what it did before." },
      { n: "1.3", title: "RequiredFields button", status: "Done",
        problem: "'Show Required Fields Only' is a checkbox in the old left panel, which goes away.",
        why: "You asked for a header button.",
        fix: "A header button labeled RequiredFields. White when off, green when on. It does the same thing as the old checkbox: hides sections and fields that are not required. Built December 12, 2026 (commit 53c7cd3).",
        who: "Me.",
        done: "Clicking it turns it green and hides non-required sections; clicking again turns it white and shows everything." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Tabs across the top and pinned left menu",
    summary: "Each NERIS section becomes an icon tab across the top, same names and order as today. The left menu is pinned and lists the sub-sections of the open tab, following your scroll like EMS.",
    steps: [
      { n: "2.1", title: "Name the sub-sections inside each NERIS section", status: "Done",
        problem: "NERIS sections are flat lists of fields with a few uppercase headings. EMS sections are made of named groups.",
        why: "The pinned left menu needs a list of sub-sections to show and jump to.",
        fix: "Add one small file that lists the groups for each section, using the headings that exist today. Core: Incident, Dispatch, Aid Given / Received, People / Displacement. Location: Incident Location, Location / Usage (the imported dispatch address stays in Core → Dispatch, where it shows today). Emerging Hazards: Electrocution, Power Generation, Notes. Resources: one group per unit (a single 'Units' entry when there are none). Sections with no headings today get one group with the section's name. Field rules (show, hide, required) are not changed. Built December 12, 2026 (src/nerisFormGroups.ts, commit 3f76834).",
        who: "Me; you approve the group names on staging.",
        done: "Every field on the form belongs to exactly one group." },
      { n: "2.2", title: "Icon tabs across the top", status: "Done",
        problem: "Sections are a plain list in a left panel.",
        why: "EMS uses icon tabs across the top.",
        fix: "One tab per NERIS section, same order and names: Core, Location, Incident Times, Resources, Narrative, Person/Owner, Motor Vehicle Collision, Emerging Hazards, Hazards, Fire, Exposures, Risk Reduction, Medical, Rescues/Casualties, Attachments, then Admin (Stage 4). Sections that only show for certain incident types (Fire, Medical, Hazards, Motor Vehicle Collision) still show and hide the same way. Built December 12, 2026 (commit 3f76834). Switching tabs does not save; Next still saves like today.",
        who: "Me.",
        done: "Clicking a tab opens that section at the top; hidden sections stay hidden." },
      { n: "2.3", title: "Pinned left menu that follows your scroll", status: "Done",
        problem: "No sub-section menu exists.",
        why: "Long sections (Core, Resources) need a quick way to jump.",
        fix: "Left menu pinned under the header lists the open tab's groups. Clicking jumps to that group. Scrolling highlights the group on screen. On narrow screens it becomes a row of buttons above the form, like EMS. Built December 12, 2026 (commit 3f76834).",
        who: "Me.",
        done: "Jumping and scroll highlighting work in Core and Resources." },
      { n: "2.4", title: "Progress counts on tabs and in the left menu", status: "Done",
        problem: "There is no way to see which sections still need required fields.",
        why: "EMS shows a red count on tabs and '3/5' or a green check per group.",
        fix: "Tab: red number of missing required fields, or a green check when all are filled. Left menu: filled/total, or a green check. Counts use the same required-field rules as Validate (including Admin Functions → Reporting → NERIS Required Fields), so the counts and Validate always agree. Resources also count each unit's problems, and Motor Vehicle Collision counts its billing gaps. Built December 12, 2026 (commit 3f76834).",
        who: "Me.",
        done: "Filling a required field lowers the red count right away; a finished section shows a green check." },
      { n: "2.5", title: "Previous / Next buttons at the bottom", status: "Done",
        problem: "The bottom row is Back / Save / Next.",
        why: "EMS uses Previous and Next buttons named after the neighboring tabs.",
        fix: "Replace with EMS-style pager buttons. The Save button is removed in Stage 5 when autosave exists; until then it stays. Built December 12, 2026 (commit 3f76834). Passed the cifpdil staging click check.",
        who: "Me.",
        done: "Buttons show the neighbor tab names and skip hidden sections." },
    ],
  },
  {
    id: "3", name: "Stage 3 — EMS field look and red/green dots",
    summary: "Groups become white cards with gray title bars, required fields get red/green dots, and inputs use the EMS underline style. The styling only applies inside the NERIS report.",
    steps: [
      { n: "3.1", title: "Group cards", status: "Done", problem: "Fields sit in one flat grid.", why: "EMS groups fields in white cards with gray title bars and icons.",
        fix: "Wrap each fields group in ems-ehr-group / title / body. Passed cifpdil staging click check December 13, 2026 (with Primary location use dropdown follow-up fixed in the same Stage 3 batch).",
        who: "Me.", done: "Every section shows cards that look like the EMS chart." },
      { n: "3.2", title: "Red and green required dots", status: "Done", problem: "Required fields show a plain *.",
        why: "Dots show at a glance what is still needed.",
        fix: "Replaced * with ems-required / ems-required done; legend removed after operator feedback (dots are self-explanatory). Same required rules as Validate. Built December 13, 2026.",
        who: "Me.", done: "No * remains; dots turn green as you type." },
      { n: "3.3", title: "EMS-style inputs and dropdowns", status: "Done", problem: "NERIS uses boxed inputs.",
        why: "You chose the EMS look.",
        fix: "Underline inputs and EMS triggers scoped under .neris-ehr. All NERIS report selects portal to document.body. Fixed Primary location use: single-option subgroups promote to clickable rows; portal panels get an explicit height so the list scrolls. Built December 13, 2026.",
        who: "Me.", done: "Inputs match EMS; Admin Functions dropdowns look unchanged." },
      { n: "3.4", title: "Special sections fit the new look", status: "Done", problem: "Resources unit cards, Person/Owner, Motor Vehicle Collision, Emerging Hazards and Risk Reduction have their own layouts.",
        why: "They must look consistent and keep working.",
        fix: "Cards for special sections plus Stage 3 polish and click-check fixes (Dec 13): bottom required list removed; MVC clear time; Census city/ZIP; street-suffix state peel (St/Ct) for Location and Person Same as Incident; Colli search keeps leaf labels. Ambulance unit-type after select later resolved itself (closed Dec 13). Passed staging click-check December 13, 2026.",
        who: "Me.", done: "Each of these sections adds, edits and deletes items exactly as before; click-check items above pass." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Admin tab",
    summary: "Instead of an EMS Review tab, the last tab is Admin. The Validate buttons stay in the header, so no Review tab is needed.",
    steps: [
      { n: "4.1", title: "Admin tab with change history and admin tools", status: "Done",
        problem: "Change history, Submitted vs Retrieved, the required-field matrix and the test tools crowd the header and the bottom of the form.",
        why: "These are admin items, not crew items.",
        fix: "Added Admin as the last NERIS tab (admins/super admins only). Left menu: Change History, Submitted vs Retrieved (after Get Incident), Get Incident Test Response (super admin, after a test), Required Field Matrix. Moved those blocks out of the header extras strip. Import and Get Incident (Test) stay in the header. Validate pop-up kept; Fix issues now jumps to the first missing field's section/group. Built December 13, 2026.",
        who: "Me.", done: "Header and form bottom are clean; every admin item is still reachable in the Admin tab. Passed kankakee staging click-check December 13, 2026." },
    ],
  },
  {
    id: "5", name: "Stage 5 — Autosave like EMS",
    summary: "The report saves on its own about 1.5 seconds after you stop typing, with the EMS save indicator. Uses the existing server save, which already refuses to overwrite someone else's newer save.",
    steps: [
      { n: "5.1", title: "Save on its own after typing stops", status: "Done",
        problem: "NERIS saves only on Save, Next, or some actions.",
        why: "You chose EMS-style autosave so work is not lost.",
        fix: "After a change, wait 1.5 seconds, then run the existing save (the same server save and conflict check used today). Only one save runs at a time. No autosave while the report is locked (In Review or Exported). Built December 13, 2026: autosave arms on the first edit or click in the form body (not the header), so opening a report never writes by itself. Passed kankakee staging click-check December 13, 2026.",
        who: "Me.", done: "Typing and pausing shows 'Saving…' then 'All changes saved HH:MM'." },
      { n: "5.2", title: "Save indicator and save before leaving", status: "Done",
        problem: "There is no live save status.",
        why: "Users need to know their work is saved.",
        fix: "EMS indicator: 'Unsaved changes…', 'Saving…', 'All changes saved HH:MM' (24-hour), 'Not saved · Retry'. Save before switching tabs, Close, Validate, Validate/Export, Export and Print, and when the browser tab closes. A conflict still opens today's 'This report was not saved' pop-up. Built December 13, 2026: the header indicator shows the four states in 24-hour time; tabs, Previous, Print, Export, Close and the back button save first; closing the browser tab sends a last save and asks before leaving while changes are unsaved. Passed kankakee staging click-check December 13, 2026.",
        who: "Me.", done: "Closing right after typing keeps the change; two people editing still get the conflict pop-up." },
      { n: "5.3", title: "Remove the Save button", status: "Done", problem: "Save is no longer needed once autosave works.",
        why: "EMS has no Save button.", fix: "Remove it after 5.1 and 5.2 pass on staging (decided December 12, 2026). Built December 13, 2026: the bottom row is now Previous / Next only. A report that is off the NERIS list is no longer blocked from autosave; the first change puts it back, and the notice now says 'Making a change puts it back.' Passed kankakee staging click-check December 13, 2026.",
        who: "Me.", done: "No Save button; nothing is lost." },
    ],
  },
  {
    id: "6", name: "Stage 6 — Final checks",
    summary: "Make sure nothing the NERIS report already did was lost.",
    steps: [
      { n: "6.1", title: "Full NERIS click-through on staging", status: "Done",
        problem: "The form file is large and has many show/hide rules.",
        why: "A restyle must not change what is exported to NERIS.",
        fix: "Walk a test incident through every tab: fill, Validate, Print, confirm the print summary still lists every filled value, unlock, and check change history. Run npm run lint, npm run build and npm test on every stage. Walked December 13, 2026 on kankakee staging: earlier checks pass; seven findings became Stage 7.",
        who: "You on cifpdil staging, with my checklist.", done: "Every item on the checklist passes." },
    ],
  },
  {
    id: "7", name: "Stage 7 — Click-check findings from Stage 6",
    summary: "Fixes and small additions from the December 13 full click-through. Built in one batch at your request; one click check covers all of them.",
    steps: [
      { n: "7.1", title: "Incident Times come from the CAD email, on one row", status: "New",
        problem: "Every Incident Time showed 15:30:13 (for example 26-00007573 was created 11:03:30).",
        why: "The CAD parser saves '2026-12-13 11:03:30' with a space; the default-value code only read a 'T' between date and time and fell back to a made-up 15:30:13 on today's date.",
        fix: "Read both formats in src/nerisMetadata.ts; with no CAD time the boxes stay blank instead of 15:30:13. Drafts already saved with 15:30:13 take the CAD time when opened (onset date and time too when onset was 00:00:00). Call Created, Call Answered and Call Arrival sit on one row. Unit test src/nerisDefaultTimes.test.ts. Built December 13, 2026.",
        who: "Me.", done: "26-00007573 shows 11:03:30 in all three call times, on one row." },
      { n: "7.2", title: "Adding a unit as a regular user", status: "New",
        problem: "Adam Heid (regular user) got 'You do not have permission to do that' after adding a unit.",
        why: "Adding a unit also copies the unit list to the incident record, and changing the incident needs 'Create or edit an incident by hand' (admin by default).",
        fix: "You chose to skip that copy when the user lacks the permission (same for the incident/dispatch ID copy). The unit still saves in the NERIS report. No permission rules changed. Built December 13, 2026.",
        who: "Me.", done: "A regular user adds a unit with no pop-up and the unit stays after reload." },
      { n: "7.3", title: "00:00:00 is a grey placeholder", status: "New",
        problem: "Time boxes showed 00:00:00 as typed text, so you had to delete it first.",
        why: "Faster data entry.",
        fix: "Every NERIS time box (Incident Times, onset time, all Resources unit times) shows an empty box with a grey 00:00:00 placeholder when the time is 00:00:00 or blank. Stored values do not change; 24-hour entry unchanged. Built December 13, 2026.",
        who: "Me.", done: "Clicking Enroute gives an empty box; typing 1105 becomes 11:05:00." },
      { n: "7.4", title: "No white space at the bottom of dropdowns", status: "New",
        problem: "Dropdown panels had a large blank area under the list.",
        why: "The panel was a fixed 480 px tall while the list inside stopped at 320 px.",
        fix: "Panels now shrink to their list and cap at 480 px; the list scrolls inside. This is the shared dropdown, so it applies app-wide (EMS, Admin Functions, Maintenance too). Built December 13, 2026.",
        who: "Me.", done: "Open Suppression appliance(s): the list ends at the panel bottom, and long lists still scroll." },
      { n: "7.5", title: "Magnifying glass next to Incident ZIP", status: "New",
        problem: "No way to fill city, state, country and county from the street and ZIP.",
        why: "Faster, more accurate location entry.",
        fix: "Button next to Location → Incident Location → ZIP. It looks up street + ZIP with the US Census service and fills city, state, country (US) and county (for example 'Kankakee County'). The maps lookup gained an optional county flag; other map lookups are unchanged. Built December 13, 2026.",
        who: "Me.", done: "Street + ZIP, click the glass: city, state, country and county fill in." },
      { n: "7.6", title: "Populate from schedule", status: "New",
        problem: "Personnel had to be added one by one on each unit.",
        why: "The schedule already says who is on each unit.",
        fix: "'Populate from schedule' to the left of Add Personnel. It reads the shift covering the unit's dispatch time (then Call Created time, then now) with the same schedule logic as EMS Fill from Schedule, and adds those people. People already on another unit, or not in the personnel list, are skipped and named in a note. New read-only route GET /api/neris/schedule-crew (department-scoped, open to signed-in members like the schedule itself). Built December 13, 2026.",
        who: "Me.", done: "Engine 1 fills with the crew on today's schedule." },
      { n: "7.7", title: "Stage 7 click check on kankakee staging", status: "Done",
        problem: "Stage 7 is built but not yet checked on staging.",
        why: "One click check covers 7.1–7.6.",
        fix: "Click-checked December 13, 2026 on kankakee staging: 7.1–7.6 passed. Three leftover items became 7.8–7.10.",
        who: "You on kankakee staging.", done: "Every item on that list passes except the three named in 7.8–7.10." },
      { n: "7.8", title: "Unit Narrative section, collapsed until opened", status: "Done",
        problem: "Unit Report Writer sat above Unit Narrative, both always open.",
        why: "Less clutter on each apparatus card.",
        fix: "Each unit has a collapsed Unit Narrative section. Clicking the heading opens the narrative box, then Unit Report Writer underneath. Opening it does not mark the report dirty. Built December 13, 2026. Passed kankakee staging click-check December 13, 2026.",
        who: "Me.", done: "Cards start with Unit Narrative collapsed; click opens writer under the text box." },
      { n: "7.9", title: "Validator is the person who clicks Validate", status: "Done",
        problem: "Export history Validator was blank, and the NERIS report writer was not the person who validated.",
        why: "The person who clicks Validate is the report writer NERIS should record.",
        fix: "A successful Validate (or Validate/Export) stores that signed-in member in Narrative → Report Writer. Export sends that name as both validatorName and reportWriterName. The server no longer writes an empty validator. No permission rules changed. Built December 13, 2026. Passed kankakee staging click-check December 13, 2026.",
        who: "Me.", done: "Adam Heid clicks Validate; Narrative Report Writer, export history Validator, and report writer all show Adam Heid." },
      { n: "7.10", title: "First dropdown click does not jump the page", status: "Done",
        problem: "After open or refresh, the first dropdown click scrolled that field to the top and put the list at the top of the screen.",
        why: "The card uses scroll-margin-top for the left-menu jump. Focusing the dropdown trigger (and then the search box) made the browser scroll that card to the header.",
        fix: "Inspected before changing: left-menu jump still uses scrollIntoView + scroll-margin. Dropdowns now preventDefault on mouse down (standard combobox), place the portal before opening, and focus the search box with preventScroll. Shared dropdown, so EMS and other screens get the same. Built December 13, 2026. Passed kankakee staging click-check December 13, 2026.",
        who: "Me; you click-check.", done: "Refresh, click Primary Incident Type (and a dropdown lower on the page): the page stays put; the list opens next to the field. Left menu still jumps to groups." },
    ],
  },
];

const decided: string[][] = [
  ["Dec 12, 2026", "Navigation", "Same as EMS: icon tabs across the top, pinned left menu of sub-sections that follows scroll.", "2.2, 2.3"],
  ["Dec 12, 2026", "Tabs", "One tab per NERIS section, same names and order as today.", "2.2"],
  ["Dec 12, 2026", "Required dots", "Match EMS: red = required and empty, green = required and filled, no dot on optional fields, plus the legend line.", "3.2"],
  ["Dec 12, 2026", "Progress", "Red counts on tabs, filled/total and green checks in the left menu.", "2.4"],
  ["Dec 12, 2026", "Saving", "Switch NERIS to EMS-style autosave (its own stage).", "Stage 5"],
  ["Dec 12, 2026", "Admin items", "No Review tab. A final 'Admin' tab holds change history and the admin items. Validate buttons stay in the header.", "1.2, 4.1"],
  ["Dec 12, 2026", "Inputs", "EMS-style cards and underline inputs, scoped to the NERIS report.", "3.1, 3.3"],
  ["Dec 12, 2026", "Required only", "Header button named RequiredFields: white when off, green when on.", "1.3"],
  ["Dec 12, 2026", "Code approach", "Reuse EMS styles from NERIS; do not change EMS files.", "All"],
  ["Dec 12, 2026", "Scope", "NERIS report form only (/reporting/neris/<call>).", "All"],
  ["Dec 12, 2026", "Delivery", "Merge into submenu/neris-golive-cifpd and click-check on cifpdil staging after each stage.", "All"],
  ["Dec 12, 2026", "Header buttons", "Keep every current button in the header, including super-admin Import and Get Incident (Test).", "1.2"],
  ["Dec 12, 2026", "Admin tab", "Only admins and super admins see the Admin tab.", "4.1"],
  ["Dec 12, 2026", "Save button", "Remove Save once autosave passes on staging.", "5.3"],
  ["Dec 12, 2026", "Change history", "Accept one history entry per autosave, same as EMS. No server change.", "Stage 5"],
  ["Dec 13, 2026", "Required legend", "Remove the Required / Filled in legend; dots are enough.", "3.2"],
  ["Dec 13, 2026", "Required matrix box", "Remove bottom NERIS required field matrix from the form; Validate list stays; Admin tab can host matrix later.", "3.4 / 4.1"],
  ["Dec 13, 2026", "Bottom required list", "Remove tab-bottom 'Required fields to complete'; keep Validate pop-up only.", "3.4"],
  ["Dec 13, 2026", "MVC Time Call Cleared", "Use the latest Resources unit clearTime (not canceled enroute), then Incident Times.", "3.4"],
  ["Dec 13, 2026", "Address state peel", "US states/territories only when peeling addresses so 'Main St' does not become ST.", "3.4"],
  ["Dec 13, 2026", "GIS city/ZIP", "Same as dispatch calls Census geocode to fill missing city, state, and ZIP.", "3.4"],
  ["Dec 13, 2026", "Incident type search", "Promote single-option subgroups only for 2-segment values (location_use); keep 3-segment incident-type leaf labels after search.", "3.3 / 3.4"],
  ["Dec 13, 2026", "Street suffix Ct", "Do not peel Ct/Court as Connecticut unless a ZIP is present; Census state wins over a suffix false state.", "3.4"],
  ["Dec 13, 2026", "Unit add permission", "Regular users: skip the incident Assigned Units / ID copy instead of changing permissions; the NERIS draft keeps the units.", "7.2"],
  ["Dec 13, 2026", "Stage 7 delivery", "Build all Stage 7 items in one sweep with one click check.", "Stage 7"],
  ["Dec 13, 2026", "Admin tab delivery", "Admin tab hosts Change History, Submitted vs Retrieved, Get Incident test response, and Required Field Matrix; Fix issues jumps to first missing group.", "4.1"],
];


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
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
          </Row>
        </Stack>
      </CardBody>
    </Card>
  );
}

function Findings() {
  return (
    <Stack gap={14}>
      <H2>EMS chart vs NERIS report today</H2>
      <Table
        headers={["Area", "EMS chart", "NERIS report today"]}
        rows={[
          ["Main menu", "Hidden while a chart is open (desktop)", "Always shown"],
          ["Header", "Thin pinned bar: back, name, status, save indicator, buttons", "Tall page header with history and compare panel inside"],
          ["Sections", "Icon tabs across the top", "List in a left panel, one section at a time"],
          ["Left menu", "Pinned sub-sections of the open tab, follows scroll, shows 3/5 or a check", "None"],
          ["Required", "Red dot (empty) and green dot (filled), legend line", "A plain * after the label"],
          ["Fields", "White cards with gray title bars, underline inputs", "One flat grid, boxed inputs"],
          ["Saving", "Autosave 1.5 s after typing, save indicator", "Save button; also saves on Next"],
          ["Bottom", "Previous / Next buttons", "Back / Save / Next, validation list, required matrix"],
        ]}
        striped
      />
      <Grid columns={2} gap={14}>
        <Card>
          <CardHeader>Where the EMS pieces live</CardHeader>
          <CardBody><Text size="small">Page: src/pages/ems/EmsReportFormPage.tsx. Styles: src/App.css, the 'EMS EHR chart' block (ems-ehr classes). Sidebar hiding: CSS rules keyed on the ems-ehr-open page marker.</Text></CardBody>
        </Card>
        <Card>
          <CardHeader>Where the NERIS pieces live</CardHeader>
          <CardBody><Text size="small">Page: src/pages/NerisReportFormPage.tsx (8,531 lines). Sections: NERIS_FORM_SECTIONS in src/nerisMetadata.ts. Required rule: isFieldEffectivelyRequired with Admin Functions overrides. Server save: patchNerisDraft with a conflict check, wired in src/App.tsx.</Text></CardBody>
        </Card>
      </Grid>
    </Stack>
  );
}

function DecisionsTab() {
  return (
    <Stack gap={14}>
      <H2>Decided</H2>
      <Table headers={["Date", "Area", "Decision", "Step"]} rows={decided} striped />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data-safety rules for this plan</H2>
      <Table
        headers={["Rule", "What it means"]}
        rows={[
          ["Look, not data", "No Prisma schema changes, no migrations, no auth or permission changes. Stage 7 adds one read-only, department-scoped schedule route and an optional county flag on the maps lookup; no permission rules changed."],
          ["NERIS export unchanged", "The payload sent to NERIS, validation and required-field rules must not change. Only how the form looks and how often it saves."],
          ["Same save path", "Autosave uses the existing server save and its conflict check. A newer save by someone else is never overwritten."],
          ["Locked stays locked", "No autosave on In Review or Exported reports."],
          ["EMS untouched", "No EMS files change. New CSS is added next to the EMS rules and scoped to the NERIS report."],
          ["Print parity", "Every filled value still appears in Print."],
          ["Tenant isolation", "No change to how reports are read or written per department."],
          ["Test with a test incident", "On cifpdil staging, click-check with a test incident, not a real department report."],
          ["Small batches", "One stage at a time, merged to submenu/neris-golive-cifpd, click-checked before the next."],
        ]}
        striped
      />
    </Stack>
  );
}

function Parked() {
  return (
    <Stack gap={14}>
      <H2>Parked & future</H2>
      <Callout tone="success" title="Plan complete">
        Stages 1–7.10 passed on kankakee staging (December 13, 2026). The Ambulance unit-type-after-select issue resolved itself and is closed. Remaining out-of-scope items moved to the backlog integration plan.
      </Callout>
      <Table
        headers={["Item", "Outcome"]}
        rows={[
          ["Resources: Ambulance unit type after select", "Closed December 13, 2026 — operator confirmed it resolved itself on staging."],
          ["NERIS report queue (list) in EMS style", "Moved to backlog integration plan (out of scope for this form-only plan)."],
          ["Fire Recovery incident detail page", "Moved to backlog integration plan."],
          ["NERIS export detail page", "Moved to backlog integration plan."],
          ["Shared report-frame component for EMS and NERIS", "Moved to backlog integration plan."],
        ]}
        striped
      />
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", "Findings", "Stage 0", "Stage 1", "Stage 2", "Stage 3", "Stage 4", "Stage 5", "Stage 6", "Stage 7", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Stage 7");
  const st = stages.find((s) => `Stage ${s.id}` === tab);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Completed December 13, 2026 (America/Chicago) · Branch feature/ui-changes-NEMSIS · Stages 1–7.10 passed staging · Archived to docs/completed · Ambulance unit-type closed (resolved itself)</Text>
        <H1>NERIS report — EMS look and layout</H1>
      </Stack>
      <Callout tone="info" title="Goal">
        Make the NERIS report look and work like the EMS chart: main menu hidden, thin pinned header, icon tabs across the top, a pinned left menu of sub-sections, red/green required dots, EMS cards and inputs, and autosave. What gets exported to NERIS does not change.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={14}>
          <H2>The stages</H2>
          <Table
            headers={["Stage", "Purpose", "Steps"]}
            rows={[
              ["0 — Plan", "Compare screens, record decisions", "0.1–0.2"],
              ["1 — Frame", "Hide main menu, EMS header, RequiredFields button", "1.1–1.3"],
              ["2 — Navigation", "Icon tabs, pinned left menu, progress counts, pager", "2.1–2.5"],
              ["3 — Fields", "Cards, red/green dots, EMS inputs", "3.1–3.4"],
              ["4 — Admin tab", "Change history and admin tools", "4.1"],
              ["5 — Autosave", "Save on its own, save indicator", "5.1–5.3"],
              ["6 — Final checks", "Full staging click-through", "6.1"],
              ["7 — Click-check findings", "CAD times, permission pop-up, placeholders, dropdown space, ZIP lookup, schedule crew, unit narrative, validator, dropdown jump", "7.1–7.10"],
            ]}
          />
          <Text tone="secondary">Each stage is merged into submenu/neris-golive-cifpd and click-checked on cifpdil staging before the next starts.</Text>
        </Stack>
      )}
      {tab === "Findings" && <Findings />}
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
