---
name: dtc-email-design
description: Design on-brand, unique, QA'd DTC ecommerce emails and email flows (welcome flow, campaigns, offer emails) from a brand's real website, reviews and photos, then render, audit and fix them until they hold up at "Graza level". v2 covers brand research, brand system, image and review sourcing, copy, a layout library, flow frameworks, email-safe build rules and a measurable QA loop. Use when asked to design, rebuild or polish a marketing email or flow for a Shopify/DTC (or local retail) brand, when automated output looks generic, or when an email must match a reference. Needs a shell, Node 18+, and headless Chromium (Puppeteer or Playwright).
---

# DTC Email Design v2 (research -> system -> build -> render -> audit -> fix)

Quality here is **judgement applied per email with eyes on every render**, not a template. A template only carries structure.
What makes an email look on-brand and QA'd is (1) real brand material (colours, type, photos, reviews, voice), (2) a small locked system built from it, (3) a framework that gives each email one job, and (4) a render-look-fix loop that is allowed to say "no".

Typical effort once assets exist: 5-10 min per email, 3 passes. A brand starting from scratch (research, images, reviews, system) adds 20-40 min once, then every later email of that brand is fast.

## 0. Files in this kit

| File | What it is |
|---|---|
| `SKILL.md` | This guide. Read sections 1-3 first, then the section for the step you are on. |
| `intake.mjs` | `node intake.mjs https://brand.com` -> `intake/intake.json` + screenshots: colours (CSS vars, hex frequency, computed styles), `@font-face` files, logo candidates, nav, socials, review widget detection, Shopify `products.json` with the catalogue filters applied. A starting point, not a substitute for looking. |
| `render.mjs` | The QA workhorse. Renders full 2x PNG + slices (+ `--mobile` 390px), runs the automated audit (clipped text, overflow, widows, contrast, soft images, placeholders, bad links, button alignment), and has helpers: `--sample` (hero band colour), `--palette`, `--sheet` (contact sheet), `--bake` (bake the hero blend into a JPEG), `--wave` (section divider PNG), `--contrast`. |
| `starter-template.html` | A complete 600px, table-based, mobile-aware welcome email skeleton with `{{PLACEHOLDERS}}` and all tokens. |
| `snippets.html` | A renderable **catalogue of reusable section blocks** (hero variants A-E, bridge, product displays, review blocks, versus, steps, recipe card, gift tiles, FAQ thread, founder letter, transitions, code reminder, footers). Copy rows into your email. |
| `prepare-for-esp.mjs` | Resolves CSS variables, turns `.btn` links into bulletproof table buttons, inlines CSS (needs `npm i juice`), prefixes image URLs, and prints a ship report (Gmail 102KB clip, data: URIs, inline SVG, placeholders). |
| `icons/` | 48px transparent PNG social icons (instagram, tiktok, pinterest, facebook, youtube, x) in `-white` and `-dark`. Upload them to your image host. |
| `examples/` | Worked examples: Graza W1-W8 sheet, Rabba pass-1 vs final, Rabba social carousel, Curie W1 vs Graza W1, a filled starter preview, and `worked-examples.md` (public brand facts, token sets, defect log). |

## 1. The 12 rules (everything else is detail)

1. **Ground everything in the scraped site.** Reviews, names, ratings, stats, prices, deadlines, founder facts, FAQ answers and people come from the scrape and are used as scraped.
2. **Study before designing.** Read the brand (and the owner, if you have a call or notes) before writing a word or choosing a colour.
3. **One small locked system per brand**: base / surface / ink / pop colours, a display font + body font, one button spec. Reuse it verbatim across a flow.
4. **Each email has one job** (framework in section 9) and a distinct look: rotate hero style, product display, transition and background so no two emails feel alike.
5. **Offer first**: welcome and promo sends open with an offer callout. Non-promo sends never show a code anywhere.
6. **Hero**: band colour **sampled from the photo** so photo and band melt together; light, short scrim only where copy needs it; copy never over the product; one CTA.
7. **One real photo per slot.** No collages, split images, banners or screenshots with baked-in text, no merch heroes, no soft/upscaled photos.
8. **Every section has its own CTA**, and every CTA is the same solid high-contrast pop-colour button. Shop Now buttons sit on one line across cards.
9. **No glows, drop shadows, blue-tinted tiles, blur-fade "AI" transitions or empty decorative shapes.** Products sit on paper or sand only.
10. **Centre section subheadings** above centred content. Never a left-shifted label over a centred card.
11. **Every email ends with a code reminder (promo only) then the identical footer** with real nav and social icons for the networks the brand actually has.
12. **Render, look at every slice, fix, repeat.** Automated audit lists must be empty and the visual checklist must pass before anything ships.

## 2. Workflow at a glance

| Phase | Output | Time | Section |
|---|---|---|---|
| 0. Plan | 6-10 line plan: subject, preheader, framework, hero photo, headline, sections, products, reviews, CTAs. **Show it for confirmation before hand-building.** | 3 min | 9 |
| 1. Research | `brand.md` (voice card, ICP card, facts) + `intake.json` + screenshots | 15-25 min (once per brand) | 3 |
| 2. System | tokens, fonts, logo (light + dark), button spec | 5 min (once) | 4 |
| 3. Assets | chosen photos (cropped), review ledger, product list | 10-20 min (once, then top up) | 5, 6 |
| 4. Copy | all copy written, grounded, subject + preheader | 5 min / email | 7 |
| 5. Build | `email.html` from starter + snippets | 5-10 min | 8, 9, 10 |
| 6. QA loop | `qa/i1..iN`, defect log, `email.png` | 3 passes | 11 |
| 7. Deliver | `email.png`, preview, `notes.md`, ESP file | 3 min | 12 |

Kickoff brief (what to ask for or assume): brand URL; which email(s) (W1..W8, a campaign theme, or "welcome flow"); offer and code (or "no offer"); anything the owner said (call transcript, notes); constraints (approved review sources, AI imagery allowed or not, "words to avoid"); where it will be sent (ESP, or image deliverable only).

### 2.1 Setup

```bash
mkdir -p work/<brand>/<email> && cd work/<brand>
cp /path/to/kit/{render.mjs,intake.mjs,prepare-for-esp.mjs} .
cp -r /path/to/kit/icons .
cp /path/to/kit/starter-template.html <email>/email.html
npm init -y >/dev/null
npm i puppeteer                                   # bundles Chromium (option A)
# or: npm i playwright && npx playwright install chromium
# or: npm i puppeteer-core && export CHROME_PATH=/usr/bin/google-chrome   (system Chrome)
npm i juice                                       # only needed for prepare-for-esp.mjs

node intake.mjs https://brand.com --out intake    # see section 3
node render.mjs <email>/email.html --tag i1 --mobile
```

`render.mjs` options: `--out qa --width 600 --scale 2 --slice 900 --selector .email --min-font 11 --chrome <path> --mobile [shrink|reflow]`. Exit code is 2 while any **blocking** audit list is non-empty.

---

## 3. Brand research (do this first; it is 80% of "on-brand")

Goal: a one-page `brand.md` you could hand to a designer: colours, fonts, logo, voice card, ICP card, best assets, hard facts. If you cannot fill a line, say so; do not guess.

### 3.1 Pages to read (in this order)

| Page | What to extract |
|---|---|
| Homepage (desktop **and** mobile screenshot, `intake.mjs` saves both) | Hero style, section rhythm, dominant colours, button shape, headline voice, announcement-bar offer |
| Best-selling collection / 2-3 product pages | Real product names, prices, pack sizes, descriptions (usage facts), packaging colours, review widget |
| About / Our Story (`/pages/about`, `/our-story`) | Founder name, real story, founder photo, mission, tagline |
| FAQ / Shipping & returns | Real Q&A for the FAQ email, free-shipping threshold, guarantees |
| Reviews (on-site widget, product pages) | See section 6 |
| Footer | Real nav labels, social links, tagline, legal line, address |
| Instagram / TikTok profile (public) | Tone in the wild, what photography looks like, hashtags, product naming slang |
| Existing emails (sign up with a throwaway address, or Milled-style archives) | What the brand already sends: layout, offer, voice. Match the **brand**, not their template quirks |
| Owner call / notes | Section 3.7 |

Take screenshots at 1440 and 390px. Colour and mood are judged by eye first, extracted second.

### 3.2 Extracting real colours (never eyeball hex from a screenshot)

Order of trust:

1. **CSS custom properties** in the theme (`:root{--color-brand:#D1E030;...}`). `intake.mjs` lists them (it filters out review-widget variables). Names like `--color-brand`, `--color-text`, `--color-background` map almost 1:1 to pop / ink / paper.
2. **Computed styles of real elements** (`intake.mjs` reads them with a browser): `body` background and text, `h1`, header and footer backgrounds, the primary button (background, text, radius, font, case, letter-spacing). In DevTools: select the element -> Computed -> `background-color`.
3. **Hex frequency** across the stylesheets (`intake.mjs` prints the top 16). Ignore `#fff`/`#000` and widget colours; the brand colours usually appear 5-40 times.
4. **Packaging and product photos** (`node render.mjs --palette photo.jpg`): the packaging colour is often the brand's real pop colour even when the site is neutral.
5. **Logo file** fill colours (open the SVG, read `fill`).

Cross-check with screenshots: does the extracted palette look like the site? If the brand has a loud accent that only appears on a few buttons (lime, yellow, red), that is your pop colour.

Output a **candidate list** with usage notes, then decide roles in section 4. Example (public Graza data from the intake script: brand `#D1E030` lime, text `#3C422E` deep olive, background `#F6E6D9` cream, highlight `#FFF4EC`) -> pop = lime, ink = olive, paper = cream/highlight, deep section = olive.

### 3.3 Finding the fonts

1. `intake.mjs` prints every `@font-face` (family, weight, resolved file URLs) and the font families declared most often. The first declared family on `h1` (browser-computed) is the display face; on `body`, the body face.
2. Where fonts hide: Shopify theme assets (`cdn.shopify.com/.../assets/*.woff2`), `fonts.googleapis.com` links, Adobe Fonts / Typekit (`use.typekit.net`), Fonts.com, self-hosted `/fonts/`. DevTools -> Network -> filter `font` -> reload shows what actually loaded.
3. **Licensing**: if the font is a commercial face (ITC Garamond Condensed, GT Alpina, Apercu...), you may use the loaded files in **pitch preview images** (PNG renders) but never ship or redistribute the files in an email you hand to a client. For live sends use a style-matched fallback and say so in `notes.md`.
4. Fallback ladder (style-matched, free):

| Brand font style | Fallback (Google Fonts) |
|---|---|
| geometric / grotesk sans | Hanken Grotesk |
| humanist / friendly sans | Montserrat (also a common real site font), Nunito Sans |
| classic / editorial serif | Libre Caslon Text, Source Serif 4, Fraunces |
| soft / rounded / chunky serif | Young Serif |
| condensed display | Barlow Condensed |
| typewriter / mono accent | IBM Plex Mono |

Always end the stack with a web-safe font (`Georgia, serif` or `Arial, sans-serif`). In email, only Apple Mail (and a few others) load web fonts; Gmail and Outlook use the fallback, so **the design must still work in Georgia/Arial**. Check by temporarily removing the font import and re-rendering.

### 3.4 Logo

- Prefer the **SVG** from the header (inline `<svg>` in `<header>` or an `.svg` src). `intake.mjs` writes inline header SVGs to `intake/header-svg-N.svg` and lists `<img>` logo candidates.
- Make a **light and a dark version** (swap `fill`), export as PNG at 2x the display width (display 120-190px wide, file 240-380px) because SVG is not safe in Gmail.
- Trim transparent padding; check that it is a real transparent PNG (not white box) on your band colour; check it on both the light header and the dark footer.
- No SVG? Use the largest PNG, never a screenshot. If the logo is a wordmark in a licensed font, a text-set fallback is a last resort and must be flagged.

### 3.5 Tone-of-voice analysis (the step that makes copy sound like them)

Collect 30-50 real lines: homepage headlines, product names and taglines, About paragraph, 5 FAQ answers, 10 review lines, 10 Instagram captions, existing email subject lines and CTAs. Then fill the **voice card**:

| Field | How to fill it | Example (public Graza observations) |
|---|---|---|
| Vocabulary (10-15 words they actually use) | Count recurring nouns/verbs | squeeze, drizzle, sizzle, pan, plate, fresh, never bland |
| Product naming style | Literal vs invented, quotes/capitals | "Drizzle", "Sizzle", Title Case nicknames |
| Sentence length | Average words/sentence; fragments? | Short. Fragments. "Always Fresh. Never Bland." |
| Person and register | we/you/I; formal-casual 1-5 | Casual 4, second person, food-nerd confidence |
| Humour / attitude | none, dry, playful, earnest | Playful, a little cheeky, never zany |
| Punctuation / casing | em dashes? exclamation marks? emoji? sentence vs Title Case | Title Case headlines; no exclamation marks |
| Proof style | numbers, awards, customer lines, ingredient facts | Specific usage and ingredient facts |
| Words they would never say | from what is absent | corporate "solutions", "elevate" |

Write **5 sample lines in their voice** (a headline, a subhead, a product line, a CTA, a footer tagline) and check each against the site. If a line could sit on any other brand's site, rewrite it.

### 3.6 Inferring the ICP (who the email is talking to)

Signals, in order of reliability: owner statements (3.7) > review text (who they say they are, what for) > product price and format (single-serve vs family) > photography (ages, settings, occasions) > ad copy and social comments > pricing and shipping thresholds.

Fill the **ICP card** (one paragraph is enough): age range and life stage; where and when they use the product; what they are trying to avoid (hassle, lineups, waste); words they use for it; what they distrust. Then make **three decisions** it drives: headline angle (benefit, occasion or identity), photography subjects, and which proof to feature (reviews vs ingredient facts vs speed).

### 3.7 Using a sales-call transcript or owner notes (highest-value input)

Read it twice: first for facts, then for **corrections to your assumptions**. Extract:

- Who they serve and when ("24-30, friends coming over", "under condos and offices, near campuses")
- What the product is **not** ("not groceries, not full cooked family meals, not a December picnic")
- Their own phrases (verbatim candidates for copy: "a grocery store without the lineups", "open 24/7", "grab and go")
- What they hate about previous work ("the current agency's stuff feels off-brand")
- Local context (city, neighbourhood, season) and any hard dates or offers

**Worked example, Rabba (public facts + owner call):** the site says convenience store/grocery with wraps, rotisserie chicken, sushi, sandwiches and deals, open 24/7. The call added: grab-and-go, audience 24-30, stores under condos and offices, no lineups.

| Version | What I built | Why it missed or worked | Fix |
|---|---|---|---|
| v1 | "Dinner party" framing with a cooked-meal feel, hero idea of friends at a table, headline "Friends at 7. Zero cooking.", eyebrow "End-of-semester hangs, December", intro "Exams are done (or nearly)" | Product is quick grab-and-go, not a meal or dinner party; copy was college-only; eyebrow was weak; visuals not strong enough | Owner feedback: look at the real products first; keep "Zero cooking"; drop "Friends at 7"; speak to students **and** young professionals **and** young adults |
| v2 | "Full house. Zero cooking." + eyebrow "Your place. Our kitchen."; occasion pills **After exams / After work / Holiday drop-ins**; "The plan is your place. The food is around the corner."; product cards from the real specials; a three-fact proof strip (24/7 / steps from your door / no lines) under "Dinner's downstairs. Skip the lineup." | Same facts, broader audience, no wrong occasion | Shipped |

Lesson: when the owner contradicts your framing, the owner wins. Do not write a single headline before you have read what the product **is not**.

### 3.8 `brand.md` template

```md
# <Brand> (<url>)  - researched <date>
Platform: Shopify / other. ESP: ?  Review widget: Okendo / Yotpo / Judge.me / Junip / none
Colours: brand #..  accent #..  text #..  background #..  highlight #..  (source: css vars / computed / packaging)
Fonts: display <family> (<loaded file or Google fallback>), body <family>. Licensed? yes/no -> fallback used: ...
Logo: svg path / png path (light, dark). 
Voice card: (table above, 8 rows) + 5 sample lines
ICP card: ...
Hard facts: free shipping over $X, guarantee, founder name + real story (2 lines), tagline, nav labels, socials found: instagram, tiktok, ...
Best assets: hero candidates (filenames), cut-outs, founder photo, lifestyle count
Reviews found: N usable, where, widget
Owner/call notes: bullets + verbatim phrases
Do NOT: (things the brand is not, words to avoid, banned angles)
```

---

## 4. Brand system (build once, lock, reuse)

### 4.1 Colour roles

| Token | Role | Rule |
|---|---|---|
| `--ink` | text, outlines, deep section, footer | Strongest dark in the brand. Text on `--paper` must be >= 4.5:1 (aim 10+). |
| `--paper` | main background | The brand's light base (cream/white), not pure white unless the brand is white. |
| `--sand` | alternate section, product tile ground | A warm/cool neutral 4-8% darker than paper. Products sit on paper or sand only. |
| `--wash` | brand light tint (reviews / FAQ band) | A pale tint of the brand colour. Never a saturated block. |
| `--band` | hero background | **Sampled from the hero photo** (`node render.mjs --sample hero.jpg --ink "#ink"`), lightened only as far as 4.5:1 ink contrast needs. |
| `--pop` | every button, ticks, one small accent | **One** high-contrast colour. If a slice looks "too lime/yellow/red", you overused it. |
| `--on-pop` | button text | >= 4.5:1 on `--pop` (`node render.mjs --contrast "#1F2A22" "#D1E030"`). |

Sections rotate **paper -> sand -> wash -> one deep ink section** (never three tinted bands in a row, never a tint behind a product).

**Choosing the pop colour**: the brand's accent if it passes contrast against `--on-pop`; if the accent is a mid-tone (e.g. brand red), keep it with white text >= 4.5:1; if no accent exists, pick the packaging colour that contrasts most with `--paper`. Never a gradient button.

**Dark button text trap**: yellow/lime pop -> dark ink text; red/blue pop -> white text. Always run `--contrast`.

### 4.2 Type system

- Two families: **display** (headlines, prices, quotes) and **body** (everything else). A mono or italic accent is allowed as a third voice (Curie used a mono kicker) but only for kickers/labels.
- Scale (px at 600 wide): headline 38-56 (Title Case, line-height 1.0-1.08, one italic emphasis), section heading 30-38, card title 22-28, body 16-18 (line-height 1.5-1.6), small 14, labels 12-13 caps with 0.14-0.16em tracking. **Nothing under 12px** (render.mjs flags < 11; treat < 12 as a defect except legal text).
- Phone check: non-responsive clients shrink 600px to ~390 (x0.65): 16px body shows at about 10px. That is why body is never below 16 and labels never below 12.
- Italics: one emphasised phrase per headline at most.

### 4.3 Spacing, radius, lines

- Spacing scale: 8 / 12 / 16 / 24 / 36 / 48. Section padding 36-48 top and bottom; section CTA has 24-28 above and below; card gutters 12-16; outer gutters 28-40.
- Radius: 18px cards/tiles, 999px pills and buttons, 22px code card. One radius family per brand (a sharp-corner brand uses 0-4 everywhere).
- Lines: 1.5px ink outline on buttons and code card; hairlines `rgba(ink,.25)`.

### 4.4 Button spec (identical everywhere)

Pill, `--pop` fill, 1.5px `--ink` outline (omit if the brand has none), 14px bold caps, 0.12-0.14em tracking, 15x32 padding, one line (`white-space:nowrap`), label is a specific verb phrase. Primary is the only button style: no ghost, outline-only or text-only buttons (a plain text link under a button, e.g. "or order on Uber Eats", is fine).

### 4.5 Token sets from the worked examples (public facts)

| Brand | ink | paper | pop / on-pop | band / wash | Fonts |
|---|---|---|---|---|---|
| Graza | #3C422E olive | #F6E6D9 / #FFF4EC cream | #D1E030 lime / olive | deep olive footer; light green wash | ITC Garamond Condensed + GT Alpina Typewriter (licensed) -> stand-in serif + sans |
| Curie | #0B2E4F navy | #FFF9F0 cream | #FFDD6E yellow / navy | #ABDEE2 aqua band sampled from the hero photo | Fraunces + Hanken Grotesk + IBM Plex Mono (stand-ins) |
| Rabba | #2A2A2A | #FFF8EF cream | #DE1F2A red / white | #4A3B2E warm brown band sampled from an AI hero; sand #F3E8D9 | Montserrat (site font) + Young Serif (matches the chunky logo serif) |

---

## 5. Images: sourcing, choosing, treating

### 5.1 Where real images come from

| Source | How | Notes |
|---|---|---|
| Shopify catalogue | `https://<domain>/products.json?limit=250&page=N` (paginate); each product has `images[]`, `variants[].price`, `handle` (URL `/products/<handle>`), `body_html` | `intake.mjs` does this and applies the filters below. Append `?width=1600` (or strip `_small/_medium/_grande/_100x` suffixes) on the Shopify CDN for the original. |
| Homepage / collection hero banners | Screenshot + view-source `<img>`/`srcset` | Often have baked text: reject those. |
| OG image | `meta property="og:image"` | Usually 1200x630 with a logo/text lock-up: rarely a clean hero. |
| Lifestyle shots on product pages | Gallery images 2+ | Usually the best hero and review-adjacent photos. |
| Review widget photos | Customer photos inside Okendo/Yotpo/Judge.me | Real, but check rights/quality; filter below. |
| Founder / About page | Portrait | Only in founder sections. |
| Brand Drive/Dropbox shared by the owner | Ask | Always the best source if offered. |

**Catalogue filters (before choosing any product)**: drop $0 items, gift cards, samples, "custom / build-your-own" sets, PR and wholesale SKUs, hidden products, shipping-protection add-ons; drop absurd prices (>= $1000, or > $150 and > 6x the catalogue median); never use merch (hats, totes, bags, cases) as a hero or as a review stand-in.

**Image filters**: keep >= 400px wide (prefer 1200px+ for heroes), one subject, no baked-in text. Reject: promo banners, collages, split or before/after images, screenshots (height/width > 1.65), ultra-wide strips (width/height > 2), tiny thumbs, and designed review graphics (files named `Group_123`, `Frame_45`, `Rectangle_`).

**Cut-out check**: do not assume a `.png` is transparent. Open it on a coloured background (or `node render.mjs --sheet dir/` shows a checker pattern behind every image). Jagged edges, holes or halo = not a cut-out; use the clean packshot instead.

### 5.2 Contact sheet (the biggest quality lever)

```bash
node render.mjs --sheet images/ --out sheet.jpg --cols 5 --cell 300
```

Every candidate appears with filename and natural size; `LOW-RES`, `TALL` and `WIDE` flags mark rejects. **Look at it before choosing a hero.** Pick from the sheet, not from filenames.

### 5.3 Choosing the hero (score each candidate 0-2 per line; pick the highest, never below 7/10)

| Line | 2 | 0 |
|---|---|---|
| Subject clear in a 1-second glance | Product or moment obvious | Busy, ambiguous |
| Quiet area for copy / blendable top edge | Top 20% is soft, even tone | Hard horizon or busy top |
| Resolution | >= 1200px wide, sharp at 2x | < 800px or upscaled |
| Colour fit | Sampled band can be pleasant | Muddy / clashing |
| Brand fit | Looks like the brand's own shoot | Stock-like, off palette |

Use a **different hero in every email of a flow**. Weak photography? Use a clean **product cut-out on the sampled band** with one soft brand-colour shape (circle, arch, pill), never glows, shadows or empty arches (snippet hero-C).

### 5.4 Colour-sampling the hero band

```bash
node render.mjs --sample hero.jpg --ink "#1F2A22"      # prints the top-edge colour; lightens it only if ink contrast < 4.5:1
node render.mjs --sample hero.jpg --edge all           # average of all four edges
node render.mjs --bake hero.jpg --band "#DCE8D8" --paper "#FFF9F0" --top 0.18 --bottom 0.22 --out hero-baked.jpg
```

- `--band` fills the hero section background and the callout bar above it.
- `--bake` writes the blend **into the JPEG** (top edge fades from band, bottom fades into the next section colour). Use the baked file for live sends: CSS masks/gradients over images are unsupported in Gmail/Outlook. For preview PNGs, CSS gradients are fine.
- Lighten toward `--paper` only until ink contrast reaches 4.5:1; if it still fails, move the headline copy to the scrim (below) rather than darkening the band.
- On a **dark band** (Rabba's warm brown), the "scrim" is the band colour fading out over the top of the photo, **not a black overlay**.

### 5.5 Scrim rules

- Light photo, dark text: **short cream scrim** (`radial-gradient(ellipse 260px 170px at 50% 42%, rgba(paper,.45), transparent)`) behind the copy only. This is the "v3-lite" look the owner prefers.
- Dark photo, light text: band-coloured fade at the top (about 120px), photo bright below it.
- **Bad**: heavy dark gradients for contrast, full-width black overlays, glows. If you need that much help, the photo or the copy placement is wrong.

### 5.6 Crop, focal point, no cut-offs

- Export every image at **exactly the slot ratio**, at 2x display size (product tile 250x250 shown -> 500x500 file; hero 600 wide shown -> 1200 wide file). Outlook ignores `object-fit`, so CSS cropping is only a convenience for previews.
- Pick the **focal point** first (product centre, face, the food), then crop around it: keep >= 8% breathing room around the subject; heads and product caps never touch the frame edge.
- Product tiles: 1:1 or 4:5, subject centred and fully visible, `padding:0`, no letterboxing, no "screenshot in a box".
- Review photos: 4:5 for rows, 4:3 for featured; never stretch (`render.mjs` flags `stretched`).
- **Resolution check**: `render.mjs` flags `softImages` when natural width < 1.6x the display width. Fix by finding the larger original (strip CDN size params, try `?width=2000`) or choosing another photo.

### 5.7 People, AI imagery and the fallback ladder

- Real photos of real people (founder, a lifestyle shoot, customers) are fine.
- **People imagery.** Scraped photos come first. AI-generated imagery is used when the operator wants it for a piece, and it is labelled "AI-generated" in `notes.md`. Example: the Rabba sample used an AI living-room scene because the operator asked for friends in a living room and the brand had no such photography; every food photo on the page was real. Check AI heroes for warped hands, faces, labels and extra fingers at 100% zoom.

| Missing | Fallback ladder (flag the rung used in `notes.md`) |
|---|---|
| Hero lifestyle photo | real lifestyle from product gallery -> brand site/OG photo -> product cut-out on band with soft shape -> (approved only) AI scene around real products -> product-free layout (type + offer) |
| Product image | Shopify image -> OG image -> packshot from product page -> AI lifestyle scene (approved only) -> product-free layout |
| Founder photo | real About-page portrait -> skip photo, use signature block only (never a stock person) |
| Single SKU brand | one featured card (never duplicated in the same section); reuse hero/product angles across emails; show other gallery angles |
| Few assets overall | adapt the same templates (do not fork); product-forward layouts; reuse across emails is acceptable, repeating within one email is not |

### 5.8 Image checklist

- [ ] Chosen from the contact sheet, filters applied, no banners/collages/screenshots/baked text
- [ ] Hero >= 1200px wide, band sampled, blend baked for ESP
- [ ] Every image cropped to its slot ratio at 2x, subject centred and fully visible
- [ ] No image repeated within the email or as the neighbour email's hero
- [ ] Alt text written for each (describes the image for a person who cannot see it)
- [ ] Source URL and licence/permission noted

---

## 6. Reviews (real, specific, rotated)

### 6.1 Where to find them

| Source | How |
|---|---|
| On-site widgets: **Okendo, Yotpo, Judge.me, Junip, Stamped, Loox, Reviews.io, Shopify Product Reviews** | `intake.mjs` detects which one is present. Open a best-selling product page, scroll to the widget, **click "Load more" until it stops**, then copy name, stars, text, product and photo URL. DevTools -> Network -> XHR often shows the widget's JSON; read it, but never reuse private keys or tokens. |
| Product pages of the top 3-5 sellers | Reviews differ per product: collect from several |
| Google Business / Trustpilot | Only if the brand links them or the reviews are public; attribute as "Google review" |
| Amazon (brand store listing) | Public reviews with a real first name; cite "Amazon" |
| Social comments / UGC | Only with the post's author name and the brand's permission |
| Owner-supplied testimonials | Fine; attribute exactly as given |

### 6.2 Selection rules

- **Verbatim.** You may cut at a sentence boundary; you may never reword, fix grammar, merge or paraphrase. No ellipses, no mid-sentence cuts.
- **4-5 stars, 40+ characters, a complete thought.** Prefer specifics (what they cooked, how long, a before/after) over "love it!".
- **Attribution**: first name + last initial or first name only, as shown on the source ("Jordan", "Andrew R."). Stars as shown. Add the product reviewed ("Reviewed: Everyday Bottle") **and pair each review with a different real product**.
- Mix lengths: one 20-30 word featured quote, shorter secondary ones. Skip anything mentioning a competitor, health claims the brand cannot legally make, or an issue (shipping delay).
- **Customer photos**: use only when real, sharp, one subject, 4:5/4:3 uncropped faces and products; not phone screenshots, pets that are off-topic, or designed graphics.
- Keep a **review ledger** (`reviews.md`: id, name, product, text, source URL, used-in: W1, W5...). Pick unused first; never repeat a review inside an email or from the immediately preceding email. W6 (social proof) needs the strongest set, so do not spend them early.

### 6.3 Fallback ladder (never stall)

1. Enough unique reviews: rotate as above.
2. Fewer than ~10 usable: reuse across emails (unused first, never the same two in one email), vary the pairing product and layout.
3. None on the site: real reviews from another listed source (Google, Amazon, Trustpilot) with source attribution.
4. None anywhere: real **press quotes / ratings** shown on the site (exact wording, outlet named).
5. Still none: a **benefits section** built from the product's own facts ("What's inside" 3 ticks). Drop the reviews section. Flag the rung in `notes.md`.

An aggregate rating or count ("4.8 from 2,000+ reviews") may be shown **only** if the site shows it; copy it exactly (snippet reviews-rating-stats).

### 6.4 Review block rules

Stars + quote in the display font (italic is fine), attribution line in caps (name + product), card on `--paper` over `--wash`, rounded 18px, no shadows. Every review block ends with a CTA ("Shop bestsellers"). Variants in section 8.4.

---

## 7. Copy

### 7.1 Order of operations

1. Reread the voice card and ICP card (3.5, 3.6). Re-read owner notes (3.7).
2. Write the **one-line job** of the email ("Give the new subscriber the offer and the two best products").
3. Write headline -> subhead -> CTA first, then section copy, then subject and preheader last.
4. Cut 20%. Read every line aloud; delete anything that could sit on another brand's site.

### 7.2 Hero headline patterns (pick one per email; do not reuse a pattern in adjacent emails)

| Pattern | Formula | Good | Bad |
|---|---|---|---|
| Offer-led | "Here's X% off your first order." (Title Case, one italic phrase) | Graza W1: "Here's 20% off your first order." | "Welcome to the family! Enjoy savings!" |
| Fragment pair | Short fragment. Punchline fragment. | Rabba: "Full house. Zero cooking." | "The easiest way to host" |
| Product truth | State the one fact | "Two oils. That's the whole idea." | "Premium olive oil for every kitchen" |
| Occasion | Name the moment | "Your 3-step downtown dinner plan" | "Gather and enjoy" |
| Objection flip | Say what they thought | "This isn't the grocery-store bottle." | "A better bottle" |
| Question | One real question | "Can't decide? Start here." | "Looking for the perfect product?" |
| Letter opener | First-person | "Hi, I'm Andrew. Here's why I started Graza." | "Our story" |
| Direct instruction | Verb + object | "Sizzle for the pan. Drizzle for the plate." | "How it works" |

Rules: headlines unique across the flow; "Welcome" only in W1 (headline and subject); never just the brand name; break on meaning (`<br>`), no one-word last line; Title Case unless the brand voice is lowercase.

### 7.3 Eyebrow (kicker), subhead, body

- **Eyebrow** (12-13px caps, 2-5 words): a label that adds information. Good: "Your place. Our kitchen.", "Start here", "The routine". Bad: "End-of-semester hangs, December" (long, narrow, date-stamped), "Welcome" (empty), "New!".
- **Subhead**: one sentence, <= 22 words, states what + why different. Grounded in a site fact. Not a restated headline.
- **Body**: max two sentences per block, <= 45 words, 16-18px. If it needs more, it is a founder letter (section 8.6).
- **Section heading**: 3-6 words, one italic phrase. Kicker above it.

### 7.4 Product-card copy

Tag (role: "For the pan", "Weekly special", "Hot & ready") + real name + real price + one line from the product's own description (<= 14 words, a usage fact) + "Shop now" (or a specific verb: "Shop the set"). Price formats exactly as the site shows them ("$5.99", "2 for $5.99"); sale price with the real compare-at only when real.

### 7.5 CTA verbs

Specific over generic. "Shop 20% off", "Find your scent", "Shop the set", "Find your Rabba", "Order on DoorDash", "Start with the Duo", "See the routine". Avoid "Click here", "Learn more", "Submit", "Discover". One CTA per section, all labelled differently where they go to different places.

### 7.6 Subject + preheader

| Part | Rule | Examples |
|---|---|---|
| Subject | 25-50 characters; one idea; matches the hero; no ALL CAPS, no more than one emoji (or none); never starts with "Welcome" except W1 | "Here's 20% off your first order" / "Full house. Zero cooking." / "Two oils, one code" |
| Preheader | 40-90 characters; continues the subject; does not repeat it; carries the best fact or CTA | "Your place, our kitchen. Wraps, chicken, sushi and snacks, open 24/7 and around the corner." (trim to fit) |

Write 3 subject options, choose one, put the others in `notes.md` for A/B.

### 7.7 Real prices and names

Copy product names, prices, sizes and URLs from `intake.json` (not from memory). If a price or special has an end date, **write the date** and recheck it on the day (Rabba specials were valid to a stated date). Currency symbols as the site shows.

### 7.8 Banned and risky phrases

Banned: elevate, game-changer, unlock, revolutionize, seamless, curated (unless literally curation), "take it to the next level", "we're passionate about", "look no further", "treat yourself" as a lead, "in today's fast-paced world", "you won't believe", "don't miss out", "limited time only" without a real date, "best ever", "unleash". Watch: exclamation marks (one per email max, and only if the voice card allows), ALL CAPS shouting, emoji, em-dash clutter, filler adjectives (premium, high-quality, amazing).

### 7.9 Mirroring brand voice (procedure)

1. Take 3 real lines from the voice card. 2. Reuse their **nouns and verbs** (squeeze, drizzle, sizzle). 3. Match sentence length and punctuation. 4. Use their product nicknames with their capitalisation. 5. Match humour level (if the site never jokes, you do not either). 6. Keep claims at the level the site already makes.

### 7.10 Copy QA (answer yes to all)

- [ ] Could this headline only be on this brand's site?
- [ ] Every number, price, name, claim and quote traceable to `intake.json` / `reviews.md` / owner notes
- [ ] No banned phrase; code identical everywhere
- [ ] Whole sentences only (no ellipsis, no line clamps, no cut-off words)
- [ ] Welcome/founder/FAQ themes not leaking into emails that are not theirs
- [ ] Each email's CTA labels differ where destinations differ
- [ ] Founder letters synthesise the scraped story in warm first person

### 7.11 Feedback iterations (Rabba, what actually changed and why)

| Feedback | Change |
|---|---|
| "They are quick grab-and-go, not full cooked meals; look at their products first" | Rewrote around real items: wraps, shawarma, chicken, sushi, sandwiches, snacks |
| "'Exams are done' should be more professional; speak to students, young professionals and young adults" | Occasion pills After exams / After work / Holiday drop-ins |
| "Change 'Friends at 7' but keep 'Zero cooking'" | "Full house. Zero cooking." |
| "The eyebrow shouldn't be just 'End-of-semester hangs, December'" | "Your place. Our kitchen." |
| "Visuals could be better" | Regenerated the hero scene (warmer, stronger contrast); product cards from real photos; wider cards |

Social copy from the same brief: location-specific ("downtown Toronto", "steps from your condo or office"), three-beat structure ("Grab. Go. Done."), real prices and a real end date.

---

## 8. Layout library (all blocks live in `snippets.html`)

Render the catalogue once (`node render.mjs snippets.html --tag sn --out qa-snippets`) to see every block. Pick the **3-5 blocks that serve this email's job**; do not stack the catalogue.

### 8.1 Hero variants

| ID | Look | Use when | Avoid when | Notes |
|---|---|---|---|---|
| A | Band + centred copy, full-width photo below, baked blend | Default for W1/W3/W5/campaigns; real lifestyle photo with a quiet top edge | Photo is busy at the top | The Graza W1/W3 pattern. Logo -> kicker -> Title Case headline -> subhead -> code chip -> **one** CTA -> photo |
| B | Photo behind copy, light cream scrim at the top only | Strong photo with calm upper third (food, interiors) | Product occupies the upper half; photo is dark | Product sits low and is never covered. Outlook falls back to a flat band colour: always test |
| C | Product cut-out on the band with one soft shape (circle/arch) | Weak lifestyle photography; single SKU; clean transparent cut-outs | The cut-out has jagged edges or a halo | No glow, no drop shadow, no empty arches. Rotate the composition (centre, trio, angled pair) across emails |
| D | Founder split: real founder photo + letter opener | W2, founder-pick campaigns | No real named founder photo | td widths + padding must sum to the slot (content-box) |
| E | Type-only offer hero (big number on ink) | Sales, cutoff, "last day" | The offer is not real and dated | The number is the picture; one CTA |

Hero checklist: copy contrast >= 4.5:1; band blends with the photo, no seam; copy never over the product; exactly one CTA; headline unique in the flow.

### 8.2 Offer callout and code reminder

- **Offer callout** (first row, 12px caps): `USE CODE HELLO20 - 20% OFF YOUR FIRST ORDER`. Welcome, promo, sale and cutoff sends only. Deadline variant uses a real end time ("Ends Sunday midnight"). Delete the row entirely on non-promo campaigns.
- **Code reminder** (before the footer): big line "Your 20% off is waiting." + one sentence + code chip + CTA, card straddling a paper/ink split (snippet code-reminder-card). The **soft CTA card** (no code) closes non-promo sends.
- The code is **identical** in callout, hero chip and reminder. `render.mjs` does not know your code: grep the HTML (`grep -o "HELLO[0-9A-Z]*" email.html | sort | uniq -c`).

### 8.3 Product display variants (rotate these across a flow)

| Variant | Snippet | Best for | Rule |
|---|---|---|---|
| Alternating rows (image L / image R) | starter section 4 | 2-3 products with real descriptions (W1, W6) | Pre-cropped 250x250; copy cell has fixed height then button |
| 2-up grid cards | products-2up-grid | Bestsellers, deals, 4-up grows to 2 rows | **Copy cell fixed height = tallest card copy**, button row below, so Shop Now aligns even when a name wraps to two lines |
| Single featured card | product-featured-card | Single SKU, "the set", W5 spotlight | Never duplicate it in the same section |
| Horizontal strip (3 across) | products-horizontal-strip | Quick picks, under-$10, refills | Name + price only, one CTA under the strip |
| Numbered list / routine | products-numbered-list | W4 how-to, pairing | Each step paired with its real product thumb; headline never "How X works" |
| Recipe card | recipe-card | Recipe/how-to campaigns | Looks like a recipe: time/serves meta, ingredients that link to products, method steps |
| Gift-guide tiles | gift-guide-tiles | Gift guide, "for the ___" pickers | Each tile links to its own filtered collection |
| Deal cards with price badge | deal-cards | Convenience / QSR / grab-and-go | Badge in pop colour; real price and end date |

Single-SKU or small catalogue: one feature card per product section (never duplicated), pickers become benefit ticks from real facts, each email shows another gallery angle. Rich catalogue: more variety (4-up grids, other gallery angles); a product shown again uses a different image.

### 8.4 Review block variants

| Variant | Snippet | Use |
|---|---|---|
| Two stacked quote cards | starter section 5 | W1 default |
| Featured quote | reviews-featured | W5/W6; one strong 20-30 word review |
| Photo pair | reviews-photo-pair | Real UGC photos, each paired with a different product |
| Rating stats bar | reviews-rating-stats | Only when the site shows the aggregate |
| Review beside product | alternating row with quote instead of description | W3/W6 |

### 8.5 Section transitions (never the same two in a row; never blur-fades)

| Technique | How | Look |
|---|---|---|
| Colour-step band | Change the next row's `background` (paper -> sand -> wash -> ink) with 36px padding | Calm, always safe |
| Wave / arch / slant / scallop divider | `node render.mjs --wave "#above" "#below" --style wave\|arch\|slant\|scallop` -> hosted PNG, `width=600` | The Graza reference uses soft waves between sections |
| Overlapping card | Wrapper with a two-colour `linear-gradient` split; a bordered card sits across both | The code reminder card |
| Pill row | 3 occasion/benefit pills centred above a headline | Rabba's "After exams / After work / Holiday drop-ins" |
| Ticker band | Thin ink band with 3-4 real brand attributes separated by bullets | Replaces a divider; brand facts only |
| Photo-to-section blend | Hero photo bottom faded into the next section colour (baked) | Between hero and bridge |

Wave rule: the image's **top colour is exactly the section above, bottom colour exactly the section below**. A slightly wrong hex shows as a sliver. Set `line-height:0;font-size:0` on the wrapper cell so no gap appears.

### 8.6 Founder letter (W2, W8, founder picks)

Layout: no hero photo gimmicks; a warm editorial column, 16-18px body, real founder portrait (hero D or a single 48px avatar by the signature), signature block (name + role), optional "Founder picks" 2-up grid at the bottom, then CTA.
Copy: welcome -> real origin in the founder's voice -> why it matters to the reader -> thanks -> soft nudge. 4-6 short paragraphs, one pull-quote. W8 is a reminder from the founder, not a second welcome: a short, polite note that the welcome offer code expires at its real, stated time, an invitation to reply to this email with any questions, sign-off, picks, and the code card. Draws on the scraped About story. Without a named founder and photo on the site, use a product spotlight instead.

### 8.7 FAQ / SMS thread (W7 only)

Dark band, centred heading, 4 turns: customer bubble left (sand), brand reply right (pop colour), each answer 1-2 sentences taken from the real FAQ/policies; CTA directly under the thread; then reviews and one feature product. No real FAQ page? Derive 4 questions from review themes and answer **only** with facts shown on the site; drop any answer you cannot ground (fewer than 3 grounded -> use a facts card instead).

### 8.8 Footer (identical in every email of the flow)

Dark footer: wordmark (light logo), real nav labels from the header (4-5), **social icon row**, tagline copied from the site, (c) year, postal address (CAN-SPAM/CASL), Unsubscribe + Privacy.
- **Icons**: only networks the brand actually has (use `socials` from `intake.json`); minimum set for DTC: Instagram, TikTok, Pinterest where they exist, add Facebook/YouTube/X only if real.
- **Hosted PNGs**, not inline SVG (Gmail strips SVG): use `icons/<network>-white.png` (dark footer) or `-dark.png` (light footer), 48px files shown at 24px, wrapped in links to the brand's real profile URLs, with alt text.
- Footer CSS and HTML are copied verbatim into each email.
- Light-footer variant exists for light-identity brands (snippet footer-light).

---

## 9. Flow frameworks

### 9.1 Universal frame

**Offer callout -> hero -> theme section(s) -> products -> reviews -> code reminder -> footer.** The theme section changes per email; the frame does not.

### 9.2 Welcome flow: 8 emails, each with one job and its own look

| # | Theme and job | Must have | Must NOT have | Distinctive look (rotate) |
|---|---|---|---|---|
| W1 | **Offer first.** Offer callout -> hero offer -> short bridge into products -> reviews. Mirrors the Graza reference W1 | Offer callout, offer hero with code chip, 2-3 products, 2+ real reviews, code card | Brand story, About-us, founder, FAQ | Hero A, alternating product rows, 2 stacked review cards |
| W2 | **Founder letter.** Welcome the subscriber, real founder + brand history, why it matters, soft nudge to picks | Real founder photo, warm first-person letter, signature, picks grid | Pasted blog/About text, "click here on our about page" | Hero D split, letter column, picks 2-up |
| W3 | **Why choose us.** Differentiators | Versus infographic (them vs brand, ticks and crosses), lead product, facts only | SMS/FAQ thread, made-up competitor claims | Hero B or A with a different photo, versus card on sand, wave transition |
| W4 | **How to use / routine** | Brand-specific title (never "How X Works"), 3 numbered steps from real usage facts each paired with its product | Fragments under 7 words, generic steps | Numbered list on ink band |
| W5 | **Product education** on the hero product | Spotlight with 3 points from its own description, what's inside, why it works | Founder content, "Welcome" | Featured card, hero C |
| W6 | **Social proof** | Real rating stats (if shown), featured review (+ real photo), more reviews each paired with a different product, bestseller grid | Same reviews as earlier emails, FAQ | Featured review, photo pair, 2-up grid |
| W7 | **FAQ / objections** | The **only** SMS-thread email (4 turns from real FAQs), CTA under it, reviews, 1 feature product | Ungrounded answers | Dark thread band |
| W8 | **Reminder from the founder: the welcome offer expires soon** | Its own layout and hero; short polite letter; the real expiry time and code in the code card; invite a reply to this email; sign-off; picks | A second welcome, a receipt or catalogue feel, pressure beyond the real expiry | Letter column, expiry and code card, picks |

Cross-flow rules: "Welcome" only in W1; headlines unique across all 8 and never just the brand name; products and reviews vary so neighbours never lead with the same item; **every email visually unique**; footer, button and token CSS identical.

### 9.3 Uniqueness matrix (fill it before building the flow)

| Email | Hero | Product display | Transition into reviews | Background rhythm | Review layout | Hero photo | Lead product |
|---|---|---|---|---|---|---|---|
| W1 | A | alternating rows | wave | paper > sand > wash > ink | 2 cards | hero-1.jpg | #1 |
| W2 | D | picks 2-up | colour-step | sand > paper > ink | none (letter) | founder.jpg | #2 |
| W3 | B | featured + versus | scallop | paper > sand > ink | 1 featured | hero-3.jpg | #3 |
| ... | ... | ... | ... | ... | ... | ... | ... |

Rule of thumb: no two adjacent emails share hero ID, product display or transition; across 8 emails no photo and no review repeats unless assets are limited (then reuse in non-adjacent emails and flag it).

### 9.4 Campaign calendar

Plan the calendar before designing: **N sends in the chosen month** (confirm N with the owner: 15 a month is a common cadence; cap at the brand's list-health comfort), real holiday dates for **every** month (Christmas Day, New Year's Eve and every other holiday are fair game), send days chosen to fit the brand and ICP (fitness brand: Monday mornings; grab-and-go: Thursday/Friday afternoons), **never two sends on the same day**, and a mix of promo and non-promo.

Holiday anchors (verify the year's dates; moving ones marked *): Jan 1 New Year's; Jan-Feb Super Bowl*; Feb 14 Valentine's; Mar 17 St Patrick's; Easter*; Apr 22 Earth Day; May Mother's Day* (2nd Sun); Memorial Day*; Jun Father's Day* (3rd Sun); Jul 1 Canada Day / Jul 4; Aug back-to-school*; Sep Labor Day*; Oct Canadian Thanksgiving* / Halloween Oct 31; Nov Black Friday*, Cyber Monday*, US Thanksgiving*; Dec Hanukkah*, Dec 24-25, Boxing Day Dec 26, Dec 31.

Archetypes (design **and** write each around its exact theme):

| Archetype | Body blocks after hero | Borrow from | Offer? |
|---|---|---|---|
| Product spotlight / seasonal | story + product rows + reviews | W3 / W1 | optional |
| Recipe / how-to / pairing | story + recipe card or steps + rows + reviews | W4 | no |
| Reviews / community | featured review + review cards + grid | W5 / W6 | no |
| Gift guide | story + "for the ___" tiles + grid + reviews | W6 | optional |
| Comparison / education | story + facts/versus + steps + rows | W3 | no |
| Myth-busting / FAQ / urgency | thread or list + grid | W7 | cutoff only |
| Founder pick | letter + picks + reviews (real named founder only) | W2 / W8 | no |
| Sale / bestseller | offer hero + 4-up grid + reviews | W1 / W6 | yes |
| Shipping cutoff | hero E + real deadline bar + best-for-gifting grid | W1 | yes |
| Refill / replenish | story + grid + reviews | W6 | optional |

A recipe email must look like a recipe; a gift guide like a gift guide; a cutoff email has a real deadline. The visual system (type, buttons, band hero, footer) stays locked while body layout borrows the closest welcome block.

**Offer rule**: a code appears only on welcome, promo, sale or cutoff sends. Other campaigns end with the soft CTA card and show no code anywhere (including the callout).

### 9.5 Other flows (same system, different jobs)

Abandoned cart (cart item as hero, one objection answered, one review, no discount first), post-purchase (use/care steps, cross-sell), winback (founder note + best-seller + incentive), browse abandon (product + reviews). Build them from the same tokens, blocks and QA loop.

---

## 10. Email-safe build rules

| Topic | Rule |
|---|---|
| Canvas | 600px `table role="presentation"`, `table-layout:fixed`, widths on cells, `align="center"`. Render at 2x. |
| Responsive | `@media only screen and (max-width:599px)`: `.email{width:100%}`, `.stack{display:block;width:100%;box-sizing:border-box}`, `.fluid{width:100%;height:auto}`, nested `table[width="520"]` etc `{width:100%}`, headline sizes down 20%. Breakpoint is **599**, not 620: a 600px render must not trigger it. Gmail with non-Gmail accounts (GANGA) and some webmail strip `<style>`: the desktop layout must still look right unstyled-ish; test `--mobile shrink`. |
| Cell maths | Table cells are **content-box**: `width` + horizontal `padding` = rendered width. Two 250px cells with 40px padding overflow the 540px table. Subtract padding from the width attribute or nest a table. |
| CSS | Style blocks are fine for previews; for sending, run `prepare-for-esp.mjs` (resolves `var(--x)`, inlines with juice, keeps `@media`). Never rely on CSS variables, `position`, `flex`, `grid`, `mask`, `filter`, `clip-path`, or `object-fit` for essential layout. |
| Images | `width`/`height` attributes on every `<img>` (display size), `display:block`, `border:0`, alt text on all, `max-width:100%`; hosted `https` JPG/PNG/GIF only (no SVG, no `data:` URIs: Gmail blocks them). 2x files; JPEG q80-88 for photos (hero <= 200KB), PNG only for transparency/logos. Total HTML < 100KB (Gmail clips ~102KB) and images light enough to load on mobile. |
| Image blends | Bake edge blends and scrims **into the image** for sends; CSS gradient over `<img>` works in previews only. Background-image heroes (hero B) need an `bgcolor` fallback for Outlook. |
| Fonts | Web font via `@import`/`<link>` for Apple Mail and others; stack ends in Georgia/Arial; layout must survive the fallback (check by removing the import and re-rendering). |
| Buttons | Bulletproof: `<table><tr><td bgcolor style="padding;border-radius"><a style="display:inline-block;...">Label</a></td></tr></table>`. Padding on the `td` (Outlook ignores padding on `a`). `border-collapse:separate` on the button table or the radius is lost. `prepare-for-esp.mjs` converts every `<a class="btn" data-align="center|left">` for you. |
| Dividers | Hosted PNG (wave/scallop) or colour-step rows; no inline SVG. |
| Social icons | Hosted 48px PNG shown at 24px, linked, alt text. |
| Dark mode | `<meta name="color-scheme" content="light only">` + supported-color-schemes discourages inversion in Apple Mail; Gmail/Outlook apps may still invert: use an opaque logo or one with a light outline, avoid pure `#000` text on transparent PNGs, avoid thin hairlines that disappear, keep CTA contrast in both. |
| Accessibility | `lang`, `role="presentation"` on layout tables, alt text, text 16px+, contrast >= 4.5:1 (3:1 for large text), link text meaningful, preheader hidden with inline `display:none` styles, no text baked into images that carries essential info (offers and codes are live text). |
| Links | Real URLs (UTM added by the ESP), `target="_blank"`, no `#`, no `{{placeholders}}`, unsubscribe and address present. |
| Hidden preheader | `<div style="display:none;max-height:0;overflow:hidden;opacity:0">preheader + &nbsp;&zwnj; padding</div>` as the first body element. |

---

## 11. Render + QA loop

### 11.1 The loop

1. `cp starter-template.html email.html`; set the `:root` tokens, fonts, logo; delete blocks the email's job does not need; paste the theme blocks from `snippets.html`.
2. Fill every placeholder from `intake.json`, `reviews.md`, your copy. Download images locally, crop to slot ratios (5.6), bake the hero blend (5.4).
3. `node render.mjs email.html --tag i1 --mobile` -> `qa/i1-full.png`, `qa/i1-0.jpg ...`, `qa/i1-m-*.jpg` and the JSON audit.
4. Clear the **blocking** lists first (table below). Then **look at every slice at full size**, then the mobile slices. Write down defects in a log (11.4), fix them **all in one edit**.
5. Re-render as `i2`, `i3`. Stop when a full pass finds nothing. Typical: pass 1 structure and overflow, pass 2 crops, contrast and colour balance, pass 3 polish (spacing, line breaks, widows). Budget 3 passes; a 4th means the plan was wrong, not the polish.
6. If you have a reference (e.g. Graza W1), put it beside your render (`vs-ref.jpg`) and compare section rhythm, spacing, type scale and image-to-text ratio section by section.

Looking is not skimming: for each slice ask "what would a designer circle?" before checking the list.

### 11.2 What the automated audit tells you (`render.mjs` JSON)

| List | Level | Meaning | Typical fix |
|---|---|---|---|
| `widthWarning` / `offCanvas` / `overflow` | blocking | Something wider than 600px stretched the email (the Rabba pass-1 PNG was 628px wide and clipped a column) | Content-box maths (section 10); `table-layout:fixed`; shorten the unbreakable string |
| `clipped` | blocking | Text sits outside an ancestor with `overflow:hidden` (cut-off columns, clipped descenders) | Widen the cell, reduce padding, remove `overflow:hidden` |
| `brokenImgs` | blocking | Image failed to load | Fix the path; check the file exists |
| `tinyText` | blocking | Text < `--min-font` (11px default) | Raise to >= 12px |
| `ellipsis` / `clampedText` | blocking | `...` or CSS line clamp | Write a shorter whole sentence; never clamp |
| `placeholders` / `badLinks` | blocking | `{{X}}`, lorem, TODO, `#` or empty href, `example.com` | Fill them |
| `fontsNotLoaded` | blocking | A declared web font did not load (slices show Georgia/Arial) | Fix the URL or self-host the `.woff2` |
| `btnWrap` | blocking | A button label wraps to two lines | Shorten the label or `white-space:nowrap` |
| `widows` | review | Last line of a headline/paragraph is one short word ("door.") | Rewrite the sentence; add `<br>`; `text-wrap:balance` on headings, `pretty` on body |
| `btnMisaligned` | review | Buttons side by side differ in bottom edge | Fix the card copy-cell height (8.3) |
| `stretched` / `softImages` | review | Aspect distorted or too few pixels for the slot | Pre-crop to ratio; find a larger source |
| `lowContrast` | review | Text under 4.5:1 (3:1 large) against its nearest solid background | Darken text/lighten bg; check against gradients by eye |
| `noAlt` | review | Image without alt | Add alt (decorative: `alt=""`) |
| `smallOnPhone` | review | Text < 13px | Fine for legal/labels at 12px; never body |
| `facts` | info | Button styles in use (should be 1), social links found, `hasCodeText`, HTML KB | Multiple button styles = fix; KB near 100 = trim |

`--mobile shrink` shows the shrink-to-fit view (what non-responsive clients show); `--mobile reflow` runs your `@media` rules at a real 390px viewport and reports `horizontalOverflowPx` (must be 0).

### 11.3 Visual QA checklist (every slice)

- [ ] **Truncation**: no word or sentence cut off, no ellipsis, no clipped descenders, no button text wrapping
- [ ] **Cut-off columns / cards**: every column fully inside the 600px (check right edge of 3-up strips and tables)
- [ ] **Overlap**: no copy over product, no chip/seal over the headline, no neighbouring elements colliding
- [ ] **Cropping**: no product, head or cap cut by a frame; hero subject centred; no soft/upscaled photo
- [ ] **Seams**: no visible edge between band and photo; no cream/white sliver between sections; no hard fade line; waves match section colours exactly
- [ ] **Contrast**: copy on band/photo >= 4.5:1; light-on-light and dark-on-dark fixed; scrim not muddy
- [ ] **Colour overload**: pop only on buttons/ticks/small accents; no tinted tile under a product; no more than one deep section
- [ ] **Alignment**: section subheads centred; products centred in frames; Shop Now buttons level; consistent gutters
- [ ] **Widows/orphans**: headlines break on meaning; no single word alone on a last line ("door.")
- [ ] **Repeats**: same product, photo or review twice in this email or from the previous one
- [ ] **Facts**: prices, names, reviews, claims traceable; code identical everywhere; no code on non-promo sends
- [ ] **Rhythm**: is any section flat, text-heavy or bland; does every section have a CTA; is the hero striking rather than "blocky"
- [ ] **Uniqueness**: laid next to the previous email, do they look different? (hero, product display, transition, background)
- [ ] **Footer**: light logo, real nav, social icons (only real networks), tagline, address, unsubscribe, privacy
- [ ] **Mobile**: stacked cleanly at 390px, no horizontal scroll, buttons >= 44px tall, text readable

### 11.4 Defect log and real defects (keep a table per email)

| Pass | Slice | Defect | Fix |
|---|---|---|---|
| i1 | 3 | ... | ... |

Real defects caught on past builds (look for these first):

| Where | Defect | Fix |
|---|---|---|
| Rabba pass 1 | Right-hand column of the 3-up proof strip clipped at the edge and the PNG was 628px wide | Fixed-width 536px strip with `table-layout:fixed`, equal column widths, `white-space:nowrap` on the big words, shorter supporting copy |
| Rabba pass 1-3 | Orphan **"door."** alone on the last line of the intro | Rewrote the sentence ("...before anyone knocks."), balanced line breaks |
| Rabba pass 1 | Eyebrow "End-of-semester hangs, December" too long and date-stamped; headline "Friends at 7" rejected by the owner | "Your place. Our kitchen." / "Full house. Zero cooking." |
| Rabba social slides | Two headline blocks collided/overlapped at 1080x1350 | Fixed-height headline containers, explicit line breaks, measured with the audit before export |
| Curie W1 | Soft hero image, only 2 real reviews, free fonts instead of licensed ones, a pitch code (CURIE30) | Logged in `notes.md` as compromises: soft hero flagged for a better source, review fallback rung noted, font substitution noted |
| Graza early passes | Review photos that were phone screenshots and an off-topic pet photo; white strip under the hero; heavy dark scrim; hero copy over the product; letterboxed product photos | Image filters (5.1), scrim rules (5.5), copy never over product, edge-to-edge `cover` frames |
| Graza early passes | Shop Now buttons staggered when a product name wrapped to two lines | Fixed copy-cell height, button row below |
| Kit tooling | Full-page PNG stacked the layout while slices did not | A scrollbar shrank the layout viewport to 585px and tripped the 599px breakpoint. `render.mjs` now launches Chrome with `--hide-scrollbars` |
| Kit tooling | Hero D overflowed by 50px | td `width` + `padding` is content-box: set width to slot minus padding |

### 11.5 Audit scoring rubric (score every final email; ship at >= 90, hot-lead polish >= 95)

| Category | Points | What earns them |
|---|---|---|
| Brand fidelity | 20 | Colours/fonts/logo from the real site; voice matches the voice card; photography looks like theirs |
| Layout and hierarchy | 20 | Clear hero, one job per email, section rhythm, centred subheads, aligned buttons, no seams |
| Image quality | 15 | Sharp, correctly cropped, no cut-offs, blended hero, no baked text/collage/AI-people (unless approved) |
| Copy | 15 | Specific, grounded, brand voice, no banned phrases, no widows, subject + preheader |
| Technical | 10 | Audit lists empty, 600px, bulletproof buttons, hosted images, < 100KB, mobile OK |
| Uniqueness and flow fit | 10 | Distinct from neighbours, uses the correct theme, products/reviews rotated |
| Contrast and accessibility | 10 | >= 4.5:1, alt text, 16px body, tap-size buttons |

Automatic fail (score 0 until fixed): wrong or missing code, a broken link or placeholder, clipped/cut-off content, off-canvas overflow, product covered by copy.

### 11.6 Stopping rules

Stop when a **full** pass finds nothing on 11.3 and the audit blocking lists are empty. If you are still changing layout in pass 4, revisit the plan (framework or hero choice) rather than nudging pixels. Do not "fix" a finding by hiding it (e.g. shrinking text to avoid a wrap).

---

## 11.7 Homepage comparison gate (code: src/design/compare.js)

Every design pass is rendered at 600px and 390px and compared with the brand's stored homepage screenshot, row by row. A pass only passes when every row passes. The rows are the source of truth in `COMPARE_ROWS` in code; keep this list and that list the same:

1. colour family: paper, ink, pop and deep read as the homepage's colour family
2. button: every primary button matches the homepage primary button's shape, fill and label style
3. type feel: heading and body look like the homepage type, not a default
4. imagery style: photo treatment matches the homepage
5. spacing and density: white space and section rhythm similar to the homepage
6. footer: matches the homepage footer tone and shows real social icons
7. nothing clipped: every product whole, every line of text visible at both widths
8. no orphans: no single word alone on a line in a headline or button
9. not the example layout: the email does not copy the example's section order or hero placement

Rules:
- A failing row becomes one specific fix for the next pass. "Looks off" is not a fix; "the button is square, the homepage's is a pill" is.
- A missing row counts as a fail.
- The homepage screenshot is taken during the scrape, after overlays are dismissed (`src/overlays.js`: consent and close controls clicked, leftover overlays hidden, scrolling unlocked, three passes). A second check, one Haiku vision call, asks whether anything still covers the page. The scrape stores the verdict as `home_check`. A design run refuses any homepage whose verdict is not clean, and says to re-scrape.
- Judge calibration: `scripts/calibrate-compare.mjs` runs the comparison on pairs a person has labelled (pass or fail). Run it before trusting the judge on a new brand type.
- Every render is kept per slot and pass, and can be viewed at `/api/design/run/<id>/render/<slot>/<pass>/desktop|mobile`.
- Copy voice is not a visual row. It is checked by hand against the voice card (section 7).
- Section 11.5 is the rubric for hand review. The code gate uses only the rows above.

## 12. Delivery

Per email folder:

```
email.html          preview source (variables, hosted-or-local images)
email.esp.html      output of prepare-for-esp.mjs (inlined, bulletproof buttons), if it will be sent
email.png           full 2x render (the final qa/iN-full.png)
email-preview.jpg   ~600px wide JPEG for sharing
qa/                 slices from each pass (shows the iteration)
vs-ref.jpg          optional: next to the reference
notes.md            see template
```

`notes.md` template:

```md
Subject: ...            (+ 2 alternates for A/B)
Preheader: ...
Framework: W1 offer first / campaign: recipe / ...
Code + offer: HELLO20 / 20% / valid to ... (or "none, non-promo")
Assets: hero.jpg (source URL, why), product images (URLs), logo (svg/png)
Products: name - price - URL
Reviews: name - product - source URL   (ledger ids)
Fonts: loaded / fallback used + licence note
Compromises: soft hero / fewer reviews than ideal / AI hero (approved by ___) / placeholder address / unsubscribe placeholder
Fallback rungs used: reviews #3, hero #2 ...
QA: passes 3, final score 92, defects fixed (list)
```

### Final delivery checklist (all yes)

- [ ] Framework matches section 9 (right theme, no forbidden sections)
- [ ] Offer callout at the top (welcome/promo only); code correct and identical everywhere; no code on non-promo sends
- [ ] Hero band sampled from the photo, seamless, copy contrast >= 4.5:1, one CTA, copy not over product
- [ ] Reviews, prices, stats, steps and founder facts match the scrape; AI imagery labelled if used
- [ ] No collages, banners, baked-text images, screenshots, merch heroes, glows, shadows, blue tints
- [ ] Every section has a CTA; all buttons identical; pop only on buttons/accents
- [ ] Products centred and fully visible, real prices, Shop Now on one line per row
- [ ] Products and reviews vary within the email and against neighbouring emails; email visually unique
- [ ] Code reminder (promo) then the identical footer with real nav and real social icons
- [ ] `render.mjs` blocking lists empty, `--mobile reflow` overflow 0, widows fixed, score >= 90
- [ ] `prepare-for-esp.mjs` warnings cleared (hosted images, no data: URIs, < 100KB, unsubscribe + address)
- [ ] Preview thumbnails are **top-aligned** (crop the bottom, never the top, so logo and hero are visible)
- [ ] Every slice (desktop and mobile) looked at in the final pass; nothing on 11.3 remains
- [ ] `notes.md` written, compromises and fallbacks stated honestly

---

## 13. Adjacent formats (same system)

**Pop-ups** (450x720 card): brand palette + logo, discreet product cut-outs in two corners bleeding off the edge (never over logo, copy, inputs or buttons), no highlight behind the offer text, solid rounded answer buttons and CTAs in the same pop colour, "No thanks" text link as the close. Flow: one AI/owner-written quiz question + 3 answers -> email capture -> SMS ask -> confirmation ("Reply Y to activate, then check your email"; never print the code on the pop-up). Steps after the first reuse the first step's background and the same two corner products.

**Social posts** (Instagram 1080x1350, 4:5): same tokens, one idea per slide, safe margin >= 60px, headline in the display font <= 3 lines at fixed line-height and explicit breaks (avoids the headline-collision defect), real product photos in rounded cards, price badges in pop colour, brand handle + "Swipe" cue, final slide a CTA. Carousel pattern: hook (big type) -> proof/products -> action. Captions: first line a hook, 2-3 sentence body with specifics (price, hours, place), local hashtags. Render with the same puppeteer script at 1080x1350 and run `--sheet` to compare slides. Never post without owner approval.

---

## 14. Gotchas

- Fonts via `@import` need network at render time. If slices show Georgia/Arial the font did not load; check the URL or self-host the `.woff2`. `fontsNotLoaded` reports it.
- An email wider than 600px means a long unbreakable string or content-box overflow. Keep `table-layout:fixed` and `word-break:break-word` on the wrapper.
- Licensed brand fonts: never embed a font you are not licensed to ship; use the fallback table and note it.
- A small source photo cannot be fixed by CSS. Find the original on the CDN or choose another photo.
- Full-page PNG vs slices disagree -> check scrollbars/viewport width (the kit hides scrollbars) and the media-query breakpoint (599, not 620).
- HTML comments that contain example markup (`<a class="btn">`) get matched by regex tools; keep comments plain or strip them first (`prepare-for-esp.mjs` strips comments before rewriting).
- `border-radius` on a bulletproof button `td` is ignored if the table is `border-collapse:collapse`: use `separate`.
- Gmail clips at ~102KB: inline CSS can double the size; trim repeated inline styles.
- For a whole flow: build W1 first, reuse its `<style>`, footer and button verbatim, keep a "used" list of photos, products and reviews, and pick unused first for later emails.
- Hand-building is slower and more expensive than automated generation. Use it for master designs, quality tests and hot leads; use the system's output where the audit and a quick visual check pass. State what is hand-built and what is generated.
- Show the plan (framework, structure, hero, products, reviews) before hand-building a client or prospect piece, so the owner can correct direction cheaply.

## 15. Worked examples

See `examples/worked-examples.md` and the images: `graza-welcome-flow-W1-W8.jpg` (what the full flow looks like; theme order in the image predates section 9.2, so use it for look and craft), `rabba-pass1-vs-final.jpg` (what the loop fixes), `rabba-final-email-preview.jpg`, `rabba-social-carousel.jpg`, `curie-w1-preview.jpg`, `curie-w1-vs-graza-w1.jpg` (a hand-built email at about 85-90% of the reference, with its compromises listed).
