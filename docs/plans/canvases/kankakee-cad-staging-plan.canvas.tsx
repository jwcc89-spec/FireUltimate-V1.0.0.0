import {
  Callout, Card, CardBody, CardHeader, Divider, Grid, H1, H2,
  Pill, Row, Stack, Stat, Table, Text, useHostTheme, useState,
} from "cursor/canvas";

type Status = "Done" | "Next" | "Updated" | "New" | "Parked";

interface Step {
  n: string;
  title: string;
  status?: Status;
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

const UPDATED = "Updated 2026-11-30 (America/Chicago) — planning only; no infra changes yet.";

const stages: StageDef[] = [
  {
    id: "A",
    name: "Stage A — Confirm facts (no coding)",
    summary: "Lock the tenant slug, hostname, CAD address, and whether Crescent's worker is still on staging.",
    steps: [
      {
        n: "1",
        title: "Confirm Kankakee staging tenant slug and host",
        status: "Next",
        problem: "CAD mail is routed by the local part of the To address to Tenant.slug. Wrong slug = tenantId null and no Raw Email rows for that department.",
        why: "You asked for kankakee.staging.fireultimate.app. Staging historically also has kankdemo (trial). Those are different tenants.",
        fix: "Decide: use slug kankakee with hostname kankakee.staging.fireultimate.app (recommended for production-shaped staging). Do not use kankdemo for this CAD path unless the CAD address is kankdemo@cad.fireultimate.app.",
        who: "You (product owner) confirms; agent verifies in Neon if asked.",
        done: "Written decision: slug = kankakee, host = kankakee.staging.fireultimate.app, CAD address = kankakee@cad.fireultimate.app.",
      },
      {
        n: "2",
        title: "Confirm Crescent Worker still points at staging",
        status: "New",
        problem: "Existing Worker cad-email-ingest-worker has one CAD_INGEST_API_URL. If it was flipped to production (EMAIL_AND_CAD_SETUP B11), Kankakee staging cannot share it.",
        why: "Chooses reuse vs create a second Worker.",
        fix: "In Cloudflare → Workers → cad-email-ingest-worker → Variables: note CAD_INGEST_API_URL. Staging looks like https://cifpdil.staging.fireultimate.app/api/cad/inbound-email (or any *.staging host).",
        who: "You (Cloudflare access).",
        done: "Known: Worker URL is staging or production. Decision recorded in Decisions tab.",
      },
      {
        n: "3",
        title: "Confirm additional Worker is allowed (architecture check)",
        status: "Done",
        problem: "Need certainty a second CAD ingest Worker can exist alongside Crescent.",
        why: "KANCOMM / Kankakee must not break cifpdil ICOMM mail, and staging can stay separate from production.",
        fix: "Verified in repo + runbook: Worker is vendor-agnostic (forwards raw mail). EMAIL_AND_CAD_SETUP §B11 explicitly allows a second Worker (e.g. cad-email-ingest-staging) + second custom address. Cloudflare supports multiple Workers, queues, and Email Routing rules. API resolves tenant from body.to local part — not from Worker name.",
        who: "Agent (docs + cad-email-ingest-worker code).",
        done: "Yes — additional Worker is supported. Recommended when staging and production both need live CAD ingest, or when isolating Kankakee staging from a production Crescent Worker.",
      },
    ],
  },
  {
    id: "B",
    name: "Stage B — Tenant + domain ready on staging",
    summary: "Kankakee must exist in the staging DB with a matching domain before any CAD address will show in the app.",
    steps: [
      {
        n: "4",
        title: "Create or verify tenant kankakee on staging Neon",
        status: "New",
        problem: "Without Tenant.slug = kankakee, mail to kankakee@cad.fireultimate.app will not attach to the department.",
        why: "Inbound route looks up prisma.tenant.findUnique({ where: { slug: localPart } }).",
        fix: "If missing: npm run tenant:create -- --slug kankakee --name \"Kankakee Fire Department\" --hostname kankakee.staging.fireultimate.app --status trial (or active) --adminUsername admin --adminPassword <temp>. Or Admin API POST /api/admin/tenants with PLATFORM_ADMIN_KEY. Do not store auth secrets in DepartmentDetails.payloadJson.",
        who: "You / agent with PLATFORM_ADMIN_KEY or DATABASE_URL for staging only.",
        done: "Neon shows Tenant slug kankakee and TenantDomain hostname kankakee.staging.fireultimate.app.",
      },
      {
        n: "5",
        title: "DNS / SSL for kankakee.staging.fireultimate.app",
        status: "New",
        problem: "Host must resolve to the staging Render service like other *.staging hosts.",
        why: "Login and Raw Email are checked on the tenant hostname.",
        fix: "Confirm Cloudflare wildcard or explicit record for staging pattern (Wave 6 already did *.staging). Open https://kankakee.staging.fireultimate.app and GET /api/tenant/context → slug kankakee.",
        who: "You (Cloudflare / browser).",
        done: "Host loads HTTPS and tenant/context returns kankakee.",
      },
    ],
  },
  {
    id: "C",
    name: "Stage C — CAD address + Worker (same email form as Crescent)",
    summary: "KANCOMM emails use the same ingest shape: Cloudflare Email Routing → Worker → queue → POST /api/cad/inbound-email → CadEmailIngest. Supplier name does not change the Worker.",
    steps: [
      {
        n: "6",
        title: "Choose Worker strategy",
        status: "New",
        problem: "One Worker vs an additional Worker.",
        why: "Same staging API can serve both cifpdil and kankakee addresses; tenant comes from To local part.",
        fix: "Path A (reuse): if cad-email-ingest-worker still targets staging, only add custom address kankakee@cad.fireultimate.app → that Worker. Path B (additional Worker — recommended if Crescent Worker is production or you want isolation): deploy cad-email-ingest-kankakee-staging (copy of cad-email-ingest-worker/) with its own queue name, CAD_INGEST_API_URL=https://kankakee.staging.fireultimate.app/api/cad/inbound-email, same CAD_INGEST_SECRET as staging Render.",
        who: "You decide Path A or B; agent can prepare wrangler copy after approval.",
        done: "Path chosen and written in Decisions.",
      },
      {
        n: "7",
        title: "Create Cloudflare custom address kankakee@cad.fireultimate.app",
        status: "New",
        problem: "No routing rule yet for Kankakee.",
        why: "cad subdomain keeps Google MX on the apex intact (EMAIL_AND_CAD_SETUP Part B).",
        fix: "Cloudflare → fireultimate.app → Email → Email Routing → Custom addresses → create kankakee on cad.fireultimate.app → Action: Send to a Worker → Path A Worker or Path B Worker. Do not delete cifpdil rule.",
        who: "You (Cloudflare).",
        done: "Custom address shows Worker binding; cifpdil rule unchanged.",
      },
      {
        n: "8",
        title: "If Path B: deploy additional Worker + queue",
        status: "New",
        problem: "Second Worker needs its own name and queue so it does not collide with Crescent.",
        why: "wrangler.toml currently hardcodes name cad-email-ingest-worker and queue cad-email-ingest.",
        fix: "After approval: duplicate folder or second wrangler config with name cad-email-ingest-kankakee-staging, queue e.g. cad-email-ingest-kankakee-staging, npx wrangler queues create …, npx wrangler deploy, set CAD_INGEST_API_URL + CAD_INGEST_SECRET secrets. No app schema change required.",
        who: "Agent after you approve Path B; you set secrets in Cloudflare if preferred.",
        done: "Worker appears in Cloudflare; queue healthy; secrets set.",
      },
      {
        n: "9",
        title: "Confirm staging API CAD_INGEST_SECRET",
        status: "New",
        problem: "NODE_ENV=production on Render requires CAD_INGEST_SECRET or POST returns 503.",
        why: "Worker and API must share the same secret (header X-CAD-Ingest-Secret).",
        fix: "Render staging Environment has CAD_INGEST_SECRET; Worker Secret matches. Curl smoke from TENANT_ONBOARDING §C.1 / EMAIL_AND_CAD_SETUP B9.",
        who: "You (Render + Cloudflare).",
        done: "curl to staging inbound-email with secret returns 200.",
      },
    ],
  },
  {
    id: "D",
    name: "Stage D — Prove mail lands for Kankakee",
    summary: "Operator checklist adapted from CAD_STAGING_VERIFICATION_CHECKLIST for kankakee@cad.fireultimate.app.",
    steps: [
      {
        n: "10",
        title: "Send test email and confirm Raw Email",
        status: "New",
        problem: "Need proof end-to-end before giving the address to KANCOMM/dispatch.",
        why: "Primary success check is in-app Raw Email on the Kankakee staging host.",
        fix: "Log in at https://kankakee.staging.fireultimate.app → Admin Functions → Dispatch Parsing Settings → Raw Email. Send test To: kankakee@cad.fireultimate.app. Wait 1–2 min, refresh. Optional Neon: SELECT id, \"tenantId\", \"toAddress\", \"fromAddress\", \"createdAt\" FROM \"CadEmailIngest\" ORDER BY \"createdAt\" DESC LIMIT 10; — tenantId must be kankakee's id.",
        who: "You.",
        done: "New Raw Email row on Kankakee staging; Neon tenantId non-null for that toAddress.",
      },
      {
        n: "11",
        title: "Capture a real KANCOMM sample (same ingest form)",
        status: "New",
        problem: "ICOMM presets/fixtures are Crescent-specific; KANCOMM body layout will differ.",
        why: "Receiving is supplier-agnostic; parsing rules are per-tenant. Sample mail is required before Message/Incident Parsing.",
        fix: "Ask KANCOMM/dispatch to BCC or send one live-format sample to kankakee@cad.fireultimate.app. Expand Raw Email → copy decoded MIME / replay JSON (existing UI). Leave enableIncidentCreation off until mapping is reviewed.",
        who: "You + KANCOMM contact.",
        done: "At least one real KANCOMM-shaped raw row stored for kankakee.",
      },
    ],
  },
  {
    id: "E",
    name: "Stage E — Later: parsing + allowlist (after samples)",
    summary: "Not required to start receiving mail. Configure after Stage D.",
    steps: [
      {
        n: "12",
        title: "Allowed Senders for KANCOMM From address",
        status: "Parked",
        problem: "Empty allowlist accepts everyone; after first real From, lock it down.",
        why: "Same as Crescent exact_email pattern for dispatch@…",
        fix: "Admin Functions → Dispatch Parsing Settings → Allowed Senders (or PATCH /api/cad/allowlist). Add KANCOMM From as exact_email or domain_suffix. Do not copy Crescent's ICOMM sender.",
        who: "You after sample arrives.",
        done: "Only KANCOMM senders stored; others rejected with cad_allowlist.",
      },
      {
        n: "13",
        title: "KANCOMM Message + Incident Parsing rules",
        status: "Parked",
        problem: "Crescent ICOMM separator/rules will not match KANCOMM.",
        why: "CadParsingSettings is per-tenant; product plan says formats vary by CAD system.",
        fix: "Build rules from Kankakee's sample using Dispatch Parsing Settings (Batch K UX where available). Keep auto-create off until mapping verified. No second Worker needed for parsing.",
        who: "You + agent when you lift CAD hold for Kankakee parsing work.",
        done: "Preview maps key fields; optional enableIncidentCreation after approval.",
      },
    ],
  },
];

const decided = [
  ["CAD mailbox domain", "@cad.fireultimate.app (same as Crescent)"],
  ["Target staging host", "kankakee.staging.fireultimate.app"],
  ["Target CAD address", "kankakee@cad.fireultimate.app (local part must = Tenant.slug)"],
  ["CAD supplier", "KANCOMM (not ICOMM). Ingest pipeline identical; parsing later differs"],
  ["Email form", "Same Worker payload → POST /api/cad/inbound-email → CadEmailIngest / Raw Email UI"],
  ["Additional Worker", "Supported (EMAIL_AND_CAD_SETUP B11). Use when staging must stay live while Crescent Worker is on production, or for isolation"],
  ["No Prisma/auth changes for receive-only", "Confirmed — routing + Worker + tenant row only"],
];

const stillOpen = [
  ["Slug confirmation", "Confirm kankakee (not kankdemo) for this staging CAD path"],
  ["Worker Path A vs B", "Reuse cad-email-ingest-worker vs deploy cad-email-ingest-kankakee-staging"],
  ["Tenant exists on staging?", "Verify or create Tenant + TenantDomain"],
  ["KANCOMM From address", "Unknown until first real email — needed for allowlist"],
  ["Give address to dispatch", "Only after Stage D Raw Email proof"],
];

function statusHint(status?: Status): string {
  if (!status) return "";
  return status;
}

export default function KankakeeCadStagingPlan() {
  const theme = useHostTheme();
  const [tab, setTab] = useState<"plan" | "decisions" | "safety" | "parked">("plan");
  const nextStep = stages.flatMap((s) => s.steps).find((s) => s.status === "Next");

  return (
    <Stack gap={20} style={{ padding: 24, maxWidth: 980, background: theme.bg.editor }}>
      <Stack gap={6}>
        <H1>Kankakee CAD staging (KANCOMM)</H1>
        <Text tone="secondary">{UPDATED}</Text>
        <Row gap={8} style={{ flexWrap: "wrap" }}>
          <Pill active>Staging only</Pill>
          <Pill>Domain: cad.fireultimate.app</Pill>
          <Pill>Extra Worker: supported</Pill>
        </Row>
      </Stack>

      <Callout tone="info" title="Bottom line">
        KANCOMM mail can use the same ingest form as Crescent ICOMM. Create (or reuse) a Worker path to
        kankakee@cad.fireultimate.app, ensure Tenant.slug is kankakee, and prove Raw Email on
        kankakee.staging.fireultimate.app. An additional Cloudflare Worker is explicitly supported and
        is the right choice if Crescent's Worker has moved to production.
      </Callout>

      {nextStep ? (
        <Callout tone="warning" title={`Next: Step ${nextStep.n} — ${nextStep.title}`}>
          {nextStep.fix}
        </Callout>
      ) : null}

      <Row gap={12} style={{ flexWrap: "wrap" }}>
        <Stat value="13" label="Plan steps" />
        <Stat value="Yes" label="2nd Worker OK" tone="success" />
        <Stat value="Later" label="KANCOMM parsing" tone="warning" />
      </Row>

      <Row gap={8} style={{ flexWrap: "wrap" }}>
        {([
          ["plan", "Plan"],
          ["decisions", "Decisions"],
          ["safety", "Data safety"],
          ["parked", "Parked & future"],
        ] as const).map(([id, label]) => (
          <Pill key={id} active={tab === id} onClick={() => setTab(id)}>
            {label}
          </Pill>
        ))}
      </Row>

      {tab === "plan" ? (
        <Stack gap={16}>
          {stages.map((stage) => (
            <Card key={stage.id}>
              <CardHeader trailing={<Text size="small" tone="secondary">{stage.id}</Text>}>
                {stage.name}
              </CardHeader>
              <CardBody>
                <Stack gap={12}>
                  <Text tone="secondary">{stage.summary}</Text>
                  {stage.steps.map((step) => (
                    <Stack key={step.n} gap={6}>
                      <Divider />
                      <Row gap={8} style={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Text weight="semibold">Step {step.n}: {step.title}</Text>
                        {step.status ? <Pill size="sm">{statusHint(step.status)}</Pill> : null}
                      </Row>
                      <Grid columns={2} gap={8}>
                        <Stack gap={2}>
                          <Text size="small" weight="semibold">What is wrong</Text>
                          <Text size="small">{step.problem}</Text>
                        </Stack>
                        <Stack gap={2}>
                          <Text size="small" weight="semibold">Why it matters</Text>
                          <Text size="small">{step.why}</Text>
                        </Stack>
                        <Stack gap={2}>
                          <Text size="small" weight="semibold">The fix</Text>
                          <Text size="small">{step.fix}</Text>
                        </Stack>
                        <Stack gap={2}>
                          <Text size="small" weight="semibold">Who / Done when</Text>
                          <Text size="small">{step.who}</Text>
                          <Text size="small" tone="secondary">{step.done}</Text>
                        </Stack>
                      </Grid>
                    </Stack>
                  ))}
                </Stack>
              </CardBody>
            </Card>
          ))}
        </Stack>
      ) : null}

      {tab === "decisions" ? (
        <Stack gap={12}>
          <H2>Decided</H2>
          <Table headers={["Topic", "Decision"]} rows={decided} />
          <H2>Still open</H2>
          <Table headers={["Topic", "Need"]} rows={stillOpen} />
        </Stack>
      ) : null}

      {tab === "safety" ? (
        <Stack gap={10}>
          <H2>Data safety</H2>
          <Text>Work on staging Neon / staging Render only until you explicitly approve production CAD for Kankakee.</Text>
          <Text>Do not remove or change cifpdil@cad.fireultimate.app or Crescent allowlist rows.</Text>
          <Text>Do not delete Google MX on fireultimate.app apex when editing Email Routing.</Text>
          <Text>Do not enable incident auto-create for Kankakee until a real KANCOMM sample is mapped.</Text>
          <Text>No Prisma schema / migration / auth logic changes required for receive-only setup.</Text>
          <Text>Keep CAD_INGEST_SECRET out of chat and out of DepartmentDetails.payloadJson.</Text>
        </Stack>
      ) : null}

      {tab === "parked" ? (
        <Stack gap={10}>
          <H2>Parked & future</H2>
          <Text>KANCOMM-specific Message/Incident Parsing presets (after samples).</Text>
          <Text>Production address / Worker switch for Kankakee (mirror EMAIL_AND_CAD_SETUP B11).</Text>
          <Text>Shared CAD rule library (Batch K remainder) — product-wide, not Kankakee-only.</Text>
          <Text>docs/integrations.md still says CAD “not integrated” at a high level; update after staging proof if you want docs parity.</Text>
        </Stack>
      ) : null}

      <Divider />
      <Text tone="secondary" size="small">
        Sources: docs/procedures/EMAIL_AND_CAD_SETUP.md, CAD_STAGING_VERIFICATION_CHECKLIST.md,
        TENANT_ONBOARDING_CHECKLIST §I, cad-email-ingest-worker/, POST /api/cad/inbound-email tenant-from-local-part,
        ACTIVE_CONTEXT (cifpdil CAD hold on Batch J/K — receiving mail for a new tenant is separate).
      </Text>
    </Stack>
  );
}
