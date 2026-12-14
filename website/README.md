# fireultimatehq.com business website

Plain HTML and CSS with no build step. It's separate from the Fire Ultimate app (`src/`, `server/`) and isn't part of `npm run build`.

- Hosting: Cloudflare Pages project connected to this GitHub repo, production branch `main`, **build command empty**, **build output directory `website`**. Custom domains: `fireultimatehq.com` and `www.fireultimatehq.com`.
- Pages: `index.html` (home), `compliance.html` (NERIS/NEMSIS & data compliance), `privacy-policy.html`, `terms.html`, `sms-opt-in.html` (Twilio A2P 10DLC registration pages).
- SEO files: `robots.txt` and `sitemap.xml` (using clean Cloudflare Pages URLs without `.html`).
- The legal pages also exist in `public/` so they load on every department's app address. When you edit one copy, edit the other to match.
- The consent text and the confirmation, HELP, STOP and START messages on `sms-opt-in.html` are what was registered with Twilio. The app's Settings > Notifications screen must use the same wording.
