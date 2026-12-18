# System map: what builds the emails today (checked 2026-12-10)

Checked against the code on `design-sections-t400` and the live Cloudflare settings (read only). Live = version
`a90c9fe4` (v211) at 100%, deployed 2026-12-08 from branch `live-worker-2026-12-10` (commit 40cc82a).

## Live switches (KV `design-lib:*`)
| Switch | Live value | Effect |
|---|---|---|
| `design-lib:flag` | **on** | Generate uses the design library path (below) for pop-ups, W1-W8 and campaigns |
| `design-lib:variety-flag` | not set (off) | section rotation, the t402/t404 layouts |
| `design-lib:accuracy-flag` | not set (off) | strict catalogue, product/review spread, logo check, accent read |
| Worker vars | only `OPENROUTER_API_KEY` | `ENGINE` not set, so the v6 engine is the fallback when the library flag is off |

## Generate job (src/pipeline.js, cron every minute, lease 4 min)
1. `scrape` (src/scrape.js, Browser Rendering): site, products, photos, reviews, logo, homepage screenshot.
2. `intel` (DeepSeek V3.2 via generate.js `chat`): brand intelligence JSON (ICP, voice, hero SKU...).
   Also `maybeGenerateLifestyle` (src/lifestyle-ai.js): 2-4 AI lifestyle backdrops (no product) when the scrape has
   fewer than 3 real lifestyle photos. Model `google/gemini-2.5-flash-image`. **Live.**
3. Library tasks (`libraryTaskKind` + `libraryEnabled` -> src/design/library/pipeline-lib.js -> route.js `runLibrary`):
   - brand read / catalogue (catalogue.js), image ranking (image-rank.js, Gemini Flash-Lite vision)
   - **planner.js: one DeepSeek call per flow** picks the section variants and writes the copy + catalogue ids.
     DeepSeek never writes HTML.
   - calendar.js (DeepSeek): the 15-campaign calendar; campaign-copy.js (DeepSeek): copy per campaign theme/angle
   - hero-pick.js (Flash-Lite vision): picks the W1 hero photo
   - asset-apply.js / packshot-ai.js: **one AI packshot** when the brand has no clean packshot
     (model `google/gemini-3.1-flash-lite-image`). **Live.**
   - hero-band.js / hero-ai.js: **AI outpaint or scene** when the hero photo does not fit the band
     (`google/gemini-3.1-flash-lite-image`, cached per photo). **Live.**
   - **assemble.js: the HTML.** Pure code from the section templates (sections.js / -x / -y / -z). No model writes HTML.
   - loop.js: render in Browser Rendering at 600 / 390 -> in-page runtime (page.js: logo fit, band sampling, collision
     and spacing fixes) -> selfqa.js (code gates) -> review.js vision review (vision.js `visionJson`:
     `google/gemini-2.5-flash-lite`, fallback `google/gemini-3.1-flash-lite`) -> code applies fixes (fixes.js).
4. Results stored in KV / D1, shown on the gift page.

## Older paths still in the code
| Path | Where | Reachable from Generate? |
|---|---|---|
| v6 engine: art-director.js (DeepSeek plans) + render-v6.js (composed renders + critique.js, Gemini 3.1 Flash-Lite) | pipeline-v6.js | Only when the library flag is off (it is on) |
| Legacy engine (`ENGINE=legacy`): flowPrompt / campaignBatchPrompt in generate.js | pipeline.js | No (not set) |
| Locked templates src/templates/welcome/w1-w8.js, templates/campaign | used by v6; w1.js `w1Tokens` / `offerBits` are still used by the library tokens | Partly (helpers only) |
| **Model-written HTML**: design/designer.js (default `anthropic/claude-haiku-5.5`, model is a parameter) + design/loop.js + design/review.js / compare.js (Haiku) | design/route.js -> run-set.js, endpoint `/api/design/` | **No.** Owner-only test endpoint, not part of Generate |
| welcome-v5.js, compose/ | placeholders.js / campaigns-v2.js | Only via the v6 / legacy paths |

## So, who does what today
| Job | Model / code |
|---|---|
| Brand read, ICP, briefs, all copy, calendar, section choice | DeepSeek V3.2 (`deepseek/deepseek-v3.2`, fallbacks deepseek-chat / v3.2-exp) |
| HTML design | **Code templates** (library); the model only picks which template |
| Image ranking, hero pick, vision review | Gemini 2.5 Flash-Lite (fallback Gemini 3.1 Flash-Lite) |
| AI lifestyle backdrops (weak-photo brands) | Gemini 2.5 Flash Image |
| AI packshot, hero outpaint / scene | Gemini 3.1 Flash-Lite Image |
| Nano Banana 3 (`google/gemini-nano-banana-3`) | Not in the code. Only used in the earlier lab test version (v212) |

## New on the branch (not live, all switches off)
| Piece | Module | Switch | Model |
|---|---|---|---|
| Section library t404 (126 types) | sections-z.js + assemble.js / variety.js | `design-lib:variety-flag` | none (code) |
| Layout director t405 | director.js, called in route.js before the variety pass | `design-lib:director-flag` (+ variety on) | `anthropic/claude-sonnet-5.5` (var `DIRECTOR_MODEL`) |
| Image kit t406 | image-kit.js, called in route.js after planning, before the director | `design-lib:kit-flag` | `google/gemini-nano-banana-3` (var `KIT_IMAGE_MODEL`, which also moves the hero outpaint / AI packshot calls to the same model) |
| QA gate t407 | qa-identity.js (card shows its own product's photo, name, price), page.js block 5b (packshot ground vs section colour: blend white, frame the rest), loop.js brand_match | always on in the library loop (code only) | none |
| Photo pre-flight t408 (speed) | photo-preflight.js, called in route.js once before the per-email render loop: every photo of every product the plans show (plus 12 spare products) is checked in ONE page by the same page.js tile checks; failing card photos get the product's passing photo, products with none get a same-family product that has one. If the whole catalogue has no clean packshot, the card-photo gate turns advisory (no futile re-renders; the image kit's cut-outs are the fix). Result in `status.preflight` | `design-lib:preflight-flag` or var `PHOTO_PREFLIGHT=on` | none (one render, ~1 s locally) |
| Calendar v2 t409 | calendar-angles.js, called from the pipeline's calendar task (both engines use it): month context (this month's moments, next month's moments with 1-2 lead-in sends at the end of this month, leap-year facts, category niche days), angle recipe (each row gets hook / why_now / proof_point; hype words banned), one DeepSeek rewrite for rows that still read as AI-written, then respacing (dated sends fixed; no product twice within 5 days, no tag 3 in a row). The campaign copy writer is told to argue each row's hook. Result in the job's `calendar.polish` | `design-lib:calendar-flag` or var `CALENDAR_V2=on` | DeepSeek (same calls as live, plus at most 1 rewrite call) |
| Mock promos t410 | mock-promos.js, called in route.js after campaign copy; TB-TIMER added to the top-bar options in variety.js | `design-lib:calendar-flag` (same switch as calendar v2) | none (code). Fills countdown hours, offer tiers + codes, shipping-cutoff card (real date), refer-a-friend for campaign emails, seeded from the date. Mock values for the prospect demo, never the welcome offer's number or code. Result in `status.mock_promos` |
| Model check | GET `/api/design/library/model-check?model=...` | owner session or preview token | any OpenRouter id, one tiny call |
With the kit on, the old intel-step lifestyle generator (lifestyle-ai.js) is skipped: one image budget per brand (cap `KIT_MAX`, default 8, cached per prospect in KV `design-lib:kit:<id>`, nothing made twice).

## Where future changes go
- New sections / layout rotation: src/design/library/sections-*.js, assemble.js, variety.js (switch: variety flag)
- Image kit: new module beside asset-apply.js / hero-ai.js, called from route.js after planning; replace or wrap
  lifestyle-ai.js so there is one image budget per brand
- QA gate: src/design/library/selfqa.js (code gates) + review.js (vision)
- Planner data for dated / offer layouts: planner.js, calendar.js, campaign-copy.js prompts
- Never touched by library work: pipeline-v6.js, render-v6.js, art-director.js, templates/ (except the w1 helpers)
