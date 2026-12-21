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

const LIVE_CHECK = "cd /Users/jeremywichtner/CursorProjects/FireUltimate-worktree-main && for p in \"\" robots.txt sitemap.xml compliance sms-opt-in privacy-policy terms; do /usr/bin/curl -s -o /dev/null -w \"/$p %{http_code}\\n\" \"https://fireultimatehq.com/$p\"; done";

const stages: StageDef[] = [
  {
    id: "0", name: "Stage 0 — Planning only",
    summary: "The SEO work was done across several chats with no plan. This canvas records what is finished and what is left.",
    steps: [
      { n: "0.1", title: "Open the SEO & website plan", status: "Done",
        problem: "The SEO commits and the next-steps list existed only in git history and in one chat.",
        why: "Without a plan, the next agent cannot tell what is live, what is left, or who does it.",
        fix: "This canvas, created December 20, 2026 evening (Chicago), after updating worktree/main to origin/main (d34975a).",
        who: "Agent.",
        done: "Plan exists and is listed in docs/plans/canvases/README.md.",
        gate: "None. Planning only." },
    ],
  },
  {
    id: "1", name: "Stage 1 — On-site SEO (files in website/)",
    summary: "Everything search engines read from the site itself: page titles, descriptions, canonical addresses, robots.txt, sitemap.xml, and structured data. Most of this is live.",
    steps: [
      { n: "1.1", title: "Publish robots.txt, sitemap.xml, and the Compliance page", status: "Done",
        problem: "The site had no robots.txt, no sitemap, and no page explaining NERIS, NEMSIS, and data isolation.",
        why: "Search engines use the sitemap to find pages. The Compliance page targets what fire chiefs search for.",
        fix: "Commit e950ce9 (December 9, 2026) added website/robots.txt, website/sitemap.xml, website/compliance.html, and the home page's title, description, Open Graph tags, and Organization plus SoftwareApplication structured data.",
        who: "Agent.",
        done: "Live: /robots.txt, /sitemap.xml, and /compliance return 200.",
        files: "website/robots.txt, website/sitemap.xml, website/compliance.html, website/index.html." },
      { n: "1.2", title: "Use clean addresses in the sitemap and canonical tags", status: "Done",
        problem: "Cloudflare Pages serves /terms for terms.html, so .html addresses in the sitemap pointed at redirects. A website/_redirects file was not supported.",
        why: "Google prefers the final address. Listing redirecting addresses wastes crawl time and splits ranking.",
        fix: "Commit 3d9161d (December 9, 2026) switched the sitemap and canonical tags to /compliance, /sms-opt-in, /privacy-policy, /terms and removed website/_redirects.",
        who: "Agent.",
        done: "Sitemap lists five clean addresses; all five return 200.",
        files: "website/sitemap.xml, website/compliance.html, website/_redirects (removed)." },
      { n: "1.3", title: "Clean internal links, add missing tags, and match the menus", status: "Done",
        problem: "Menus and footers still linked to .html addresses. Privacy, Terms, and Text Alerts had no description, canonical, or Open Graph tags and no Compliance link.",
        why: "Internal links should match the canonical address. Pages without a description get a random snippet in search results.",
        fix: "Commit 6f11cd7 (December 11, 2026): every link uses the clean address; description, canonical, and Open Graph tags on all five pages; Compliance in every header and footer; website/README.md lists the new files. Twilio consent wording was not changed.",
        who: "Agent.",
        done: "Live check December 11: /terms shows its canonical tag and the home page links to /compliance. No .html links remain in website/.",
        files: "website/index.html, compliance.html, privacy-policy.html, terms.html, sms-opt-in.html, README.md.",
        checks: LIVE_CHECK },
      { n: "1.4", title: "Confirm www goes to the main address", status: "Done",
        problem: "If www.fireultimatehq.com and fireultimatehq.com both answered, Google could index two copies.",
        why: "Duplicate copies split ranking between two addresses.",
        fix: "Checked December 11, 2026: https://www.fireultimatehq.com/ returns 301 to https://fireultimatehq.com/. No change needed.",
        who: "Agent.",
        done: "301 confirmed.",
        checks: "/usr/bin/curl -s -o /dev/null -w \"%{http_code} -> %{redirect_url}\\n\" https://www.fireultimatehq.com/" },
      { n: "1.5", title: "Company name changed to Fire Ultimate HQ", status: "Done",
        problem: "Public pages named Wichtner Enterprises, LLC throughout.",
        why: "The brand should be consistent in search results and structured data.",
        fix: "Commit 550c417 (December 14, 2026, another chat) renamed the company to Fire Ultimate HQ on the website and the in-app legal pages in public/. The home page's Organization data now says Fire Ultimate HQ; the product stays Fire Ultimate.",
        who: "Agent (other chat).",
        done: "On origin/main. Titles and og:site_name still say Fire Ultimate, which is the product name and is correct.",
        files: "website/*.html and public/privacy-policy.html, public/terms.html, public/sms-opt-in.html." },
      { n: "1.6", title: "Refresh the sitemap dates", status: "Next",
        problem: "Every lastmod date in website/sitemap.xml is 2026-12-09. The pages changed on December 11 and December 14.",
        why: "Google uses lastmod to decide what to re-crawl. Stale dates make it slower to pick up changes, and wrong dates teach Google to ignore them.",
        fix: "Set each page's lastmod to the date of its last real content change (git log -1 --format=%cs -- website/<page>.html). Do this before submitting the sitemap in Step 2.2. Update lastmod whenever a page's text changes.",
        who: "Agent.",
        done: "Live /sitemap.xml shows the new dates.",
        files: "website/sitemap.xml.",
        checks: `${LIVE_CHECK}; then /usr/bin/curl -s https://fireultimatehq.com/sitemap.xml | grep lastmod`,
        gate: "Operator OK to push to origin/main (deploys the live site)." },
      { n: "1.7", title: "Add a proper share image", status: "New",
        problem: "og:image on every page is the small square logo (images/logo-icon.png). Only the home page has Twitter card tags.",
        why: "LinkedIn, Facebook, X, and text messages show a large 1200×630 image when one is provided. A small square logo looks unfinished when a chief shares the link.",
        fix: "1) Operator supplies or approves a 1200×630 image (logo plus one line, for example 'Fire department operations and NERIS software'). 2) Save as website/images/share-card.png. 3) Point og:image at it on all five pages, add og:image:width and og:image:height, and use twitter:card summary_large_image with title and description on all five pages.",
        who: "Operator approves the image; agent adds the tags.",
        done: "A link preview of https://fireultimatehq.com/ shows the large image.",
        files: "website/images/share-card.png (new), website/*.html.",
        gate: "Image approval." },
    ],
  },
  {
    id: "2", name: "Stage 2 — Search engine accounts",
    summary: "Tell Google and Bing the site exists and hand them the sitemap. These need the operator's own accounts and Cloudflare DNS access.",
    steps: [
      { n: "2.1", title: "Verify the domain in Google Search Console", status: "New",
        problem: "Not confirmed whether fireultimatehq.com is verified in Search Console (see Still open).",
        why: "Without it, there is no way to submit the sitemap, request indexing, or see which searches show the site.",
        fix: "1) Open https://search.google.com/search-console and sign in with the business Google account. 2) Add property → Domain → type fireultimatehq.com. 3) Copy the TXT record Google shows. 4) Cloudflare dashboard → fireultimatehq.com → DNS → Records → Add record → Type TXT, Name @, Content = the Google value → Save. 5) Back in Search Console click Verify (DNS can take a few minutes).",
        who: "Operator, with agent guidance.",
        done: "Search Console shows 'Ownership verified' for fireultimatehq.com.",
        gate: "Only add the TXT record. Do not edit or delete existing DNS records (email depends on them)." },
      { n: "2.2", title: "Submit the sitemap to Google", status: "New",
        problem: "Google has not been handed the sitemap.",
        why: "Submitting it gets all five pages discovered quickly and reports any page Google cannot read.",
        fix: "Search Console → Sitemaps → enter sitemap.xml → Submit. Do Step 1.6 first so the dates are right.",
        who: "Operator.",
        done: "Sitemaps shows Status 'Success' and 5 discovered pages.",
        gate: "Step 2.1 and Step 1.6 done." },
      { n: "2.3", title: "Set up Bing Webmaster Tools", status: "New",
        problem: "Bing (which also feeds DuckDuckGo and some AI search tools) has not been told about the site.",
        why: "Extra search reach for the same five minutes of work.",
        fix: "Open https://www.bing.com/webmasters → sign in → Import from Google Search Console (easiest), or add the site and verify with a DNS record → Sitemaps → submit https://fireultimatehq.com/sitemap.xml.",
        who: "Operator.",
        done: "Bing shows the site verified and the sitemap processed.",
        gate: "Step 2.1 done if using import." },
      { n: "2.4", title: "Request indexing for the key pages", status: "New",
        problem: "New pages can wait days or weeks for Google's first visit.",
        why: "The home page and /compliance are the pages that should rank first.",
        fix: "Search Console → URL Inspection → paste https://fireultimatehq.com/ → Request indexing. Repeat for https://fireultimatehq.com/compliance.",
        who: "Operator.",
        done: "Both pages show 'URL is on Google' within about a week.",
        gate: "Step 2.1 done." },
    ],
  },
  {
    id: "3", name: "Stage 3 — Check the results",
    summary: "Free tools that confirm search engines and social sites read the pages the way we intend.",
    steps: [
      { n: "3.1", title: "Rich Results Test on the home page", status: "New",
        problem: "The Organization and SoftwareApplication structured data has not been run through Google's checker.",
        why: "Errors there mean Google ignores the data silently.",
        fix: "Open https://search.google.com/test/rich-results → enter https://fireultimatehq.com/ → Test URL. Fix any errors (warnings for optional fields are fine).",
        who: "Operator or agent.",
        done: "No errors reported for either item." },
      { n: "3.2", title: "Social link preview check", status: "New",
        problem: "Not yet checked how a shared link looks.",
        why: "Chiefs share links by text and on Facebook; the preview is the first impression.",
        fix: "Paste https://fireultimatehq.com/ and https://fireultimatehq.com/compliance into https://www.opengraph.xyz (or send to yourself by text). Re-check after Step 1.7.",
        who: "Operator or agent.",
        done: "Title, description, and image show correctly." },
      { n: "3.3", title: "Lighthouse audit", status: "New",
        problem: "No speed, accessibility, or SEO score has been recorded.",
        why: "Page speed and accessibility affect ranking and how the site works on station tablets and phones.",
        fix: "Chrome → open https://fireultimatehq.com/ → right-click → Inspect → Lighthouse tab → Mobile → check Performance, Accessibility, Best practices, SEO → Analyze. Record scores on the Decisions tab and fix anything under 90 in small batches.",
        who: "Operator runs it; agent fixes findings.",
        done: "Scores recorded; SEO 100 and others 90 or higher, or each gap has a note." },
    ],
  },
  {
    id: "4", name: "Stage 4 — Grow search traffic (later)",
    summary: "Content work once the basics are verified. Start only when the operator asks.",
    steps: [
      { n: "4.1", title: "Feature landing pages", status: "New",
        problem: "One home page covers every feature, so the site can rank for only a few searches.",
        why: "Separate pages can rank for searches like 'NERIS reporting software' or 'fire apparatus maintenance tracking'.",
        fix: "One page each, starting with NERIS incident reporting, CAD dispatch integration, and apparatus maintenance. Each gets its own title, description, canonical, sitemap entry, and links from the home page features grid. Only describe features that are live.",
        who: "Operator approves wording; agent builds.",
        done: "Pages live, in the sitemap, and submitted in Search Console.",
        files: "New website/<feature>.html files, website/sitemap.xml, website/index.html.",
        gate: "Operator approves each page's text." },
      { n: "4.2", title: "Frequently asked questions with FAQ structured data", status: "New",
        problem: "Common questions (NERIS deadline, NFIRS move, data separation, pricing contact) are not answered on the site.",
        why: "Answers match how chiefs search, and FAQ data can show directly in results.",
        fix: "Add an FAQ section to /compliance or a new /faq page with FAQPage structured data.",
        who: "Operator approves answers; agent builds.",
        done: "Rich Results Test shows a valid FAQ item.",
        gate: "Operator approves the answers." },
      { n: "4.3", title: "Monthly Search Console review", status: "New",
        problem: "No routine for checking what is working.",
        why: "The Performance report shows which searches bring chiefs to the site and which pages need work.",
        fix: "Once a month: Search Console → Performance (queries, clicks, pages) and Pages (indexing errors). Note anything new on this plan.",
        who: "Operator.",
        done: "Ongoing.",
        gate: "Stage 2 done." },
    ],
  },
];

const decided = [
  ["2026-12-09", "Addresses", "Use clean addresses (/terms, not /terms.html) everywhere. Cloudflare Pages serves them without a redirects file."],
  ["2026-12-09", "Hosting", "Cloudflare Pages deploys website/ from main with no build step. A push to origin/main is a live release."],
  ["2026-12-11", "Main address", "https://fireultimatehq.com/ is the main address; www redirects to it with a 301 (already set)."],
  ["2026-12-11", "Branch", "This work happens on worktree/main in /Users/jeremywichtner/CursorProjects/FireUltimate-worktree-main and pushes to origin/main after the operator approves."],
  ["2026-12-14", "Brand", "Company is Fire Ultimate HQ (trade name of Wichtner Enterprises, LLC). Product is Fire Ultimate. Page titles use the product name."],
  ["2026-12-20", "Plan", "SEO and website work is tracked on this canvas."],
];

const stillOpen = [
  ["Search Console", "Is fireultimatehq.com already verified in Google Search Console or Bing? If yes, Steps 2.1–2.3 become checks."],
  ["Google account", "Which Google account owns Search Console (business account, not a personal one, is safer long-term)?"],
  ["Share image", "Supply a 1200×630 image, or should the agent build one from the existing logo for approval (Step 1.7)?"],
  ["Feature pages", "Which three features get their own page first (Step 4.1)?"],
];

const liveNow = [
  ["/", "Home: title, description, canonical, Open Graph, Twitter card, Organization and SoftwareApplication data"],
  ["/compliance", "NERIS, NEMSIS, and data isolation page with full tags"],
  ["/sms-opt-in", "Twilio text alert sign-up page with full tags (wording registered with Twilio)"],
  ["/privacy-policy", "Privacy Policy with full tags"],
  ["/terms", "Terms & Conditions with full tags"],
  ["/robots.txt, /sitemap.xml", "Crawling allowed; five clean addresses listed (dates need Step 1.6)"],
];

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return <Text size="small" tone="secondary"><Text as="span" weight="semibold">{label}: </Text>{value}</Text>;
}

function StepCard({ s }: { s: Step }) {
  return (
    <Card collapsible defaultOpen={s.status === "Next" || s.status === "Updated"}>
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
  const tabs = ["Start here", "Stage 0", "Stage 1 — On-site SEO", "Stage 2 — Search accounts", "Stage 3 — Checks", "Stage 4 — Growth", "Decisions", "Data safety", "Parked & future"] as const;
  type T = typeof tabs[number];
  const [tab, setTab] = useState<T>("Start here");
  const stageFor: Record<string, string> = { "Stage 0": "0", "Stage 1 — On-site SEO": "1", "Stage 2 — Search accounts": "2", "Stage 3 — Checks": "3", "Stage 4 — Growth": "4" };
  const st = stages.find((s) => s.id === stageFor[tab]);
  return (
    <Stack gap={18} style={{ maxWidth: 1080, margin: "0 auto", padding: "28px 24px 64px", background: theme.bg.editor }}>
      <Stack gap={6}>
        <Text size="small" tone="tertiary">Updated December 20, 2026 evening (Chicago) · Branch worktree/main → origin/main (d34975a) · Stage 1 mostly live · Next is Step 1.6 sitemap dates</Text>
        <H1>Fire Ultimate — SEO & website optimization plan (fireultimatehq.com)</H1>
      </Stack>
      <Callout tone="info" title="Next: Step 1.6, then Stage 2">
        Refresh the sitemap dates (agent, one file), then the operator verifies the domain in Google Search Console and submits the sitemap. Answer the Still open questions on the Decisions tab first if Search Console is already set up.
      </Callout>
      <Row gap={6} wrap>{tabs.map((t) => <Pill key={t} active={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Row>
      <Divider />
      {tab === "Start here" && (
        <Stack gap={14}>
          <Text>The business website at fireultimatehq.com is plain HTML in the website/ folder. It is separate from the Fire Ultimate app and is not part of npm run build. Cloudflare Pages publishes it from main within about a minute of a push.</Text>
          <H3>Live now (checked December 11 and December 20, 2026)</H3>
          <Table headers={["Address", "What is there"]} rows={liveNow} striped />
          <H3>The stages</H3>
          <Table
            headers={["Stage", "Purpose", "Steps", "Mostly done by"]}
            rows={[
              ["1 — On-site SEO", "Tags, sitemap, robots.txt, clean addresses, share image", "1.1–1.7", "Agent"],
              ["2 — Search accounts", "Google Search Console and Bing, sitemap, request indexing", "2.1–2.4", "Operator, with guidance"],
              ["3 — Checks", "Rich results, link previews, Lighthouse", "3.1–3.3", "Either"],
              ["4 — Growth (later)", "Feature pages, FAQ, monthly review", "4.1–4.3", "Both"],
            ]}
          />
          <Callout tone="warning" title="Hard rules">
            A push to origin/main changes the live website. Push only after the operator approves. Do not change the Twilio consent wording or the text message examples on sms-opt-in.html. Edit public/ legal pages to match website/ legal pages.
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
            ["Push equals release", "Cloudflare Pages deploys website/ from main. Every push to origin/main is live within about a minute. Get operator approval first."],
            ["Check after every push", "Run the live check in Step 1.3 and confirm all addresses return 200."],
            ["Twilio wording is locked", "The consent text and the confirmation, HELP, STOP, and START messages on sms-opt-in.html are registered with Twilio. Changing them can break the text messaging registration."],
            ["Two copies of legal pages", "Privacy, Terms, and Text Alerts also live in public/ for the app. Edit both copies together."],
            ["DNS: add only", "For Search Console or Bing, add a TXT record. Do not edit or delete existing records; email for support@fireultimatehq.com depends on them."],
            ["No app data here", "website/ never reads department data and has no server code. Tenant data is not involved."],
            ["No secrets", "No keys or passwords in website/ files or in chat. Verification codes go only into Cloudflare DNS."],
            ["Truthful claims", "Describe only features that are live in the app. Do not claim certifications the company does not hold."],
          ]}
          striped
        />
      )}
      {tab === "Parked & future" && (
        <Table
          headers={["Item", "Why it waits"]}
          rows={[
            ["Blog or news section", "Useful for ranking later, but needs regular writing. Revisit after Stage 4."],
            ["Google Business Profile", "Only if the company wants a public business address listed."],
            ["Analytics on the website", "Search Console covers search traffic. A visitor analytics tool would need a Privacy Policy update first."],
            ["Online demo request form", "The site uses email links today. A form needs a server or form service and spam protection."],
          ]}
          striped
        />
      )}
    </Stack>
  );
}
