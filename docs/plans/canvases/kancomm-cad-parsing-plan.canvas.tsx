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
    id: "A",
    name: "Stage A — Lock the KANCOMM format from real samples",
    summary:
      "Turn the three Dec 7, 2026 emails for call 2026-00007418 into a fixed understanding and test fixtures before any rule code ships.",
    steps: [
      {
        n: "A1",
        title: "Normalize the three sample emails into plain-text fixtures",
        status: "Next",
        problem:
          "Dispatch sent three HTML emails for one call at the same second. Two jam city and place name together (KankakeeEDISON SCHOOL) and jam time into the bracket. One has spaces (Kankakee  EDISON SCHOOL and a space before the bracket) and a larger font.",
        why:
          "The parser must accept both the clean and jammed shapes so ~5% variance and duplicate R&R fan-out do not create bad incidents.",
        fix:
          "Add synthetic KANCOMM fixtures under src/cadDispatch/ (no real PII beyond this already-shared sample). Fixture set must include: jammed body, spaced body, and a third identical-content duplicate with a different Message-ID. Document the decoded lines in this plan.",
        who: "Agent",
        done:
          "Fixtures exist and unit tests can load jammed + spaced bodies without touching live mail.",
      },
      {
        n: "A2",
        title: "Write the exact field map for this email shape",
        status: "New",
        problem:
          "KANCOMM is not semicolon-section mail like Crescent. One short HTML body must fill several incident fields.",
        why:
          "Wrong mapping creates unusable drafts or breaks merge later.",
        fix:
          "Implement extractors for: dispatch number 2026-00007418; incident number 26-0007418 (YY + 7 digits from the CAD number); type ALARM:FIRE; address 1991 E MAPLE ST, Kankakee; place/occupancy EDISON SCHOOL; call time 12/7/2026 04:12:32 stored 24-hour; call sign KB211 as assigned unit when it matches Department Apparatus. Leave initial dispatch code blank until a second code appears in real mail.",
        who: "Agent with operator confirm on open items",
        done:
          "A preview of the sample fills the agreed fields; open items are listed under Decisions.",
      },
    ],
  },
  {
    id: "B",
    name: "Stage B — Profile switch: ICOMM vs KANCOMM (no Crescent behavior change)",
    summary:
      "Department admins pick a dispatch-center profile. Crescent stays on ICOMM. Kankakee uses KANCOMM. No Prisma schema change in this plan unless the operator later asks for a DB catalog.",
    steps: [
      {
        n: "B1",
        title: "Add selectable ICOMM and KANCOMM presets in Dispatch Parsing Settings",
        status: "New",
        problem:
          "Rule packs today are ICOMM-oriented. Other centers need manual rewrites.",
        why:
          "Operator wants Admin to click ICOMM or KANCOMM and get the right rules without editing JSON.",
        fix:
          "Extend src/cadDispatch/rulePresets.ts with KANCOMM message + incident packs. Wire profile selection in Message Parsing and Incident Parsing panels. Persist the chosen profile id in existing CadParsingSettings JSON fields (or an existing settings key) — no migration. Applying ICOMM must leave Crescent's current saved rules/behavior unchanged when that tenant already uses ICOMM.",
        who: "Agent",
        done:
          "Admin can select ICOMM or KANCOMM per tenant; switching profiles does not rewrite another tenant; Crescent path unchanged in regression tests.",
      },
      {
        n: "B2",
        title: "KANCOMM tolerant parser (jammed and spaced variants)",
        status: "New",
        problem:
          "Current engines expect labeled/semicolon shapes. KANCOMM is two short lines with optional missing spaces.",
        why:
          "Without tolerance, jammed city+place or jammed time+[cad] fails create/update.",
        fix:
          "Add KANCOMM extract logic in src/cadDispatch/ (client) and mirror in server/cadDispatchRuleEngine.mjs. Prefer regex that accepts optional spaces around city/place and before [. Do not change ICOMM regex packs.",
        who: "Agent",
        done:
          "Both jammed and spaced fixtures parse to the same field values.",
      },
    ],
  },
  {
    id: "C",
    name: "Stage C — One call, many emails (create vs update)",
    summary:
      "Three R&R emails for the same dispatch number must become one Draft incident. Later mail with the same number may update notes, units, and times freely.",
    steps: [
      {
        n: "C1",
        title: "Merge key = CAD dispatch number; incident number = YY-#######",
        status: "New",
        problem:
          "Kankakee uses the CAD number as identity, but displays incident number as YY-(7 digits), e.g. 2026-00007418 → 26-0007418.",
        why:
          "Duplicates and updates must attach to one row; responders see the department number format.",
        fix:
          "On create: set dispatchNumber to 2026-00007418 and incidentNumber to 26-0007418 using the agreed transform. On match: find by dispatchNumber (tenant-scoped). Do not invent a second Crescent-style annual counter for Kankakee.",
        who: "Agent",
        done:
          "First email creates one Draft; second and third emails with the same dispatch number update that Draft and do not create siblings.",
      },
      {
        n: "C2",
        title: "Update path: allow notes, units, and times to change",
        status: "New",
        problem:
          "Backlog Stage 2.1 asked for split create vs update behavior. Operator said if the call number matches, updates may change notes/units/times and nothing must stay locked.",
        why:
          "Duplicate R&R mail and future updates must refresh the live Draft without blocking on field locks.",
        fix:
          "For KANCOMM profile: enable create + update. On update, overwrite mapped fields when the new email provides values; append or replace dispatch notes per existing append rules already used for CAD. Keep Crescent/ICOMM create-update switches and field behavior as they are today.",
        who: "Agent",
        done:
          "Tests show 3 identical-content emails → 1 incident; a changed unit/time on a later fixture updates the same row.",
      },
    ],
  },
  {
    id: "D",
    name: "Stage D — Verification, staging test, handoff",
    summary:
      "Prove ICOMM still works, KANCOMM works on staging for the kankakee tenant, and give click-by-click operator steps.",
    steps: [
      {
        n: "D1",
        title: "Regression fixtures for ICOMM + KANCOMM preview and ingest",
        status: "New",
        problem:
          "Preview and ingest can drift; Crescent must not change.",
        why:
          "Cross-center parsing is high risk without deterministic tests.",
        fix:
          "Extend src/cadDispatch/*.test.ts and server ingest tests. Cover jammed/spaced KANCOMM, duplicate Message-IDs same dispatch number, and existing ICOMM fixtures unchanged.",
        who: "Agent",
        done:
          "npm test passes for CAD suites; npm run lint and npm run build pass on the branch.",
      },
      {
        n: "D2",
        title: "Staging click-by-click checklist for Kankakee",
        status: "New",
        problem:
          "Operator needs to test on staging without guessing.",
        why:
          "Go-live confidence and allowlist/profile setup are operator steps.",
        fix:
          "Publish numbered steps in the PR and chat: sign in on kankakee staging host, open Dispatch Parsing Settings, select KANCOMM, allow @kankakeecountyil.gov, turn create+update on, replay or wait for sample mail, confirm one incident with mapped fields. Explicit: do not change Crescent ICOMM settings.",
        who: "Agent writes; operator runs",
        done:
          "Checklist exists with exact URLs/clicks; operator can mark pass/fail.",
      },
    ],
  },
];

const decided = [
  ["Branch", "cursor/kancomm-cad-b8ef built from submenu/neris-golive-cifpd (cloud branch suffix required)."],
  ["Parent backlog", "Implements backlog-integration Stage 2 (BI-2.1–BI-2.4) for KANCOMM without changing Crescent."],
  ["Dispatch number", "2026-00007418 from [CAD callsign] is the merge key and dispatch number."],
  ["Incident number", "Same call shown as 26-0007418 (YY-(7 digits)); not a Crescent-style local counter."],
  ["KB211", "Kankakee call sign → assigned units when it matches Department Apparatus."],
  ["ALARM:FIRE", "Incident type. Second/other incident code not present in these samples — leave blank for now."],
  ["Address", "1991 E MAPLE ST, Kankakee"],
  ["Place / occupancy", "EDISON SCHOOL (additional address / place / occupancy)."],
  ["Call time", "12/7/2026 04:12:32 → store/display 24-hour."],
  ["Email shape", "Only known shape is Automatic R&R Notification HTML (two short lines)."],
  ["Multi-email", "Dispatch may send multiple emails per call; same dispatch number = one incident."],
  ["Updates", "If call number matches, notes/units/times may change; nothing must stay locked."],
  ["Create policy", "Create for all ALARM / incident types."],
  ["Allowlist", "Whole @kankakeecountyil.gov"],
  ["Admin UX", "Profile buttons/choices: ICOMM (Crescent and other ICOMM depts) vs KANCOMM (this format)."],
  ["Schema", "No Prisma/migration in v1 — presets in code + existing settings JSON. DB catalog later if asked."],
  ["Crescent", "Must not change behavior or require reconfiguration."],
  ["Sample variance", "Same call produced jammed and spaced HTML; parser must accept both."],
];

const stillOpen = [
  [
    "Place / occupancy storage",
    "There is no dedicated CAD occupancy field today. Prefer: put EDISON SCHOOL in dispatchNotes (or Incident Information) until a schema-approved field exists — confirm which.",
  ],
  [
    "Second incident code",
    "Operator expects another incident code besides ALARM:FIRE. It is not in these three emails. Confirm it arrives later, lives in Subject only, or wait for a sample that has it.",
  ],
  [
    "Incident number transform",
    "Confirm 2026-00007418 → 26-0007418 is always: take YY from year, then the last 7 digits of the numeric group (drop the extra leading 0).",
  ],
  [
    "KB211 when not in Apparatus",
    "If call sign is not on Department Apparatus, leave units blank (current CAD rule) or still save the text in notes?",
  ],
  [
    "Staging host",
    "Confirm the kankakee staging hostname to use for the click-by-click checklist (e.g. kankakee.staging.fireultimate.app).",
  ],
];

const touchpoints = [
  ["Presets / profiles", "src/cadDispatch/rulePresets.ts, new kancommFixtures.ts", "ICOMM vs KANCOMM packs and samples"],
  ["Parser", "src/cadDispatch/ruleEngine.ts, server/cadDispatchRuleEngine.mjs", "Tolerant KANCOMM extract; keep ICOMM packs intact"],
  ["Field map / preview", "src/cadDispatch/incidentLabelMap.ts, incidentMappingPreview.ts", "Preview parity with ingest"],
  ["Admin UI", "src/pages/DispatchParsingIncidentPanel.tsx, DispatchParsingMessagePanel.tsx", "ICOMM / KANCOMM profile control"],
  ["Ingest merge", "server/neris-proxy.mjs (CAD ingest / incident automation)", "Create once; update on same dispatch number"],
  ["Allowlist", "Existing /api/cad/allowlist + Allowed Senders UI", "Operator adds @kankakeecountyil.gov on staging"],
  ["Tests", "src/cadDispatch/*.test.ts, server CAD tests", "ICOMM regression + KANCOMM jammed/spaced/dedupe"],
];

const testStepsPreview = [
  ["1", "Sign in on the Kankakee staging host (confirm host in Still open)."],
  ["2", "Admin Functions → Dispatch Parsing Settings → Allowed Senders → allow *@kankakeecountyil.gov (or domain pattern supported)."],
  ["3", "Incident Parsing → choose profile KANCOMM → Save."],
  ["4", "Turn Enable Incident Creation and Enable Incident Update on → Save."],
  ["5", "Raw Email → open the three Dec 7 samples (or wait for a new live R&R)."],
  ["6", "Confirm one Draft incident: dispatch 2026-00007418, incident 26-0007418, type ALARM:FIRE, address 1991 E MAPLE ST, Kankakee, place text present, time 04:12:32, unit KB211 if in Apparatus."],
  ["7", "On Crescent staging/production tenant: confirm ICOMM settings and a known Crescent sample still preview/create as before."],
];

function StepCard({ s }: { s: Step }) {
  return (
    <Card>
      <CardHeader
        trailing={
          s.status ? (
            <Pill active={s.status === "Next"}>{s.status}</Pill>
          ) : null
        }
      >
        {s.n}. {s.title}
      </CardHeader>
      <CardBody>
        <Stack gap={8}>
          <Text size="small">
            <Text as="span" weight="semibold">
              Problem:{" "}
            </Text>
            {s.problem}
          </Text>
          <Text size="small">
            <Text as="span" weight="semibold">
              Why:{" "}
            </Text>
            {s.why}
          </Text>
          <Text size="small">
            <Text as="span" weight="semibold">
              Fix:{" "}
            </Text>
            {s.fix}
          </Text>
          <Text size="small" tone="secondary">
            <Text as="span" weight="semibold">
              Who:{" "}
            </Text>
            {s.who}
          </Text>
          <Text size="small" tone="secondary">
            <Text as="span" weight="semibold">
              Done when:{" "}
            </Text>
            {s.done}
          </Text>
        </Stack>
      </CardBody>
    </Card>
  );
}

function StartHere() {
  return (
    <Stack gap={14}>
      <Callout tone="info" title="What this plan is">
        Implementation plan for KANCOMM CAD parsing on branch cursor/kancomm-cad-b8ef, based on operator answers Dec 7, 2026 and three real R&R emails for one fire alarm at 1991 E Maple St.
      </Callout>
      <Callout tone="warning" title="Hard constraints">
        Do not change Crescent/ICOMM behavior. No Prisma schema or auth changes unless the operator explicitly approves. Tenant isolation on every read/write. Times are 24-hour.
      </Callout>
      <Table
        headers={["Stage", "Focus", "Risk if skipped"]}
        rows={[
          ["A", "Fixtures + field map from real samples", "Guessing the format; wrong merge key"],
          ["B", "ICOMM/KANCOMM profile + tolerant parser", "Admins stuck in JSON; jammed mail fails"],
          ["C", "One incident per dispatch number; updates allowed", "Three emails → three incidents"],
          ["D", "Tests + staging click-by-click", "Silent Crescent break; no operator proof"],
        ]}
        striped
      />
      <H2>Decoded sample (same call, two HTML shapes)</H2>
      <Text size="small" tone="secondary">
        Subject: Automatic R&R Notification: ALARM:FIRE · From: sheriffmsg@kankakeecountyil.gov
      </Text>
      <Table
        headers={["Variant", "Plain body"]}
        rows={[
          [
            "Jammed (2 of 3 emails)",
            "ALARM:FIRE 1991 E MAPLE ST, KankakeeEDISON SCHOOL / 12/7/2026 04:12:32[2026-00007418 KB211],",
          ],
          [
            "Spaced (1 of 3 emails)",
            "ALARM:FIRE 1991 E MAPLE ST, Kankakee  EDISON SCHOOL  / 12/7/2026 04:12:32 [2026-00007418 KB211],",
          ],
        ]}
        striped
      />
    </Stack>
  );
}

function Decisions() {
  return (
    <Stack gap={12}>
      <H2>Decided</H2>
      <Table headers={["Topic", "Decision"]} rows={decided} striped />
      <H2>Still open (answer before or during Stage A2)</H2>
      <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
    </Stack>
  );
}

function Safety() {
  return (
    <Stack gap={12}>
      <H2>Data safety</H2>
      <Table
        headers={["Rule", "Note"]}
        rows={[
          ["Tenant isolation", "Kankakee settings and incidents never leak to Crescent or demo."],
          ["Crescent freeze", "No edits to ICOMM packs that change matching; add KANCOMM beside them."],
          ["Schema", "Presets in code only for v1. Schema catalog needs explicit yes."],
          ["Secrets", "No secrets in payloadJson or rule JSON."],
          ["Demo tenant", "Do not auto-reset demo."],
          ["Verification", "After each batch: npm run lint; npm run build; targeted CAD tests."],
        ]}
        striped
      />
    </Stack>
  );
}

function NowVsLater() {
  return (
    <Stack gap={12}>
      <H2>Now vs Later</H2>
      <Table
        headers={["Now", "Later"]}
        rows={[
          ["KANCOMM profile + tolerant parse + dedupe merge", "DB-backed shared rule catalog (Batch K full)"],
          ["Place/occupancy in an existing field", "Dedicated occupancy column (needs schema approval)"],
          ["Create for all types; allowlist domain", "Special skip lists if Kankakee later wants them"],
          ["ICOMM regression lock", "Other CAD vendors beyond ICOMM/KANCOMM"],
          ["Staging proof on kankakee host", "Production Worker cutover"],
        ]}
        striped
      />
    </Stack>
  );
}

function Touchpoints() {
  return (
    <Stack gap={12}>
      <H2>Code touchpoints</H2>
      <Table headers={["Area", "Files", "Why"]} rows={touchpoints} striped />
    </Stack>
  );
}

function TestPreview() {
  return (
    <Stack gap={12}>
      <H2>Click-by-click preview (final text ships in PR when code is ready)</H2>
      <Table headers={["Step", "Action"]} rows={testStepsPreview} striped />
      <Callout tone="info" title="Agent staffing recommendation">
        Prefer one continuous agent on this branch for Stages A–D so parser, UI profile, and ingest merge stay in sync. Use a strong coding model (Claude Opus or GPT high). Only split if needed: Agent 1 fixtures+parser+tests, Agent 2 UI profile wiring — but merge and re-run the full CAD test suite before PR. Do not parallelize ingest merge and parser on separate branches.
      </Callout>
    </Stack>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = [
    "Start here",
    "Stage A",
    "Stage B",
    "Stage C",
    "Stage D",
    "Code touchpoints",
    "Decisions",
    "Data safety",
    "Now vs Later",
    "Test + agents",
  ] as const;
  type Tab = (typeof tabs)[number];
  const [tab, setTab] = useState<Tab>("Start here");
  const stageFor: Record<string, string> = {
    "Stage A": "A",
    "Stage B": "B",
    "Stage C": "C",
    "Stage D": "D",
  };
  const stage = stages.find((s) => s.id === stageFor[tab]);

  return (
    <Stack
      gap={18}
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "28px 24px 64px",
        background: theme.bg.editor,
      }}
    >
      <Stack gap={6}>
        <Text size="small" tone="tertiary">
          Updated Dec 7, 2026 — KANCOMM plan from operator answers; branch cursor/kancomm-cad-b8ef
        </Text>
        <H1>Fire Ultimate — KANCOMM CAD parsing plan</H1>
      </Stack>

      <Row gap={6} wrap>
        {tabs.map((t) => (
          <Pill key={t} active={t === tab} onClick={() => setTab(t)}>
            {t}
          </Pill>
        ))}
      </Row>
      <Divider />

      {tab === "Start here" && <StartHere />}
      {stage ? (
        <Stack gap={10}>
          <H2>{stage.name}</H2>
          <Text tone="secondary">{stage.summary}</Text>
          {stage.steps.map((s) => (
            <StepCard key={s.n} s={s} />
          ))}
        </Stack>
      ) : null}
      {tab === "Code touchpoints" && <Touchpoints />}
      {tab === "Decisions" && <Decisions />}
      {tab === "Data safety" && <Safety />}
      {tab === "Now vs Later" && <NowVsLater />}
      {tab === "Test + agents" && <TestPreview />}
    </Stack>
  );
}
