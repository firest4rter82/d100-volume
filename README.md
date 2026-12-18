# D100 Template: Dream 100 personalized gift platform

A self-hosted **Dream 100 (D100)** system for email/SMS agencies. You enter a prospect brand (website, contact name, optional brief), press **Generate**, and the system builds a complete, on-brand gift package for that brand and hosts it on its own page, for example \`https://acme.yourdomain.com/\`. You then send the prospect the link (often with a short walkthrough video).

This repository is a clean template. It contains **no accounts, keys, domains or personal details**. Every agency-specific value is an obvious placeholder such as \`YOUR_AGENCY_NAME\`, \`YOUR_FOUNDER_NAME\`, \`yourdomain.com\` or \`YOUR_D1_DATABASE_ID\`.

> If you are an AI coding assistant (Claude, etc.), read [CLAUDE.md](CLAUDE.md) first.

---

## 1. What one gift contains

| Deliverable | What it is |
|---|---|
| **4-step pop-up** | The brand's email/SMS signup pop-up: step 1 offer/quiz, step 2 email, step 3 SMS, step 4 success. Soft brand-colour gradient background made in code, with an AI corner render of the brand's real product in the top-left and bottom-right corners. |
| **8 welcome emails** | The welcome flow. Emails 2 and 8 are founder letters (text-led, using the uploaded founder photo). Every other welcome email has an AI image hero. |
| **15 monthly campaigns** | A campaign calendar for next month, built from the welcome-email design library and varied by angle, product and layout. Every campaign has an AI hero. |
| **Gift landing page** | A hosted, on-brand page for the prospect: personal note, the pop-ups, the welcome emails and campaigns (preview in Desktop / Mobile / Copy views), an optional walkthrough video, the agency offer, a booking calendar and reply links. |
| **Package preview image** | A shareable preview image of the package. |

The dashboard also tracks opens and engagement per gift, and has a **Spend & Stats** view with AI spend per gift.

## 2. End-to-end pipeline

1. **Create gift** in the dashboard (\`https://app.yourdomain.com\`): brand name, website, first name, email, optional brief, optional founder photo and logo.
2. **Scrape** the prospect's store (\`src/scrape.js\`, \`src/scrape-page.js\`, headless browser via the Browser Rendering binding): products, images, colours, fonts, logo, policies, FAQs, reviews. A plain-fetch fallback recovers theme data when the headless browser is geo-blocked.
3. **Brand brief / ICP**: the brand's catalogue, positioning, audience and policies are summarised into a brief (\`src/brand-intel.js\`, \`src/brief-offer.js\`, \`src/icp-text.js\`). When the site has no FAQs, the copy model writes likely customer questions itself.
4. **Asset library**: product images are downloaded, labelled and scored (\`src/assets/*\`), preferring close-ups of the real product.
5. **Generate** (one run builds everything): pop-up corner renders, the 6 Muse hero scenes, the 4 pop-up steps, 8 welcome emails, 15 campaigns, the gift page and the package preview. The cron trigger (\`* * * * *\`) keeps a run moving even if the dashboard tab is closed, and failed steps are retried automatically.
6. **Self-QA** (\`src/design/library/selfqa.js\`, \`content-qa.js\`, \`struct-qa.js\`, Haiku vision checks): layout, contrast, logo, hero and copy checks. Unresolved problems are shown as notes on the dashboard.
7. **Review and publish**: preview the gift, add a Loom link if you want, then publish. Drafts are not public.
8. **Track**: opens and engagement are recorded (\`src/tracker.js\`, \`src/open-filter.js\` filters bots, link previews and your own logged-in visits) and optional Slack alerts fire on real prospect opens.

### Image rules built into the code
- Heroes are **Muse-only** scenes (\`meta/muse-image\` through OpenRouter). No blending, framing, cut-outs or pack shots.
- Each gift makes **6 Muse hero scenes**, one each for welcome emails 1, 3, 4, 5, 6 and 7. Campaigns reuse those scenes, spread out, never back to back, with a per-scene reuse cap.
- A failed scene gets 2 tries, then the next product, then one description-only Muse try.
- Founder-letter emails use the uploaded founder photo.
- Pop-up corners are an AI render of the real product, checked with the pop-up's own cut-out test before acceptance. A pop-up step missing a corner fails self-QA.
- Only founder letters may be text-only.

## 3. Models (all through OpenRouter)

| Model | Used for |
|---|---|
| \`deepseek/deepseek-v4.1-flash-1017\` | Copywriting: pop-up copy, welcome and campaign copy, FAQ writing, brand summaries |
| \`meta/muse-image\` | Hero scenes and pop-up corner renders |
| \`anthropic/claude-haiku-5.5\` | Planning / art direction, layout choice, vision QA of images and renders |

Set \`OPENROUTER_API_KEY\` as a Worker secret. Model ids are constants in the code (\`src/generate.js\`, \`src/design/library/scene-kit.js\`, \`src/design/library/haiku.js\`); search for them if you want to swap models.

## 4. Architecture and file map

One Cloudflare Worker serves the dashboard, the API, static assets and every gift page. Routing is by Host header: \`app.yourdomain.com\` is the dashboard, \`{slug}.yourdomain.com\` is that prospect's gift page.

\`\`\`
src/
  index.js                 Worker entry: router, dashboard API, gift pages, cron
  auth.js                  Dashboard login (ADMIN_PASSWORD_HASH, signed session cookie)
  db.js                    D1 queries (prospects, jobs, events)
  sender.js                YOUR agency identity: founder name, agency, email, booking link, headshot
  copy.json                Fixed sales copy on the gift page (offer, steps, pillars)
  scrape.js, scrape-page.js, browser.js   Store scraping (Browser Rendering + fetch fallback)
  brand-intel.js, brief-offer.js, icp-text.js   Brand brief and ICP
  assets/                  Product image ingest, labels, palette, bundle/multipack rules
  generate.js              Text model calls (DeepSeek via OpenRouter)
  pipeline.js, pipeline-v6.js, task-retry.js, job-finish.js   Generate job orchestration, retries
  design/library/          Design system ("design library"):
      orchestrate.js, planner.js, director.js, art-director.js   planning and art direction
      scene-kit.js, scene-check.js, scene-map.js, scene-setting.js   Muse scenes and pop-up corners
      render-popups.js, popup.js   pop-up rendering and corner placement QA
      sections*.js, catalogue.js, assemble.js, page.js   email sections, assembly, rendering
      campaigns.js, campaign-reuse.js, campaign-copy.js   campaign calendar
      selfqa.js, content-qa.js, struct-qa.js, review.js   QA
      usage.js, gift-budget.js   AI spend accounting and budget
  design/skill/            Design rules and few-shot examples used in prompts
  knowledge/               Copy, colour, image and anti-pattern rules used in prompts
  templates/popup/, templates/welcome/, templates/blocks/   Pop-up, welcome and block templates
  render.js                Gift page data + rendering
  tracker.js, open-filter.js   Open tracking and bot/owner filtering
  integrations.js          Optional Slack / Close CRM notifications
  free-design/             The older single-email "free design" reply page (separate feature)
templates/                 Nunjucks templates for the gift page (page.njk) and free-design page
static/                    Agency logo/icon/lockup placeholders, founder placeholder photo, fonts, social icons
schema.sql                 D1 schema
scripts/build.mjs          Builds dist/worker.js (nunjucks precompile + esbuild)
scripts/test-*.mjs         Test suite (npm test)
wrangler.jsonc             Worker configuration (bindings, routes, cron, vars)
\`\`\`

Storage:
- **D1** (\`DB\`): prospects/gifts, generation jobs, tracking events.
- **KV** (\`KV\`): images (\`/a/<key>\`), published pages, brand reads, job checkpoints, spend records.
- **Browser Rendering** (\`BROWSER\`): scraping and rendering emails/pop-ups to images for QA.
- **Workers AI** (\`AI\`): image helpers.

## 5. Cloudflare setup and deployment

Requirements: a Cloudflare account on the **Workers Paid** plan (Browser Rendering, higher CPU limits and cron triggers), a domain on Cloudflare DNS, Node.js 20+, and an OpenRouter API key with credit.

\`\`\`bash
npm install
npx wrangler login

# 1. Create storage
npx wrangler d1 create d100-gifts
npx wrangler kv namespace create d100-gifts
# Put the returned ids into wrangler.jsonc (YOUR_D1_DATABASE_ID, YOUR_KV_NAMESPACE_ID).

# 2. Set your domain in wrangler.jsonc: routes and vars GIFT_DOMAIN / APP_HOST / COOKIE_DOMAIN.

# 3. Create the schema
npx wrangler d1 execute d100-gifts --remote --file schema.sql

# 4. Secrets
npx wrangler secret put OPENROUTER_API_KEY
python3 scripts/set-password.py --print-hash | npx wrangler secret put ADMIN_PASSWORD_HASH   # enter your dashboard password
openssl rand -hex 32 | npx wrangler secret put SESSION_SECRET
# optional:
npx wrangler secret put SLACK_WEBHOOK_URL
npx wrangler secret put CLOSE_API_KEY
npx wrangler secret put CLOSE_WEBHOOK_SECRET

# 5. Build and deploy
node scripts/build.mjs
npx wrangler deploy
\`\`\`

DNS / domains:
- \`app.yourdomain.com\` is a Workers Custom Domain (dashboard).
- \`*.yourdomain.com/*\` is a zone route to this Worker, so every gift gets \`{slug}.yourdomain.com\` with no per-gift DNS. A wildcard DNS record (\`*\`) proxied through Cloudflare must exist on the zone.
- If another Worker also uses hosts on the same zone, give that host a more specific route or custom domain.

Local development:
\`\`\`bash
cp .dev.vars.example .dev.vars     # local-only values
node scripts/build.mjs
npx wrangler dev --local
\`\`\`

Tests: \`npm test\`.

## 6. Agency customization checklist

| Placeholder / file | Change to |
|---|---|
| \`src/sender.js\` | Founder name, first name, agency name, reply email, booking link (\`calendly_url\`, works with Calendly or Cal.com), headshot path |
| \`static/agency-logo.webp\`, \`static/agency-logo.png\`, \`static/agency-lockup.webp\`, \`static/agency-icon.png\` | Your agency logo, lockup (logo + tagline) and favicon, same file names and similar proportions |
| \`static/founder.jpg\` | Your founder headshot (square, about 800x800) |
| \`src/copy.json\` | Your offer and sales copy on the gift page |
| \`src/sender.js\` \`DEFAULTS\` | Default gift headline and offer wording |
| \`wrangler.jsonc\` | Worker name, D1/KV ids, your domain in routes and vars |
| \`src/free-design/core.js\` | \`FD_BOOK_URL\` booking link and \`FREE_DESIGN_LOOM_URL\` (optional video) for the free-design reply page |
| Text \`YOUR_AGENCY_NAME\` anywhere | Your agency name (search the repo) |

Search the whole repo for \`YOUR_\` and \`yourdomain\` to find every placeholder.

## 7. Optional integrations
- **Slack** (\`SLACK_WEBHOOK_URL\`): alerts when a prospect opens a gift.
- **Close CRM** (\`CLOSE_API_KEY\`, \`CLOSE_WEBHOOK_SECRET\`, \`CLOSE_DREAM100_STATUS_ID\`): links gifts to Close leads and moves opportunities. Leave unset if you do not use Close.

## 8. Notes
- Never commit \`.dev.vars\`, \`.secrets/\` or API keys. They are git-ignored.
- Generated gifts are mock-ups built from the prospect's public website.

---

## Appendix: operations notes from the original project

The notes below (build, deploy, local dev, limits, quality gate and edge-case fallbacks) are kept from the original project README.


> **Start here:** this branch (`live-worker-2026-12-10`) is a copy of the Worker live in Cloudflare (v211). See [docs/WORKING-ON-THE-WORKER.md](docs/WORKING-ON-THE-WORKER.md) for how to run, test and deploy.

This is a mini CRM and gift-page builder for Dream 100 outreach. One Cloudflare Worker (`d100-gifts`) serves:

- **`app.yourdomain.com`**: the password-protected dashboard. It has a prospect list with sent and open tracking, plus a new gift / edit form.
- **`{slug}.yourdomain.com`**: each published gift page, with `/demo` for the Loom-recording view (Mobile/Desktop toggle).

Everything runs on Cloudflare: Workers, D1, KV, Workers AI and Browser Rendering. Nothing depends on Grok Bot.

## How it works

| Piece | Where |
|---|---|
| Prospects + events (opens, scroll, clicks) | D1 `d100-gifts` (`schema.sql`) |
| Uploaded/scraped images, published pages | KV `d100-gifts` (`img_*` keys served at `/a/<key>`, pages at `page:<slug>`) |
| Brand scrape (logo, favicon, colours, fonts, products, About text) | `src/scrape.js`: Browser Rendering first, plain-fetch fallback |
| Handwritten note | `src/note.js`: Workers AI `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, facts-only prompt, always editable |
| Sample designs for empty slots | `src/samples.js` + `src/placeholders.js`: rendered by Browser Rendering, 4–6 per request |
| Campaign calendar presets (15/month, real dates) | `src/presets.js` |
| Gift page template | `templates/page.njk` + `page.css` + `page.js.txt` (precompiled Nunjucks) |
| Dashboard | `src/dashboard/*` (vanilla JS SPA, no build step besides bundling) |
| Auth | `ADMIN_PASSWORD_HASH` secret (salted PBKDF2, never the plain password; `scripts/set-password.py`), HMAC-signed `hg_session` cookie on `.yourdomain.com`. Opens from a browser that's signed in to the dashboard are ignored. |
| Open alerts | Set the `SLACK_WEBHOOK_URL` secret to post on every open (not set yet) |

Routing: `app.yourdomain.com` is a Worker custom domain. A wildcard DNS record (`*` AAAA `100::`, proxied) and the route `*.yourdomain.com/*` send every other subdomain to the Worker. The route `www.yourdomain.com/*` has no Worker, so the marketing site (Pages) is untouched, and the Worker also passes the apex and `www` straight through.

`tower28.yourdomain.com` is proxied to the older `agency-gift-tower28` Worker (see `LEGACY` in `src/index.js`) until a platform page is published for that slug.

## Build

```bash
npm install
node scripts/build.mjs          # precompiles templates, bundles dist/worker.js
```

## Deploy (Wrangler)

```bash
npx wrangler login
npx wrangler deploy             # uses wrangler.jsonc (bindings, vars, routes, custom domain)
python3 scripts/set-password.py --print-hash | npx wrangler secret put ADMIN_PASSWORD_HASH   # password from env ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET      # any long random string
npx wrangler secret put SLACK_WEBHOOK_URL   # optional
```

On a fresh account, first create the storage and put the IDs in `wrangler.jsonc`:

```bash
npx wrangler d1 create d100-gifts
npx wrangler d1 execute d100-gifts --remote --file schema.sql
npx wrangler kv namespace create d100-gifts
```

and add the wildcard DNS record `*` → AAAA `100::` (proxied) on the zone.

## Deploy without Wrangler (how it was first deployed)

`node scripts/make-mcp-deploy.mjs [--secrets]` writes `scripts/mcp/deploy.gen.js`. That is a script for the Cloudflare MCP `execute` tool: it uploads `dist/worker.js` with all bindings and keeps existing secrets unless you pass `--secrets`. `scripts/mcp/*.js` holds the one-off setup scripts (storage, schema, domains).

## Local dev

```bash
cp .dev.vars.example .dev.vars   # ADMIN_PASSWORD=..., SESSION_SECRET=..., APP_HOST=localhost, COOKIE_DOMAIN=
npx wrangler d1 execute d100-gifts --local -c wrangler.local.json --file schema.sql
npx wrangler dev -c wrangler.local.json   # AI + Browser bindings are remote-only; scrape falls back to fetch
```

Then open http://localhost:8787. To test a gift host locally, send a `Host: <slug>.yourdomain.com` header.

## Limits to know

- **Workers Free plan:** 10 ms CPU per request and 50 subrequests. The heavy work (scrape, sample designs) is split into small requests to fit. If you see error 1102, move to Workers Paid ($5/mo).
- **Browser Rendering on Free:** 10 browser-minutes a day and 3 new browsers a minute. One full gift uses about 1 minute (scrape plus 27 sample designs).
- **Scraped product photos with a solid background** sit in the gift box as little photos. Transparent PNG cut-outs are trimmed and stand in the box.


## Quality gate and edge cases

After each design is rendered, the pipeline runs a quality check (`src/qa-gate.js`) and stores the result on the job so the dashboard can show **passed** or **needs a look**. It flags and, where it is safe, auto-fixes:

- Pop-up corner products smaller than the Graza target (about 18% of card width and 30% of height; the renderer sizes live cutouts to that and bumps once if they are still short). Preset Graza-style cutouts are left alone.
- A repeated hero image across campaign emails, or a hero with baked-in typography.
- Copy that does not reference the brief, ICP, or that send’s theme, or that uses generic filler.
- A missing logo/wordmark, or a missing discount pill and CTA above the fold on welcome emails and promo/urgency campaigns.
- Cropped or letterboxed product photos are trimmed in the pop-up punch; review photos still go through the existing media filters.

### Edge-case fallbacks

The pipeline continues rather than stalling. Each fallback is written to `theme.fallbacks` and shown in the QA card.

- **No reviews:** browser-rendered homepage, then on-page testimonial cards, then review apps already on the site (Okendo, plus Judge.me / Yotpo / Trustpilot / Stamped / Loox widgets in the HTML), then star ratings or press quotes, then a benefits/guarantee block built from the brand’s own policies. Reviews are never invented.
- **No usable product image:** browser fetch of `/products.json`, then the page’s `og:image`, then an AI lifestyle scene (no product compositing), then a product-free branded layout.
- **No logo:** a wordmark set in the brand’s heading font (`logo-word` / `logo-type`).
- **No founder photo:** an editorial letter under a brand lifestyle image, not a missing portrait hole.
- **Few lifestyle photos:** 2–4 bottle-free lifestyle scenes are generated (Workers AI FLUX.1 schnell, about $0.002 each) so campaign heroes are not forced to repeat studio pack shots. If the site already has three or more real lifestyle photos, nothing is generated.

Put real shipping cutoff dates in the brief; the calendar will not invent them from the store.
