import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2, H3,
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
  files?: string;
  checks?: string;
  gate?: string;
}

interface StageDef { id: string; name: string; summary: string; steps: Step[] }

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-V1.0.0.0 && npm run lint && npm run build && npm test";
const NOTES = "docs/meetings/2026-12-17-firstdue-demo-notes.md";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: `From the FirstDue meeting (${NOTES}, Part 1 bullet 4, Part 2 bullets 1, 13, 15). There is no AI code in the app today.`,
    steps: [
      { n: "0.1", title: "Record the FirstDue notes and open this plan", status: "Done",
        problem: "AI ideas from the meeting had no plan.",
        why: "They send report text, which can include patient data, to an outside vendor, so they need their own safety rules.",
        fix: "This canvas, created December 20, 2026.",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None." },
      { n: "0.2", title: "Vendor, BAA, and cost (Shared foundations 9.1)", status: "Updated",
        problem: "No AI vendor is chosen and no BAA exists.",
        why: "Nothing with patient data can be sent without a Business Associate Agreement and zero data retention (HIPAA, NEMSIS plan Stage 9). AI is later in the build, not needed up front.",
        fix: "Keep the vendor comparison on Shared foundations 9.1. When AI work starts, the operator reviews that table, picks a vendor, signs the BAA, and sets a price per department. Agent estimates cost per report from a few sample narratives (made-up data). Recheck each vendor page before signing.",
        who: "Operator, later.",
        done: "Vendor and BAA recorded on Shared foundations 9.1.",
        gate: "None. Not a blocker for earlier plans." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Voice narrative that fills report fields",
    summary: "Speak the narrative; get a professional narrative and suggested NERIS and EMS field values.",
    steps: [
      { n: "1.1", title: "Dictate and get a professional narrative (P1-4, P2-1)", status: "New",
        problem: "Narratives are typed by hand.",
        why: "From the notes: you talk as if writing the narrative; it transcribes and writes a professional narrative from what you said.",
        fix: "A microphone button on the NERIS and EMS narrative fields (desktop and phone). Audio goes to the server, is transcribed, and a cleaned narrative is drafted. The writer sees the draft beside the transcript and must accept or edit it before it is saved. Audio is not kept after transcription unless the department chooses to.",
        who: "Agent after Shared foundations 9.2; operator click-check with made-up calls.",
        done: "A dictated made-up call produces a draft narrative that the writer accepts into the report.",
        files: "src/pages/NerisReportFormPage.tsx, src/pages/ems/ narrative field, new server/ai/ routes.",
        checks: `${VERIFY}. No AI key in the browser bundle.`,
        gate: "Depends on Shared foundations 9.1 and 9.2, and the AI menu switch (Stage 4)." },
      { n: "1.2", title: "Suggest NERIS and EMS field values from the narrative (P1-4, P2-1)", status: "New",
        problem: "Facts in the narrative (times, actions taken, vitals, medications) are entered again in fields.",
        why: "From the notes: the AI takes what you said and prepopulates the applicable fields in NERIS and the EMS report.",
        fix: "The server asks the AI for values only for a fixed list of fields, with the allowed values for each (NERIS pick lists, NEMSIS codes). Suggestions show as a reviewable list, like the phone plan Sync screen: accept all, or accept and reject one by one. Never fills a field a person already set. Never locks or submits a report.",
        who: "Agent; operator click-check.",
        done: "A made-up narrative mentioning 'primary search all clear' and 'albuterol 2.5 mg' proposes those values, and nothing changes until accepted.",
        files: "server/ai/, src/nerisMetadata.ts (allowed values), src/ems/emsForm.ts.",
        checks: `${VERIFY}. Unit tests that suggestions outside the allowed values are dropped.`,
        gate: "Depends on 1.1. NERIS 1.5 lists from backlog plan 7.2 if done." },
    ],
  },
  {
    id: "2", name: "Stage 2 — AI pre-review for QM",
    summary: "When a chart is locked, an AI compares it with the selected protocol and shows findings to the QM reviewer (P2-13, P2-15).",
    steps: [
      { n: "2.1", title: "Load the protocols", status: "New",
        problem: "Protocols are a chart field (eProtocols) but their content is not in the system.",
        why: "From the notes: FirstDue has all protocols loaded, and the QA is based on the protocol selected.",
        fix: "Department uploads its protocols (Region VII Standing Medical Orders first) as structured sections: protocol name, expected assessments, medications with doses, procedures, and time targets. Admin reviews the structured version before use.",
        who: "Operator supplies protocols; agent structures them; operator approves.",
        done: "Chest Pain protocol shows its expected steps in EMS Settings.",
        files: "EMS Settings, server/modules/ems.mjs (settings storage).",
        checks: `${VERIFY}.`,
        gate: "Protocol source and permission to load it." },
      { n: "2.2", title: "Pre-review on lock, shown in the QM review screen (P2-13)", status: "New",
        problem: "QM reviewers start from a blank page.",
        why: "From the notes: the AI pre-review assists the person doing QM; the documentation reviewer sees it too.",
        fix: "On lock, a background job sends the chart (minimum needed fields) and the protocol to the AI and saves findings: missing steps, dose mismatches, time gaps. The QM review screen (NEMSIS plan Stage 13) shows the findings in a side panel marked 'AI suggestion'. The reviewer decides; the AI never changes the chart or the review status.",
        who: "Agent; operator click-check.",
        done: "Locking a made-up chest pain chart without a 12-lead shows that finding in the QM panel.",
        files: "server/ai/, server/modules/emsQm.mjs, src/pages/ems/QmPages.tsx.",
        checks: `${VERIFY}.`,
        gate: "Depends on 2.1, Shared foundations 8.1 and 9.2." },
      { n: "2.3", title: "AI score on the score card (P2-15)", status: "New",
        problem: "Scores come only from human reviewers (NEMSIS plan 16.2).",
        why: "From the notes: the AI gives a score based on how well the protocol was followed and times.",
        fix: "The pre-review also returns a score with its reasons. It shows beside the reviewer's score, labeled AI, on the member's score card and in Analytics 6.1. Reviewers can mark an AI score wrong, which is logged.",
        who: "Agent.",
        done: "A member's score card shows reviewer and AI scores for the same chart.",
        files: "server/ai/, score card from NEMSIS 16.2.",
        checks: `${VERIFY}.`,
        gate: "Depends on 2.2 and NEMSIS plan 16.2." },
    ],
  },
];

const decided = [
  ["2026-12-20", "Scope", "Voice narrative that also fills NERIS and EMS fields, and AI pre-review for QM with a score."],
  ["2026-12-20", "Safety", "The AI suggests; people accept. It never saves, locks, submits, or changes a review status by itself."],
];

const stillOpen = [
  ["Vendor (before 1.1, later)", "Review the comparison on Shared foundations 9.1, then pick a vendor, sign the BAA, and set the price to departments."],
  ["Audio keep (before 1.1)", "Delete audio right after transcription (suggested), or keep it with the report?"],
  ["Which fields (before 1.2)", "Start with times, actions taken, vitals, medications, and procedures?"],
  ["Protocols (before 2.1)", "Region VII SMOs as the first protocol set? Who approves the structured version?"],
];

const dependsOn = [
  ["Shared foundations Stage 9", "Vendor, BAA, server AI helper"],
  ["Shared foundations Stage 8", "Background job for pre-review on lock"],
  ["Shared foundations Stage 4", "AI menu switch"],
  ["NEMSIS plan Stages 13 and 16", "QM review screen and score card"],
];

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <Text size="small" tone="secondary"><Text as="span" weight="semibold">{label}: </Text>{value}</Text>;
}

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
          <Line label="Files to touch" value={s.files} />
          <Line label="Checks" value={s.checks} />
          <Line label="Gate" value={s.gate} />
          <Row gap={16} wrap>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Who: </Text>{s.who}</Text>
            <Text size="small" tone="secondary"><Text as="span" weight="semibold">Done when: </Text>{s.done}</Text>
          </Row>
        </Stack>
      </CardBody>
    </Card>
  );
}

export default function Plan() {
  const theme = useHostTheme();
  const tabs = ["Start here", ...stages.map((s) => `Stage ${s.id}`), "Decisions", "Data safety", "Parked & future"];
  const [tab, setTab] = useState<string>("Start here");
  const st = stages.find((s) => `Stage ${s.id}` === tab);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): screenshot only (static mock page in B5) · Earlier: December 21, 2026 (Chicago) · AI vendor review parked until later · Branch feature/demo-modules (planning) · Planning only · Next is Stage 0.2 when AI work starts</Text>
        <H1>Fire Ultimate — AI assistant plan</H1>
      </Stack>
      <Callout tone="warning" title="Later: Stage 0.2 (operator)">
        AI is not needed up front. The vendor comparison lives on Shared foundations 9.1. No patient data goes to any AI service until a vendor signs a BAA with zero data retention. Testing before that uses made-up calls only.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>Two features: speak a narrative and get a professional draft plus suggested NERIS and EMS field values; and an AI pre-review of locked charts against the selected protocol, with a score.</Text>
          <Text size="small" tone="secondary">Source: {NOTES} (Part 1 bullet 4; Part 2 bullets 1, 13, 15).</Text>
          <H3>Needs these first</H3>
          <Table headers={["Plan and step", "Why"]} rows={dependsOn} striped />
        </Stack>
      )}
      {st && (
        <Stack gap={10}>
          <H2>{st.name}</H2>
          <Text tone="secondary">{st.summary}</Text>
          {st.steps.map((s) => <StepCard key={s.n} s={s} />)}
        </Stack>
      )}
      {tab === "Decisions" && (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Date", "Topic", "Decision"]} rows={decided} striped />
          <H2>Still open</H2>
          <Table headers={["Topic", "Question"]} rows={stillOpen} striped />
        </Stack>
      )}
      {tab === "Data safety" && (
        <Table
          headers={["Rule", "What it means"]}
          rows={[
            ["BAA first", "No patient data to any AI vendor without a signed BAA and zero retention."],
            ["Server only", "The AI key lives in Render env. The browser never calls the vendor."],
            ["Minimum data", "Send only the fields needed. No patient names in pre-review requests where avoidable."],
            ["People decide", "Suggestions are proposals; a person accepts each change."],
            ["Logging", "Each AI call is logged (tenant, user, feature, time) without storing report text in the log."],
            ["Tenant isolation", "Requests, results, and protocols belong to one department."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["AI on inspections and pre-plans", "Not in the notes; same helper could draft inspection letters later."],
            ["Year-end awards from scores", "Analytics parked item."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
