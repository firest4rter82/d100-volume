# YOUR_AGENCY_NAME Gifts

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
