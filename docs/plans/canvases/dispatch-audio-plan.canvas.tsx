import {
  Callout, Card, CardBody, CardHeader, Divider, H1, H2,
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

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 && npm run lint && npm run build && npm test";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: "IaR-style dispatch audio: 30-second clips of each toned dispatch, a list, replay, and tone-match alerts, as a backup when paging fails. CAD email still creates the incident.",
    steps: [
      { n: "0.1", title: "Open the dispatch audio plan", status: "Done",
        problem: "Departments that miss a page have no in-app way to hear the last dispatch.",
        why: "Audio is a backup paging path, separate from CAD email.",
        fix: "This canvas.",
        who: "Agent.",
        done: "Plan exists.",
        gate: "None." },
      { n: "0.2", title: "Scanner, listeners, retention, recorder approach", status: "Done",
        problem: "Hardware, listeners, retention, and licensing were unknown.",
        why: "The recorder design depends on them.",
        fix: "Answered December 16–17: one paging-frequency scanner, anyone in the department listens, 90-day keep, 30-second clips, superadmin tones, mutual-aid sharing. December 17 evening: Fire Ultimate builds its own Pi recorder; version 1 is clips only.",
        who: "Operator answered; agent recorded.",
        done: "Done December 17, 2026 evening.",
        gate: "None." },
      { n: "0.3", title: "Station hardware questions", status: "Next",
        problem: "How the recorder gets audio and internet at Crescent is not decided.",
        why: "Stage 1.1 cannot be tested without a real audio source.",
        fix: "Operator answers the Still open table.",
        who: "Operator.",
        done: "Audio source, Pi ownership, and network are written down.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — Recorder, upload, storage, tone setup",
    summary: "Our own Raspberry Pi program detects the department's tones, records 30 seconds, and uploads the clip. Clips are stored per tenant and deleted after 90 days. Fire Ultimate HQ sets the tones.",
    steps: [
      { n: "1.1", title: "Fire Ultimate Pi recorder program", status: "New",
        problem: "Crescent's Pi runs IaR's closed image with TwoToneDetect, which is noncommercial-only without IaR. We cannot ship either.",
        why: "Decided 2026-12-17 evening: build our own recorder.",
        fix: "1) A small program (Python suggested) in a new repo folder, for example recorder/, written from scratch. No TwoToneDetect or IaR code. 2) Reads scanner audio from a USB sound card. 3) Detects two-tone (A then B) and long-tone patterns using FFT peak detection against the tone list it downloads from the server (1.4). 4) On a match, saves 30 seconds starting at the tone as a compressed file (for example Opus or MP3, mono). 5) Uploads with the device key (1.2) and the matched tone id. 6) Retries uploads when offline; keeps at most a day of unsent clips. 7) Runs as a systemd service that restarts on failure. 8) Any third-party library must have a license that allows commercial use (MIT, BSD, Apache); list each one on the Decisions tab.",
        who: "Agent writes the program; operator installs it on a test Pi.",
        done: "Playing a recorded tone sample into the Pi produces a 30-second clip and an upload attempt with the right tone id.",
        files: "new recorder/ folder (program, requirements, systemd unit, README with install steps).",
        checks: "Unit tests for tone detection using generated test tones (python -m pytest in recorder/). Operator: run the install steps on a Pi, play a test tone, see the clip file.",
        gate: "License check on every dependency. Needs 0.3 answers." },
      { n: "1.2", title: "Device upload API with per-device key", status: "New",
        problem: "There is no way for a station device to send files to the server.",
        why: "The Pi has no user login. It needs its own revocable key.",
        fix: "1) Superadmin creates a recorder device for a tenant and gets a key once. 2) Store only a hash of the key. Never in payloadJson. 3) POST /api/dispatch-audio/clips accepts the clip with the key in a header; the key decides the tenant (not the body). 4) Size and type limits (for example 2 MB, audio only). 5) Rate limit per device. 6) Revoke kills the key immediately.",
        who: "Operator approves the auth and schema; agent builds.",
        done: "An upload with a valid key lands under that tenant; a revoked or wrong key gets 401.",
        files: "new server/dispatchAudio/ module, server/modules/registerModuleRoutes.mjs, server/auth/permissions.mjs (public route with device key), prisma/schema.prisma (RecorderDevice, DispatchClip, after approval).",
        checks: `${VERIFY}. Add node --test for key hash check and tenant binding. Targeted API check with curl against cifpdil staging using a test key.`,
        gate: "Auth approval and schema approval." },
      { n: "1.3", title: "Clip storage and 90-day delete", status: "New",
        problem: "The app has no file storage.",
        why: "Clips must be stored per tenant and removed after 90 days.",
        fix: "Use the Shared foundations Stage 1 file store. Key: <tenantId>/dispatch-audio/<clipId>. deleteAfter = upload time + 90 days. The daily cleanup job deletes both the file and the clip row.",
        who: "Agent.",
        done: "A clip is stored under the tenant prefix, and a clip with a past deleteAfter is gone after the job runs.",
        files: "server/dispatchAudio/, server/storage/fileStore.mjs (from Shared foundations).",
        checks: `${VERIFY}. Add node --test for the 90-day deleteAfter value.`,
        gate: "Depends on Shared foundations Stage 1." },
      { n: "1.4", title: "Superadmin tone setup", status: "New",
        problem: "Tones are not stored anywhere.",
        why: "Decided: tones belong to the department; Fire Ultimate HQ sets them first on a superadmin screen.",
        fix: "A Dispatch Audio Tones panel on the Shared foundations Stage 2 superadmin console: per tenant, list tones (name, type two-tone or long-tone, tone A Hz, tone B Hz, durations), plus recorder devices and their keys (1.2). The Pi downloads its tone list with its device key. Department admins editing tones is later.",
        who: "Agent; operator enters Crescent's tones.",
        done: "Crescent's tones saved on staging, and the test Pi downloads them.",
        files: "new src/pages/platform/DispatchAudioTones.tsx, server/dispatchAudio/, prisma/schema.prisma (DispatchTone, after approval).",
        checks: `${VERIFY}. Operator: open /platform on staging as superadmin, add a Crescent tone, Pi log shows the new list.`,
        gate: "Depends on Shared foundations Stage 2. Schema approval." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Listen, alert, share",
    summary: "Members see and replay clips on desktop and phone, get a push when their tones hit, and mutual-aid partners hear related clips.",
    steps: [
      { n: "2.1", title: "Clip list and replay on desktop and phone", status: "New",
        problem: "There is no list or player.",
        why: "Members need a backup listen path. The phone is the most important place.",
        fix: "Dispatch Audio page (desktop) and the phone app's audio swipe pane (phone plan 3.1): newest first, tone name, time (24-hour), play button. Audio streams from a short-lived signed URL. Anyone in the department can play. Separate from CAD incidents (no automatic linking in version 1).",
        who: "Agent; operator click-check.",
        done: "A cifpdil member plays the latest clip on desktop and on the phone; another department cannot list or play it.",
        files: "new src/pages/dispatchAudio/DispatchAudioPage.tsx, src/appData.ts (menu item and accessKey), server/auth/accessCatalog.mjs, phone audio pane in src/pages/mobile/.",
        checks: `${VERIFY}. Targeted API check: list clips from another tenant host returns none. Operator click-check on https://cifpdil.staging.fireultimate.app and the app.`,
        gate: "Depends on 1.2 and 1.3." },
      { n: "2.2", title: "Tone-match push alerts", status: "New",
        problem: "A member is not told when their department's tones are heard.",
        why: "Audio can be the primary phone alert for a department that uses the app that way.",
        fix: "When a clip uploads with a tone id, push to that tenant's members using the phone plan Stage 5.2 push path and each member's alert settings (including the silent override toggle). Tapping opens the clip.",
        who: "Agent; operator click-check.",
        done: "A test tone at the Pi makes a cifpdil member's phone alert, and the tap plays the clip.",
        files: "server/dispatchAudio/, server/notifications/pushProvider.mjs (from phone plan 5.2).",
        checks: `${VERIFY}. Operator: play a test tone into the Pi; phone alerts.`,
        gate: "Depends on phone plan 5.2." },
      { n: "2.3", title: "Mutual-aid clip sharing", status: "New",
        problem: "Mutual-aid departments cannot hear each other's dispatches.",
        why: "Decided: mutual-aid departments hear all related 30-second clips.",
        fix: "A partner linked through Shared foundations Stage 3 sees the owner's clips in its list, labeled with the owner department. Uses canShareWith; unlinked departments see nothing.",
        who: "Agent; operator click-check on two tenants.",
        done: "A linked partner plays a cifpdil clip; an unlinked department cannot.",
        files: "server/dispatchAudio/, server/mutualAid/links.mjs (from Shared foundations).",
        checks: `${VERIFY}. Add node --test for linked vs unlinked access.`,
        gate: "Depends on Shared foundations Stage 3." },
    ],
  },
];

const decided = [
  ["2026-12-16", "Order", "Last in the current product order, after Analytics."],
  ["2026-12-16", "Purpose", "Backup listening for dispatches, like IaR's scanner playback."],
  ["2026-12-16 evening", "Scanner", "One scanner for now, on the paging frequency. Each department's two-tone or long-tone frequencies are programmed."],
  ["2026-12-16 evening", "Who listens", "Anyone in the department."],
  ["2026-12-16 evening", "Listen modes", "Desktop live listen, live listen on the member's tones, replay of the last dispatch. Phone replay of the 30-second clip is the most important phone feature."],
  ["2026-12-16 evening", "Retention", "Keep recordings for 90 days."],
  ["2026-12-16 evening", "Privacy", "Everyone may replay. The operator treats the audio as already public."],
  ["2026-12-16 evening", "Hardware", "Crescent uses a Raspberry Pi with the IaR program (TwoToneDetect plus IaR-Stream)."],
  ["2026-12-16 evening", "Phone", "The phone app is the main place to play clips."],
  ["2026-12-17", "List", "Audio stays on its own list, separate from CAD incidents. Phone swipe: CAD, audio, apparatus, personnel."],
  ["2026-12-17", "Why", "Backup when a member has no pager, or the primary phone alert when the department uses the app that way."],
  ["2026-12-17", "Clip length", "Stored clips are 30 seconds."],
  ["2026-12-17", "Tones", "Tones belong to the department. Superadmin sets them first; department admins later."],
  ["2026-12-17 afternoon", "Superadmin tones", "Platform superadmin screen only Fire Ultimate HQ can open (Shared foundations Stage 2)."],
  ["2026-12-17 afternoon", "Mutual aid audio", "Mutual-aid departments hear all related 30-second clips (Shared foundations Stage 3)."],
  ["2026-12-17 evening", "Recorder", "Fire Ultimate builds its own Pi recorder. No TwoToneDetect or IaR code. Dependencies must allow commercial use."],
  ["2026-12-17 evening", "Version 1 scope", "30-second clips, list, replay, and tone-match alerts. Desktop live listen is a later stage."],
];

const stillOpen = [
  ["Audio source (before 1.1)", "Split the existing IaR scanner's audio output to a second Pi, or a second scanner or SDR dongle?"],
  ["Pi ownership (before 1.1)", "Does Fire Ultimate supply the Pi and sound card, or the department?"],
  ["Network (before 1.1)", "Station Wi-Fi or wired internet for the Pi? Any firewall that blocks outbound HTTPS?"],
  ["Test audio (before 2.1)", "Which recorded tone samples can be used on staging (made-up or approved, not real patient audio)?"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1", "Stage 2", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1": "1", "Stage 2": "2" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 29, 2026 (Chicago) · Kankakee sprint (docs/plans/canvases/kankakee-demo-sprint-plan.canvas.tsx): Preview mode with sample clips → B5; recorder hardware after the demo · Earlier: December 17, 2026 evening (Chicago) · Branch features/worktree-3 · Planning only · Own Pi recorder, clips first · Next is Stage 0.3 hardware</Text>
        <H1>Fire Ultimate — dispatch audio plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.3">
        Answer the station hardware questions (audio source, Pi ownership, network). No audio code until dispatch audio's turn in the product order.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>CAD email still creates the incident. Dispatch audio is the spoken page: a Fire Ultimate recorder at the station saves 30 seconds after each matching tone, uploads it, and members replay it on desktop or phone.</Text>
          <Table
            headers={["Stage", "Purpose", "Depends on"]}
            rows={[
              ["0", "Decisions and hardware questions", "Operator answers"],
              ["1.1", "Pi recorder program", "Hardware answers"],
              ["1.2", "Device upload API", "Auth and schema approval"],
              ["1.3", "Clip storage, 90-day delete", "Shared foundations Stage 1"],
              ["1.4", "Superadmin tone setup", "Shared foundations Stage 2"],
              ["2.1", "List and replay", "1.2, 1.3; phone plan 3.1 for the phone pane"],
              ["2.2", "Tone-match push", "Phone plan 5.2"],
              ["2.3", "Mutual-aid sharing", "Shared foundations Stage 3"],
            ]}
            striped
          />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation. Device keys stored only as hashes, never in payloadJson. No TwoToneDetect or IaR code. No schema, migration, or auth without approval. No real patient audio on staging or demo.
          </Callout>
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
            ["Tenant isolation", "A department hears only its own clips, plus clips from departments that linked it as mutual aid."],
            ["Device key decides tenant", "The upload tenant comes from the device key, never from the request body."],
            ["Incident data", "Radio audio can contain names and medical details. Treat clips like incident records."],
            ["Retention", "Delete clips and files after 90 days."],
            ["Licensing", "Our own code only. Every dependency must allow commercial use."],
            ["File storage", "Shared foundations Stage 1 first."],
            ["Staging", "Use made-up or approved test audio on cifpdil staging. No real patient audio in demo."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Desktop live listen", "Needs a continuous stream server. Later stage after clips work."],
            ["Live listen that starts on the member's tones", "Comes with live listen."],
            ["Department admin tone editing", "Superadmin sets tones first."],
            ["Link clips to CAD incidents", "Kept separate in version 1."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
