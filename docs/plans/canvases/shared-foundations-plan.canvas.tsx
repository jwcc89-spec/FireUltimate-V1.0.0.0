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

const VERIFY = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree3 && npm run lint && npm run build && npm test";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: "Three pieces are needed by more than one plan and had no owner. This canvas owns them. The other plans point here instead of building their own copy.",
    steps: [
      { n: "0.1", title: "Open the Shared foundations plan", status: "Done",
        problem: "File storage, a superadmin screen, and mutual-aid department links were each assumed by two or more plans, and no plan built them.",
        why: "If each plan builds its own version, the app ends up with two storage systems or two mutual-aid lists that disagree.",
        fix: "This canvas, created December 17, 2026 evening. Each stage below names the plans that depend on it.",
        who: "Agent.",
        done: "Plan exists. Dependent plans link to these stage numbers.",
        gate: "None. Planning only." },
      { n: "0.2", title: "Answer the Still open questions", status: "Next",
        problem: "Storage provider and mutual-aid responder rules are not chosen yet.",
        why: "Stage 1 cannot start without a storage account. Stage 3 needs the IaR comparison.",
        fix: "Operator answers the Still open table. Agent records answers on the Decisions tab.",
        who: "Operator.",
        done: "Storage provider chosen and mutual-aid responder visibility rule written down.",
        gate: "None." },
    ],
  },
  {
    id: "1", name: "Stage 1 — File storage",
    summary: "One tenant-scoped file store for audio clips, Logistics photos, and later attachments. Today the app has no file storage; images sit as base64 inside JSON.",
    steps: [
      { n: "1.1", title: "Storage account, server upload and download helpers, retention delete", status: "New",
        problem: "There is no S3, R2, or blob storage. src/pages/prevention/preventionUtils.ts stores images as base64 in JSON until storage exists.",
        why: "Dispatch audio (30-second clips, 90-day keep) and Logistics photos cannot be built without a file store. Base64 in JSON bloats rows and cannot expire.",
        fix: "1) Operator creates the storage bucket (Cloudflare R2 suggested; S3-compatible). 2) Keys go in Render env only (for example STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY, STORAGE_ENDPOINT). Never in payloadJson or the browser. 3) Add a server helper module (for example server/storage/fileStore.mjs) with putObject, getSignedUrl (short expiry), deleteObject. 4) Every object key starts with the tenantId: <tenantId>/<module>/<id>. 5) Downloads go through a server route that checks the session tenant before returning a signed URL. 6) A daily job deletes objects past their module's retention (dispatch audio: 90 days). 7) A file metadata table (tenantId, module, key, size, contentType, createdAt, deleteAfter) needs schema approval.",
        who: "Operator creates the bucket and env vars; operator approves the schema; agent builds.",
        done: "A test upload from one tenant can be downloaded by that tenant only, a second tenant gets 403/404, and an object past deleteAfter is removed by the job.",
        files: "New server/storage/fileStore.mjs; route registration in server/modules/registerModuleRoutes.mjs; prisma/schema.prisma (after approval); render.yaml or Render dashboard env.",
        checks: `${VERIFY}. Add a node --test file for tenant prefix and signed URL tenant check. Staging: 1) Merge to staging/staging-checks. 2) Apply the approved migration after a Neon backup branch named backup-YYYY-MM-DD-file-storage. 3) Agent runs a targeted API check (upload, download as cifpdil, download attempt from another tenant host fails).`,
        gate: "Operator account and env vars; schema approval for the metadata table." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Superadmin console",
    summary: "A Fire Ultimate HQ-only screen. Today platform work uses the X-Platform-Admin-Key header on /api/admin/* by hand.",
    steps: [
      { n: "2.1", title: "Superadmin-only page and server guard", status: "New",
        problem: "The superadmin role exists (src/roleHierarchy.ts), but there is no superadmin screen. Platform routes in server/neris-proxy.mjs (around L1780) need the PLATFORM_ADMIN_KEY header.",
        why: "Dispatch audio tone setup must live on a screen only Fire Ultimate HQ can open, not inside department Admin Functions.",
        fix: "1) Add a /platform route and page, hidden from the department menu. 2) Server guard: the session user must have role superadmin on the HQ tenant (operator confirms which tenant is HQ). 3) First panel: tenant list (read only). 4) Later panels are added by other plans (dispatch audio tones first). 5) Every platform write is logged with actor and time. Do not expose PLATFORM_ADMIN_KEY to the browser.",
        who: "Operator approves the auth change; agent builds.",
        done: "A superadmin on the HQ tenant opens /platform and sees the tenant list. A department admin gets 403 on the page and its API.",
        files: "src/App.tsx (route), new src/pages/platform/PlatformPage.tsx, server/auth/permissions.mjs, server/auth/accessCatalog.mjs, src/roleHierarchy.ts (read only), server/neris-proxy.mjs (platform routes).",
        checks: `${VERIFY}. Staging click steps: 1) Sign in as the HQ superadmin, open /platform, see tenants. 2) Sign in on https://cifpdil.staging.fireultimate.app as a department admin, open /platform, get access denied.`,
        gate: "Auth approval. Still open: which tenant counts as HQ." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Mutual-aid department links",
    summary: "One list of partner departments, set by each department admin. Phone map sharing, mutual-aid responders, and mutual-aid audio all read this list.",
    steps: [
      { n: "3.1", title: "Mutual-aid link table and admin screen", status: "New",
        problem: "No table records which departments are mutual-aid partners. Three plans need it.",
        why: "Without one source, cross-department reads risk leaking data to a department that was never linked.",
        fix: "1) Link table: tenantId (owner), partnerTenantId, createdBy, createdAt. One-way: the owner chooses whom it shares with; the other department does not have to accept (decided for maps 2026-12-17). 2) Admin Functions screen to add or remove partners, picking from Fire Ultimate departments by name. 3) A server helper canShareWith(ownerTenantId, viewerTenantId) used by every cross-tenant read. 4) No cross-tenant read anywhere without that helper returning true, or the item being marked public.",
        who: "Operator approves the schema; agent builds.",
        done: "cifpdil can add a partner; the partner can read only items cifpdil marked mutual-aid or public; an unlinked department reads nothing.",
        files: "prisma/schema.prisma (after approval), new server/mutualAid/links.mjs, src/appData.ts (Admin Functions item), server/auth/accessCatalog.mjs.",
        checks: `${VERIFY}. Add node --test for canShareWith. Staging: migration after a Neon backup branch; click steps on cifpdil: Admin Functions > Mutual Aid, add a partner, remove it.`,
        gate: "Schema approval. Depends on answer for responder visibility (Still open)." },
    ],
  },
];

const decided = [
  ["2026-12-17 evening", "Owner", "Shared pieces (file storage, superadmin console, mutual-aid links) live on this canvas. Other plans point here."],
  ["2026-12-17", "Map sharing rule", "View only. Admins pick mutual-aid departments. The other town does not accept. Each item is private, mutual-aid only, or public. Public means every Fire Ultimate department."],
  ["2026-12-17 afternoon", "Superadmin tones", "Dispatch audio tone setup is a platform superadmin screen only Fire Ultimate HQ can open."],
  ["2026-12-17 afternoon", "Mutual-aid audio", "Mutual-aid departments hear all related 30-second clips."],
];

const stillOpen = [
  ["Storage provider", "Cloudflare R2 (suggested, low egress cost) or AWS S3? Who creates the account?"],
  ["HQ tenant", "Which tenant is Fire Ultimate HQ for the superadmin guard?"],
  ["Mutual-aid responders", "How should a partner's on-duty and responding units appear in the phone app? Check IaR's setup."],
];

const dependents = [
  ["Stage 1 File storage", "Dispatch audio 1.3 (clips), Logistics journal and inspection photos, later attachments"],
  ["Stage 2 Superadmin console", "Dispatch audio 1.4 (tone setup)"],
  ["Stage 3 Mutual-aid links", "Phone plan 5.3 (map sharing) and mutual-aid responders, dispatch audio 2.3 (mutual-aid clips)"],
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
  const tabs = ["Start here", "Stage 0", "Stage 1 — Storage", "Stage 2 — Superadmin", "Stage 3 — Mutual aid", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1 — Storage": "1", "Stage 2 — Superadmin": "2", "Stage 3 — Mutual aid": "3" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 17, 2026 evening (Chicago) · Branch features/worktree-3 · Planning only · Next is Stage 0.2 questions</Text>
        <H1>Fire Ultimate — Shared foundations plan</H1>
      </Stack>
      <Callout tone="info" title="Next: Stage 0.2">
        Pick the storage provider, name the HQ tenant, and check IaR for mutual-aid responders. Build each stage only when the first dependent plan reaches it.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={12}>
          <Text>These three pieces are built once and reused. Build a stage just before the first plan that needs it, not all at once.</Text>
          <H3>Who depends on what</H3>
          <Table headers={["Stage", "Needed by"]} rows={dependents} striped />
          <Callout tone="warning" title="Hard rules">
            Click tests only on cifpdil staging. Tenant isolation. No secrets in payloadJson or the browser. No schema, migration, or auth without approval. Neon backup branch before any approved staging migration.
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
            ["Tenant prefix", "Every stored file key starts with tenantId. Downloads check the session tenant first."],
            ["Secrets", "Storage keys and PLATFORM_ADMIN_KEY stay in Render env. Never in payloadJson or the browser."],
            ["Cross-tenant reads", "Only through canShareWith or a public flag. Default is private."],
            ["Retention", "Files carry a delete-after date. The cleanup job removes them."],
            ["Schema", "Metadata and link tables wait for approval. Neon backup branch first."],
            ["Staging", "Click tests on https://cifpdil.staging.fireultimate.app."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Enterprise multi-department groups", "Dispatch audio notes a later enterprise setup for tied departments. Mutual-aid links cover version 1."],
            ["Superadmin billing and tenant creation UI", "Not needed until more departments onboard."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
