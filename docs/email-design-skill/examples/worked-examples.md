# Worked examples (public brand facts only)

Three builds this kit was distilled from. Colours/fonts below came from the public sites (via `intake.mjs`) or from our own measured picks. The Graza and Curie emails are **reference/pitch designs we built**, not emails the brands sent.

---

## 1. Graza (olive oil, Shopify): the quality bar

**Intake (public):** Shopify, review widgets Okendo + Yotpo detected, socials found: Instagram, TikTok, X/Twitter, Facebook; CSS variables `--color-brand:#D1E030` (lime), `--color-text:#3C422E` (deep olive), `--color-background:#F6E6D9` (cream), `--color-highlight:#FFF4EC`, accent `#9EEF80`, secondary `#FBD535`. Loaded fonts: ITC Garamond Condensed (display), GT Alpina Typewriter, Apercu (all commercial: use files only in pitch previews; stand-ins for sends). Catalogue: 81 products of which 71 usable after filters (merch and gift cards drop out).

**Voice card (observed):** playful, food-nerd, short fragments, product nicknames in quotes ("Drizzle", "Sizzle"), Title Case headlines, no exclamation marks. Sample lines in voice: "Two oils. That's the whole idea." / "Sizzle for the pan. Drizzle for the plate." / "Always Fresh. Never Bland."

**System:** lime pop on every button (olive text), olive ink, cream paper, wash light green, one deep olive section + footer, soft wave transitions, 18px rounded cards.

**What each reference email does (see `graza-welcome-flow-W1-W8.jpg`):**

| # | Hero | Middle | Distinct because |
|---|---|---|---|
| W1 | Offer hero with code chip and CTA over a pour shot, photo fades to cream | "Two oils. That's the whole idea." bridge with ruled facts row, alternating product rows, set card | Offer first, no story |
| W2 | Founder photo split hero, "Hi, I'm Andrew" | Letter in a warm column, avatar signature, picks | Letter, not catalogue |
| W3 | Product duo on dark olive | "A short story about the other bottle", versus table on green wash | Versus infographic |
| W4 | Food photo with hands | Numbered steps on a band, product rows | Routine, 3 steps |
| W5 (ref) | Dish photo, "What Real Cooks Are Saying" | featured quote, photo review cards, "what they keep reaching for" | Reviews-led |
| W6 (ref) | Big product pair on cream, "Can't Decide? Start Here" | "Why these win" cards, reviews rows, shortcut grid | Bestsellers |
| W7 | Dark kitchen photo | SMS thread (4 turns), CTA under it, FAQ rows, reviews | Only SMS thread |
| W8 | Founder with product | "Just a quick swing in", picks, UGC row | Last-note letter |

**Numbering note:** these reference images pre-date the final theme assignment. In the images the social-proof email is #5 and the bestseller email is #6, and #3 still includes an SMS thread. The **current rule is the table in SKILL.md section 9.2** (W5 product education, W6 social proof, SMS thread only in W7); use the images for look and craft, not for theme order.

Common to all: offer callout, band-to-photo blend, one lime button style, code reminder card straddling a cream/olive split, identical dark footer with nav + IG/TikTok/Pinterest icons.

---

## 2. Curie W1 (deodorant): a hand-built email measured against Graza W1

Built in about 4.5 minutes over 3 passes once assets existed (`curie-w1-preview.jpg`, `curie-w1-vs-graza-w1.jpg`). Self-assessed at roughly 85-90% of the Graza reference.

- Tokens: ink navy `#0B2E4F`, cream paper `#FFF9F0`, hero band aqua `#ABDEE2` **sampled from the hero photo**, pop yellow `#FFDD6E` with navy text (contrast checked).
- Hero: aqua band, short cream scrim behind the copy (the "v3-lite" look), hero photo edge-faded left/right and bottom into cream.
- Blocks: offer callout -> hero A -> bridge with ruled facts -> alternating product rows -> featured set card -> yellow-CTA reviews on a wash -> code reminder card -> navy footer.
- **Compromises logged:** free fonts instead of the licensed ones; slightly soft hero image (needs a better source); only 2 real reviews available at the time; pitch code, not a live code; social links assumed rather than checked. This is the honest format for `notes.md`.
- Time/usage: one email is cheap; a whole 27-piece package hand-built is an order of magnitude more expensive than automated generation, so hand-build masters, tests and hot leads only.

---

## 3. Rabba (grab-and-go food retail, Toronto): research from an owner call

**Public facts:** WordPress/WooCommerce site, nav includes Our Services, In-Store Services, Rabba Roots; socials Instagram, Facebook, X; site font Montserrat; brand red approx `#DD242C`; "Open 24/7", "Canadian owned since 1967"; real products and prices on the homepage (Two Wraps $5.99 for two, Meal Deal with a side $12.99, Beretta rotisserie chicken, grab-n-go sushi and sandwiches).

**From the owner call (generalised):** grab-and-go convenience, "like a grocery store without the lineups", audience about 24-30, stores under condos and offices and near campuses, previous agency work felt off-brand.

**Build:** `rabba-final-email-preview.jpg`. Subject "Full house. Zero cooking." Hero band `#4A3B2E` sampled from an **AI-generated living-room scene** (approved by the operator because the brand had no such photography; all food photos are real, taken from the site). Red pop `#DE1F2A` with white text; Montserrat + Young Serif (matches the chunky logo serif). Blocks: hero -> pill row (After exams / After work / Holiday drop-ins) -> serif promise line -> "Tonight's spread" 2x2 cards from real products with real prices -> dark proof band ("Dinner's downstairs. Skip the lineup.") -> DoorDash/Uber Eats strip -> footer.

**Iteration record** (`rabba-pass1-vs-final.jpg`): pass 1 had a dinner-party/college-only framing, a long eyebrow, a clipped right column (628px-wide PNG) and an orphaned "door."; owner feedback reframed it around quick grab-and-go for students, young professionals and young adults; final removed the orphan and clipping and tightened visuals.

**Social companion** (`rabba-social-carousel.jpg`): single image post (headline on the image, real price chips, "Open 24/7 - Downtown Toronto") + 3-slide carousel (Grab. Go. Done. -> Step 1 Grab with 4 real product cards and real specials -> Step 2 and 3 with proof ticks, handle and "Find your Rabba"). Same tokens as the email; caption with location hashtags; nothing posted without approval.

---

## 4. Intake commands used

```bash
node intake.mjs https://graza.co --out intake/graza          # shopify, widgets, css vars, fonts, catalogue
node intake.mjs https://rabba.com --out intake/rabba --no-browser
node render.mjs --sample hero.jpg --ink "#1F2A22"            # hero band
node render.mjs --contrast "#3C422E" "#D1E030"               # button text contrast
node render.mjs --sheet images/ --out sheet.jpg              # choose hero from the contact sheet
```
