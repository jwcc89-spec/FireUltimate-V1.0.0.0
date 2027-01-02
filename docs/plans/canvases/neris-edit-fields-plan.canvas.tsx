import {
  Callout, Card, CardBody, CardHeader, Code, Divider, H1, H2, H3,
  Pill, Row, Stack, Table, Text, useState,
} from "cursor/canvas";

interface Step {
  n: string;
  title: string;
  status: "Done" | "Next" | "Updated" | "New";
  problem: string;
  why: string;
  fix: string[];
  files: string[];
  mustNot: string[];
  checks: string[];
  who: string;
  done: string;
}

const steps: Step[] = [
  {
    n: "1", title: "Put the tested rules in place (nothing changes on screen)", status: "Done",
    problem: "Edit Fields only knows the fields in NERIS_FORM_FIELDS. Unit answers and Risk Reduction follow-up answers are not there, and the server throws away any layout key it does not know.",
    why: "Steps 2, 3 and 4 all use these rules. The rule code is already written and passed its tests against the real app code on January 1, 2027, so copy it. Do not rewrite it.",
    fix: [
      "Copy the four starter files from docs/plans/assets/neris-edit-fields/ and drop the .txt ending: nerisEditCatalog.ts.txt to src/nerisEditCatalog.ts; nerisEditCatalog.test.ts.txt to src/nerisEditCatalog.test.ts; nerisFieldLayout.mjs.txt to server/nerisFieldLayout.mjs; nerisFieldLayout.test.mjs.txt to server/nerisFieldLayout.test.mjs.",
      "src/api/nerisFieldLayout.ts: add to the NerisFieldLayout type  fieldButtons: Record<string, { mode: \"dropdown\" | \"buttons\"; codes: string[] }>;  and add  fieldButtons: {}  to emptyNerisFieldLayout().",
      "server/neris-proxy.mjs: delete NERIS_FIELD_ID_PATTERN, getDefaultNerisFieldLayout and normalizeNerisFieldLayout, and import normalizeNerisFieldLayout from ./nerisFieldLayout.mjs. Leave the GET and PUT /api/neris/field-layout routes as they are.",
      "src/App.tsx: delete the six RISK_REDUCTION_*_OPTIONS lists that now live in the catalogue and import them from ./nerisEditCatalog. Keep RISK_REDUCTION_SUPPRESSION_COVERAGE_OPTIONS where it is.",
      "src/pages/NerisReportFormPage.tsx: replace the body of the adminRequiredFieldIds memo with nerisAdminRequiredIds(fieldLayout, formValues, setupRequiredFieldIds), and the relaxedRequiredFieldIds memo with nerisRelaxedIds(fieldLayout). Remove imports that are no longer used.",
      "package.json: add src/nerisEditCatalog.test.ts and server/nerisFieldLayout.test.mjs to the test script, next to src/nerisDefaultTimes.test.ts.",
    ],
    files: ["src/nerisEditCatalog.ts (new)", "server/nerisFieldLayout.mjs (new)", "src/api/nerisFieldLayout.ts", "server/neris-proxy.mjs", "src/App.tsx", "src/pages/NerisReportFormPage.tsx", "package.json"],
    mustNot: [
      "Do not add unit fields or follow-up fields to NERIS_FORM_FIELDS in src/nerisMetadata.ts. Validation would look for them in the wrong place and every report would show them missing forever.",
      "Do not edit the starter tests to make them pass. If one fails, the wiring is wrong.",
    ],
    checks: ["node --import tsx/esm --test src/nerisEditCatalog.test.ts server/nerisFieldLayout.test.mjs src/nerisDefaultTimes.test.ts   (expect 23 passing)", "npm run lint && npm run build"],
    who: "Next agent.",
    done: "All 23 tests pass, lint and build pass, and the NERIS form looks the same as before.",
  },
  {
    n: "2", title: "Resources: real unit fields in Edit Fields", status: "Done",
    problem: "Edit Fields on Resources shows no usable fields. Required unit answers are fixed in validateResourceUnit, so an admin cannot change them.",
    why: "The operator approved required, hide and conditional rules for the real unit fields, with at least one unit always required.",
    fix: [
      "NerisEditFields.tsx lookups: replace every NERIS_FORM_SECTIONS / getNerisFieldsForSection lookup with findNerisEditField, allNerisEditFields and nerisEditFieldOptions. Offer a field as a condition when nerisEditFieldOptions(field).length > 0, not when it has optionsKey. Pass the saved condition key in keepIds so an old rule still shows.",
      "NerisFieldSettingsDialog and NerisEditFieldsList: take locked, conditional, recommended, canRequire and the grey tag from nerisEditPolicy(field). Locked fields cannot be hidden or unticked. When canRequire is false, show only Hide. Keep today's Hide, Required and relaxed save behavior for everything else.",
      "NerisWorkflowSettings.tsx: build FIELD_OPTIONS from allNerisEditFields(ids already used by saved workflows), without hide-only fields. fieldName and whenText use findNerisEditField. Saved workflows on resource_primary_* fields must keep their names and keep working.",
      "Resources in Edit Fields mode: copy the block that starts  currentSection.id === \"personOwner\" && editFieldsMode  . Title it Units, pass fields={NERIS_UNIT_FIELDS}, customPlacements={[]}, canAdd={false}. Show it even with no units. Add a hint: At least one unit is always required. These settings apply to every unit. Hide the normal unit cards and the personnel window in this mode.",
      "validateResourceUnit: replace the fixed checks for personnel, dispatch, enroute, on scene, canceled and clear with a loop over UNIT_FIELD_KEYS using isUnitFieldRequired(key, unitEntry, formValues, fieldLayout). Keep today's message wording for those six. Use countSelectedPersonnel for personnel. Skip unitType. Add errors for the unit ID and the optional fields when a rule requires them.",
      "Time order checks stay. Leave a hidden time out of timelineEntries. Skip the Canceled must equal Clear check when either one is hidden.",
      "Error keys: widen the field type of resourceUnitValidationErrorKey in src/App.tsx and its prop type to NerisUnitFieldKey. Two places use the same long pattern (search: resource_unit_validation_(.+)_ ): resolveFixJumpTarget and jumpToValidationIssue. Move it to one constant built from UNIT_FIELD_KEYS. Open the times editor only for time fields, and open the narrative or report writer area for those two.",
      "Unit card: hide a field in both the open card and the closed summary row when isNerisFieldShown(unitFieldId(key), formValues, fieldLayout) is false. Show the red or green required dot from isUnitFieldRequired, and show the error text. Give each input the id from resourceUnitValidationErrorKey so a jump can find it.",
      "With no units, the missing item reads: Resources - Add at least one unit, and its jump goes to neris-add-unit-select.",
      "Unit counts: a unit with every time unticked must turn green. Check unitMissingById and completeAndCollapseResourceUnit, which both use validateResourceUnit.",
    ],
    files: ["src/pages/neris/NerisEditFields.tsx", "src/pages/neris/NerisWorkflowSettings.tsx", "src/pages/NerisReportFormPage.tsx", "src/App.tsx (error-key type only)"],
    mustNot: [
      "Do not check a unit rule through adminRequiredFieldIds. One unit's answer would then require the field on every unit. Always call isUnitFieldRequired for that unit.",
      "Do not list resource_primary_*, resource_additional_units or resources_notes. The first two are copies of the unit cards and the notes field is not on screen.",
      "Hiding a field must not delete saved answers or change what is sent to NERIS.",
    ],
    checks: ["Starter tests still pass", "npm run lint && npm run build"],
    who: "Next agent.",
    done: "An admin can untick Personnel, hide Staged time, and require Unit Narrative only when Response Mode is Emergent, and each rule works separately on each unit. Unit ID cannot be hidden or unticked.",
  },
  {
    n: "3", title: "Risk Reduction: same controls, NERIS rules protected", status: "Done",
    problem: "Risk Reduction is drawn by its own block, so Edit Fields shows only the Department fields card.",
    why: "The operator approved the same controls here, but a field NERIS requires for the incident type must never be turned off.",
    fix: [
      "In Edit Fields mode, replace the Risk Reduction block with an Edit Fields list: fields={NERIS_RISK_FIELDS}, customPlacements={[]}, canAdd={false}. Keep the separate Department fields card below it.",
      "The five alarm and suppression questions (policy.conditional): Hide is allowed. Name the tick box Required on every incident type, and save it in requiredFields. Required-when is allowed. Never put these in relaxedRequiredFields. Dialog text: NERIS requires this for some incident types. On those it always shows and stays required, even if hidden here. In the list, show the Hidden tag next to the NERIS tag.",
      "Wrap each question and follow-up input in id={`neris-field-${id}`} so jumps work. Show it only when isNerisFieldShown(id, formValues, fieldLayout). Use the same required dot as the smoke alarm question, plus the error text.",
      "Replace the condition that starts  riskReductionCompletedValue === \"YES\" || protectionFieldRequired(  with riskProtectionOpen(validationValues, fieldLayout, adminRequiredFieldIds).",
      "Show Required Fields Only: the top block is now removed completely by  showRequiredOnly ? null  . Change that so each top question still shows when it is required. Each follow-up area shows when it holds a required follow-up, and then shows only the required ones.",
      "Follow-up answers: get the list once from riskDetailRequiredIds(validationValues, fieldLayout, adminRequiredFieldIds). In buildValidationSnapshot, add an error for each one that isRiskDetailFilled says is empty, using the same values that function checks. Count the same list in sectionProgress for riskReduction, and keep the tab visible in visibleNerisSections when the list is not empty.",
      "Labels and jumps: make allNerisFields also hold the catalogue fields that metadata lacks, so nerisFieldLabelById and nerisFieldSectionById know the follow-up fields. Issue labels must read like RISK REDUCTION - Smoke Alarm Type(s).",
    ],
    files: ["src/pages/NerisReportFormPage.tsx", "src/pages/neris/NerisEditFields.tsx"],
    mustNot: [
      "Do not list risk_reduction_referrals or riskReduction_notes. They are not on screen, so requiring one would block the report for good.",
      "Do not use allNerisFields for validation or counts. It is for labels and jumps only.",
      "Do not change isFieldConditionallyRequiredByNerisApi, isNerisFieldRequired or the support-aid exception.",
    ],
    checks: ["Starter tests still pass", "npm run lint && npm run build"],
    who: "Next agent.",
    done: "With Smoke alarm hidden, a medical call does not show it, and a structure fire shows it and requires it. Requiring Smoke Alarm Type(s) asks for it only after Smoke alarm is Yes.",
  },
  {
    n: "4", title: "Dropdown or buttons for NERIS pick lists", status: "Done",
    problem: "ePCR lets an admin show a pick list as a dropdown or as up to 4 buttons with Other. NERIS has no such setting.",
    why: "The operator approved the ePCR layout for NERIS. Crews then see the same style on both reports.",
    fix: [
      "Dialog: when canUseNerisButtons(field), add Answers shown as, with Standard, Dropdown only, and Up to 4 buttons + Other. Copy the wording and layout from src/pages/ems/EmsEditFields.tsx. Add an optional max to the NERIS OptionPicker, which disables unticked answers once 4 are chosen. Save in layout.fieldButtons[field.id]. Standard deletes the key. Buttons with no answers chosen shows an error and does not save.",
      "List tags: Dropdown, or for example 3 buttons.",
      "New file src/pages/neris/NerisChoiceField.tsx. Props: field, layout, value, options, disabled, inputId, onChange(next), and standard (the control drawn today). It calls nerisButtonLayout(field, layout, options). Null returns standard unchanged. Dropdown draws NerisFlatSingleOptionSelect or NerisFlatMultiOptionSelect. Buttons draws one row of buttons plus Other, and Other opens that same dropdown with only the rest answers.",
      "Buttons stay visible after a choice, like the NERIS Yes and No buttons today. A chosen answer that is not a button shows on the Other button. Clicking a chosen button again clears it. Multi-answer fields add and remove codes in the same comma-separated value.",
      "Old saved codes: pass the value through currentNerisValue before comparing. Labels: use nerisDropdownDisplayLabel for Other, as the dropdowns do now.",
      "Use it in the select and multiselect branches of renderNerisField, in the unit Response Mode and Transport Mode inputs, and for the Risk Reduction questions and type lists. In each place pass today's control as standard and today's change handler as onChange.",
      "Reuse the handlers so these rules still hold: at most two additional incident types, and Actions taken against No action.",
      "Use the existing classes ems-quick-row, ems-other-button, neris-single-choice-row and neris-single-choice-button. If a new style is truly needed, put it in src/pages/neris/nerisChoiceField.css.",
    ],
    files: ["src/pages/neris/NerisChoiceField.tsx (new)", "src/pages/neris/NerisEditFields.tsx", "src/pages/NerisReportFormPage.tsx"],
    mustNot: [
      "Do not edit src/App.css.",
      "Do not shorten codes to 40 characters as the ePCR server does. NERIS codes reach 73 characters. The starter server file already handles this.",
      "Do not offer the setting on aid fields, emerging hazard items, state fields or unit type. canUseNerisButtons already leaves them out.",
    ],
    checks: ["Starter tests still pass", "npm run lint && npm run build"],
    who: "Next agent.",
    done: "Location use can be set to 3 buttons + Other, a crew can pick a button or an Other answer, the saved code matches what the dropdown saves, and Standard brings back the old control.",
  },
  {
    n: "5", title: "Verify, put on staging, click-check, return to the sprint", status: "Next",
    problem: "The operator tests on staging, and B1 and B2 change the same files next.",
    why: "B1 and B2 should start from a finished, checked version.",
    fix: [
      "Run the full checks below. The only allowed failures are the 2 known local-Postgres tests.",
      "Commit, push NEMSIS/compliance, then merge to staging by the branch rule in ACTIVE_CONTEXT.",
      "Update this canvas, its repo copy, its README row and ACTIVE_CONTEXT. Next becomes sprint B1, then B2.",
      "Give the operator the click-check list from the Click-check tab.",
      "Tell the B2 agent: hidden NERIS fields already come back when required for the five Risk Reduction questions. B2 must move the rules in src/nerisEditCatalog.ts to the new rule format, not write a second copy.",
    ],
    files: ["docs/plans/canvases/neris-edit-fields-plan.canvas.tsx", "docs/plans/canvases/README.md", "agent-handoffs/branches/NEMSIS--compliance/ACTIVE_CONTEXT.md"],
    mustNot: ["Do not mark this plan Done until the operator's click-check passes.", "Do not edit the sprint canvas Updated line. Lane A owns it."],
    checks: ["cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree2 && npm run lint && npm run build && npm test"],
    who: "Next agent, then the operator for the click-check.",
    done: "Staging has the change and the operator's click-check passes.",
  },
];

const clickChecks = [
  "Wait for Render to finish, open https://kankakee.staging.fireultimate.app, and sign in as an admin.",
  "Open a medical NERIS report. Go to Resources and press Edit Fields. You should see one Units list with 14 fields.",
  "Open Responding Unit ID. Hide and Required should both be locked.",
  "Untick Required on Personnel and save. Hide Staged time and save. Set Unit Narrative to Required only when Unit Response Mode is Emergent, and save.",
  "Leave Edit Fields. Set one unit to Emergent and another to Non-emergent. Only the Emergent unit should ask for a narrative. Staged time should be gone, and Personnel should have no required dot.",
  "Remove all units on a test report and press Validate. It should say Add at least one unit, and clicking that should take you to the unit picker.",
  "Go to Risk Reduction and press Edit Fields. Hide the smoke alarm question. Require Smoke Alarm Type(s).",
  "On the medical report, the smoke alarm question should be gone. On a structure fire report it should show and be required.",
  "On the structure fire, answer Yes to smoke alarm. Smoke Alarm Type(s) should now be required. Turn on Show Required Fields Only and check that it still shows.",
  "In Location, edit Location use and choose Up to 4 buttons + Other with 3 answers. Pick a button, then pick an answer under Other, save, and reload. The answer should stay.",
  "Set Location use back to Standard. The old dropdown should return with the same answer.",
  "Put the Kankakee settings back the way you want them for the demo.",
];

const List = ({ items }: { items: string[] }) => (
  <Stack gap={6}>{items.map((item, index) => <Text key={item}>{index + 1}. {item}</Text>)}</Stack>
);

function StepCard({ s }: { s: Step }) {
  return (
    <Card>
      <CardHeader trailing={<Pill size="sm" active={s.status === "Next"}>{`Step ${s.n} · ${s.status}`}</Pill>}>{s.title}</CardHeader>
      <CardBody>
        <Stack gap={12}>
          <Text><Text as="span" weight="semibold">What is wrong: </Text>{s.problem}</Text>
          <Text><Text as="span" weight="semibold">Why it matters: </Text>{s.why}</Text>
          <H3>The fix, in order</H3>
          <List items={s.fix} />
          <H3>Must not</H3>
          <List items={s.mustNot} />
          <Divider />
          <Text tone="secondary">Files: {s.files.join(" · ")}</Text>
          <Stack gap={4}>
            <Text weight="semibold">Checks</Text>
            {s.checks.map((check) => <Code key={check}>{check}</Code>)}
          </Stack>
          <Text><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
          <Text><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

const tabs = ["Start here", "Steps", "Click-check", "Decisions", "Data safety", "Parked & future"] as const;
type Tab = (typeof tabs)[number];

export default function NerisEditFieldsPlan() {
  const [tab, setTab] = useState<Tab>("Start here");
  return (
    <Stack gap={18}>
      <Stack gap={6}>
        <H1>NERIS Edit Fields follow-up</H1>
        <Text tone="secondary">Updated January 1, 2027 (Chicago). Branch NEMSIS/compliance. Next: operator click-check, then sprint B1 and B2.</Text>
      </Stack>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>

      {tab === "Start here" && (
        <Stack gap={16}>
          <Callout tone="info" title="None of the three approved items is in the Sprint Plan">
            B1 and B2 change the same screens but do not include this work. Finish this plan first, then start B1.
          </Callout>
          <Table
            headers={["Approved item", "In the Sprint Plan?", "Closest sprint step", "Here"]}
            rows={[
              ["Resources: real unit fields, at least one unit required", "No", "B1 moves the Edit Fields screen; B2 changes the rule format", "Steps 1 and 2"],
              ["Risk Reduction: same controls, NERIS rules protected", "No", "B2 says a hidden field returns when NERIS requires it, but does not add these fields", "Steps 1 and 3"],
              ["Dropdown or buttons for NERIS pick lists", "No", "None. It is done for ePCR only (NEMSIS plan 12.1)", "Steps 1 and 4"],
            ]}
          />
          <H2>How to work</H2>
          <List items={[
            "Read ACTIVE_CONTEXT, then this plan. Merge origin/staging/staging-checks first. If there is a conflict, stop and name the files.",
            "Do the steps in order, one commit per step. Run that step's checks before you commit.",
            "Find code by searching for the names given here. NerisReportFormPage.tsx is about 10,000 lines and its line numbers move.",
            "With no saved layout, the form must behave exactly as it does today. The starter tests prove this for the rules. Keep it true on screen.",
            "If a step needs something this plan does not cover, stop and ask the operator.",
          ]} />
        </Stack>
      )}
      {tab === "Steps" && <Stack gap={16}>{steps.map((s) => <StepCard key={s.n} s={s} />)}</Stack>}
      {tab === "Click-check" && (
        <Stack gap={12}>
          <H2>Operator click-check on staging (after Step 5)</H2>
          <Text>No migration is needed. Kankakee has no NERIS entity ID, so do not test an export there.</Text>
          <List items={clickChecks} />
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={16}>
          <H2>Decided</H2>
          <Table
            headers={["Decision", "By"]}
            rows={[
              ["Resources shows the real unit fields. At least one unit stays required.", "Operator, January 1, 2027"],
              ["Risk Reduction gets the same controls. A NERIS API required field cannot be turned off for that incident type.", "Operator, January 1, 2027"],
              ["NERIS pick lists get the ePCR dropdown or buttons setting.", "Operator, January 1, 2027"],
            ]}
          />
          <H2>Planned this way unless the operator says otherwise</H2>
          <Table
            headers={["Choice", "Reason"]}
            rows={[
              ["Unit times and Personnel stay required by default, and an admin may untick them.", "NERIS API 1.6.0 does not require them. They are our form's defaults."],
              ["Unit ID is the only locked unit field.", "A unit without an ID is not a usable unit."],
              ["Unit Type can be hidden but not required.", "It is filled from Department Apparatus, so a crew could not fix it on the report."],
              ["One set of unit rules applies to every unit.", "Conditions are still checked separately on each unit."],
              ["Buttons stay visible after a choice.", "NERIS Yes and No buttons already work this way."],
            ]}
          />
          <H2>Still open</H2>
          <Table
            headers={["Question", "Who"]}
            rows={[["Per-unit Staged time is saved as stagedTime, but the NERIS export reads stagingTime, so it is not sent. Fix it? This changes what is sent to NERIS.", "Operator"]]}
          />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Stack gap={12}>
          <H2>Data safety</H2>
          <List items={[
            "No Prisma schema, migration, sign-in or permission change. The layout stays in DepartmentDetails.payloadJson.nerisFieldLayout for that department only.",
            "Saving still needs the neris.settings permission. Do not touch the routes' permission checks.",
            "No change to the NERIS export or to NerisDraft. Hiding a field never deletes an answer.",
            "Old saved layouts must still load. fieldButtons is simply empty for them.",
            "No secrets in payloadJson. All times stay 24-hour. The demo tenant stays. Leave main alone.",
            "Undo: revert the step's commit. An older server drops fieldButtons the next time the layout is saved, and nothing else is lost.",
          ]} />
        </Stack>
      )}
      {tab === "Parked & future" && (
        <Stack gap={12}>
          <H2>Do not build here</H2>
          <Table
            headers={["Item", "Waits for"]}
            rows={[
              ["Sending Fire, Exposures and Rescues/Casualties to NERIS", "The sprint plan update"],
              ["NERIS 1.6 list", "The sprint plan update"],
              ["Staged time export fix", "Operator OK (see Decisions)"],
              ["NERIS Settings page and Configure Table", "Sprint B1"],
              ["Rules with several conditions", "Sprint B2"],
            ]}
          />
        </Stack>
      )}
    </Stack>
  );
}
