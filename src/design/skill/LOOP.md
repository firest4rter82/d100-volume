# Design loop v3 (Worker spec: plan -> HTML -> checks -> screenshots -> review -> fix)

Status: spec plus skill files on branch `design-skill-v3`. Nothing here is wired into the live design route yet, and nothing is deployed. The existing design route (`POST /api/design/run`, owner only) keeps its current behaviour.

## 1. Where it sits

```
scrape (IDs: PRD-nn, PRD-nn-PHk, REV-n, LIFE-n, FOUNDER-1, LOGO-1)
  -> brand read (DeepSeek: ICP, voice, story, proof)
  -> copy (DeepSeek, per slot)
  -> DESIGN LOOP (this doc): design model writes HTML, code checks, Browser Rendering screenshots, vision reviewer, fix
  -> saved HTML + PNGs + pass/fail reasons -> gift page
```

The design model only designs. Facts and copy come from the brief and copy steps.

## 2. The loop, per email

| Step | Who | Input | Output | Notes |
|---|---|---|---|---|
| 0. Brand system | code | scrape palette, fonts, logo | `palette` roles, font URLs, footer HTML, button spec | Once per brand. Footer comes from the locked footer block (`src/templates/blocks/footer.js`) |
| 1. Catalogue | code (+ cheap vision for one-line descriptions) | scraped images | IMAGE CATALOGUE with IDs and descriptions | `src/design/assets.js`. Cap the attached photos to the 6-8 most likely for this slot |
| 2. Plan | design model | `email-design.md`, slot job, brief, copy, catalogue, USED, homepage screenshot | PLAN JSON (variant per block, image IDs, products, reviews, headline breaks) | Can be merged into step 3 in one call to save a call; keep it separate when testing models |
| 3. Write HTML | design model | plan + same inputs + few-shot for the slot | HTML + SIDECAR JSON | |
| 4. Palette snap | code | HTML, palette | HTML with off-palette colours replaced | `enforcePalette` |
| 5. Deterministic checks | code | HTML | blocking / warning issues | `htmlChecks` (links, placeholders, tiny text, CTA colour, image IDs, crop, code, mobile query) |
| 6. Render | Browser Rendering | HTML | desktop 600 px and mobile 390 px JPEG/PNG, 2x | `renderFrames`. Store both PNGs in KV |
| 7. Visual review | vision model | `email-review.md`, desktop + mobile, homepage, example, plan, USED | review JSON (defects with id, severity, where, evidence, fix) | |
| 8. Verdict | code | checks + review | PASS / FAIL, reasons, score (report only) | Section 6 |
| 9. Fix | design model | previous HTML, plan, all issues | new HTML + sidecar | Only what the issues name |

Rounds: 1 first design + at most **2 fix rounds** = at most 3 renders and 3 reviews per email. Stop early on PASS. If the same blocking defect appears in two rounds, ask for a plan change (different variant or image) instead of another pixel fix.

Skip rules:
- If step 5 has blocking issues, skip the render and review for that round and send the issues straight back as a fix round (saves a screenshot and a review call). The current `src/design/loop.js` already does this.
- Pop-up: one design call for all four steps (they share background and corner products), one render per step, one review of the four frames together.

## 3. Storage (evidence)

Per email, per round, in KV (or D1 for the log):
- `design-run:<id>:<slot>:r<round>:desktop.png`, `:mobile.png`
- HTML, sidecar, plan JSON
- deterministic issues, review JSON, verdict, reasons, spend per call

Today the design route stores HTML, issues and spend but **not the renders** (audit Part 7.2). Storing renders is required before anyone judges quality.

## 4. Token budgets (estimates, from file sizes at about 4 characters per token)

| Piece | Size | Tokens (approx.) |
|---|---|---|
| Current designer system prompt: SKILL.md + starter + snippets + ridge-w1.html | 152 KB | about 40,000 (HTML tokenises denser; treat as rough) |
| New `email-design.md` | 27 KB | about 6,900 |
| One or two few-shots (slot-matched) | 3-6 KB | about 800-1,800 |
| Brief + copy + catalogue text | | about 2,000-4,000 |
| Attached photos (6-8 catalogue + homepage + example) | | about 6,000-10,000 (depends on image size) |
| Designer output: HTML + sidecar | | about 5,000-8,000 |
| `email-review.md` | 9.5 KB | about 2,400 |
| Review images: desktop + mobile full-page + homepage + example | | about 4,000-8,000 |
| Review output JSON | | about 300-800 |

So the new designer prompt is about a quarter of the current reference bundle before images. Prompt caching: the skill + few-shots are identical for every email of a brand and across brands, so they can be cached (OpenRouter passes provider caching through; Anthropic cache reads are $0.10/M for Sonnet 5.5 and $0.01/M for Haiku 5.5; Gemini cache reads are about 10% of input price).

## 5. Models and cost (live OpenRouter prices, checked 2026-12-03, USD per million tokens)

| Model (OpenRouter id) | Input | Output | Cache read | Vision |
|---|---|---|---|---|
| Claude Sonnet 5.5 (`anthropic/claude-sonnet-5.5`) | 2.00 | 10.00 | 0.10 | yes |
| Gemini 3 Flash (`google/gemini-3-flash-preview`) | 0.50 | 3.00 | 0.05 | yes |
| Claude Haiku 5.5 (`anthropic/claude-haiku-5.5`) | 0.10 | 0.50 | 0.01 | yes |
| Gemini 2.5 Flash-Lite (`google/gemini-2.5-flash-lite`) | 0.10 | 0.40 | 0.01 | yes |
| DeepSeek V3.2 (`deepseek/deepseek-v3.2`), copy/brief only | 0.28 | 0.42 | 0.028 | no |

Assumed tokens per call (estimates): designer 25,000 in (skill 6.9k + few-shot 1.5k + brief/copy/catalogue 3k + images 8k + fix-round previous HTML 5k) and 7,000 out. Reviewer 10,000 in and 600 out.

| Role | Model | Cost per call (estimate) |
|---|---|---|
| Designer | Sonnet 5.5 | 25k x 2 + 7k x 10 = **$0.120** |
| Designer | Gemini 3 Flash | 25k x 0.5 + 7k x 3 = **$0.034** |
| Designer | Haiku 5.5 | 25k x 0.1 + 7k x 0.5 = **$0.006** |
| Reviewer | Gemini 3 Flash | 10k x 0.5 + 0.6k x 3 = **$0.007** |
| Reviewer | Gemini 2.5 Flash-Lite | 10k x 0.1 + 0.6k x 0.4 = **$0.001** |
| Reviewer | Haiku 5.5 (today's reviewer) | 10k x 0.1 + 0.6k x 0.5 = **$0.001** |

Per email and per D100 (27 pieces = 8 welcome + 4 pop-up steps + 15 campaigns; the pop-up can be one design call for 4 frames, which lowers it slightly):

| Option | Designer | Reviewer | Typical (2 design + 2 review calls) per email | Worst (3 + 3) per email | Typical per D100 | Worst per D100 |
|---|---|---|---|---|---|---|
| A | Sonnet 5.5 | Gemini 3 Flash | $0.25 | $0.38 | **about $6.9** | about $10.3 |
| B | Gemini 3 Flash | Gemini 3 Flash | $0.08 | $0.12 | **about $2.2** | about $3.2 |
| C | Haiku 5.5 (today) | Haiku 5.5 | $0.015 | $0.022 | **about $0.4** | about $0.6 |
| D (hybrid) | Sonnet 5.5 for W1-W8 + pop-up (9), Gemini 3 Flash for 15 campaigns | Gemini 3 Flash | | | **about $3.7** | about $5.5 |

All figures are estimates from assumed token counts, not measured runs. Browser Rendering screenshots and KV storage are not included.

### Recommendation (to test, not proven)

- the owner's view that Haiku-class models are weak at design taste is plausible but **untested here**. Option C is the cheapest and is what runs today; keep it as the baseline in the bake-off.
- Test option A against option B on one real Ridge W1, side by side with the hand-built Ridge W1. If B reaches the gold standard, use B everywhere (about $2 per D100). If only A does, use D (Sonnet for the welcome flow and pop-up, Gemini 3 Flash for campaigns).
- Reviewer: Gemini 3 Flash is the stronger vision candidate; Flash-Lite is fine for catching obvious faults. Compare both on the same renders.

## 6. One pass mark

**PASS = no blocking defect from `htmlChecks` and no blocking defect from the visual review.** Minor defects are listed, not failing.

Report-only score: `100 - 10 x blocking - 3 x minor`, 0 on an automatic fail (same constants as `src/qa/loop.js`: start 100, blocking 10, advisory 3, ship 90, hot lead 95).

Where today's code disagrees:

| Place | Today | Conflict | Proposal |
|---|---|---|---|
| `src/design/loop.js` | Passes when `rv.issues.length` is 0. Every review issue fails the email | Minor issues (a slightly uneven gutter) force fix rounds and cost | Reviewer returns `severity`; only `blocking` fails. Minor issues are recorded |
| `src/design/review.js` | Review prompt asks for `{"issues":[{"rule","where","fix"}]}`, no severity, no verdict | Cannot separate blocking from minor | Use the `email-review.md` JSON (`verdict`, `defects[].severity`) |
| `src/design/qa.js` `REVIEW_RULES` | 9 rules, including "Product tiles sit on a tint of the email body colour, not plain white" and "Transitions ... shaped" | Conflicts with the law "no tinted tiles; products on paper or sand only"; forces shaped dividers even for sharp brands | Replace with the checklist in `email-review.md` (C4 blocks tinted tiles; transitions may be colour-step) |
| `src/design/qa.js` `htmlChecks` | `tiny-text` blocks under 11 px; recipes say no text under 13 px | Threshold mismatch | Keep 11 px as blocking, treat 12 px as minor in review |
| `src/design/loop.js` | `maxPasses = 2` counts design attempts, so only 1 fix round | Brief asks for max 2 fix rounds | `maxPasses = 3` (1 design + 2 fixes) when the loop is wired |
| SKILL.md 11.5 and `src/qa/loop.js` | 100-point score, ship at 90 | Score can pass with minor defects only; consistent if blocking = 0 is required | Keep score for reporting; pass mark = no blocking |
| `src/design/recipes.js` | "Product tiles sit on a tint derived from the email body colour" | Same tint conflict | Products on their own photo ground, paper or sand |
| `src/design/designer.js` | "The logo is not in the catalogue: use the wordmark text." | Catalogue can include `LOGO-1`; a text wordmark is off-brand | Use `LOGO-1` when present |
| Starter/snippets footer comments, `ridge-w1.html` | "only networks the brand really has" | Platform rule: always Instagram, TikTok, Pinterest icons | Always all three (missing profile links to the brand site), as the locked footer does |
| Campaigns (`src/templates/campaign/campaign.js`) | Code only on promo/sale/cutoff sends | Memory: every email opens with an offer callout and ends with an offer reminder | Kept campaign exception (promo only) for campaigns; welcome always. the owner to confirm |

None of these code changes are made on this branch, because the task says to wire nothing into production behaviour beyond loading the new files. The diffs are small; proposed ones:

```diff
--- src/design/loop.js
+++ src/design/loop.js
-export async function runEmail(env, { ..., maxPasses = 2, ... }) {
+export async function runEmail(env, { ..., maxPasses = 3, ... }) {
@@
-    if (!rv.issues.length) return { ok: true, slot, pass, html, issues: warns, spent: ledger.spent };
-    issues = [...rv.issues, ...warns];
+    const blockingReview = rv.issues.filter((i) => i.severity !== 'minor');
+    if (!blockingReview.length) return { ok: true, slot, pass, html, issues: [...rv.issues, ...warns], spent: ledger.spent };
+    issues = [...rv.issues, ...warns];
```

```diff
--- src/design/qa.js
+++ src/design/qa.js
-  'Product tiles sit on a tint of the email body colour, not plain white.',
+  'Products sit on their own photo background, paper or sand: no tinted tiles, glows or shadows.',
```

## 7. Cost-saving plan

1. **Smaller prompt.** Send `email-design.md` (about 6.9k tokens) instead of the full SKILL.md + starter + snippets + ridge HTML (about 40k). Send one slot-matched few-shot, not all four.
2. **Prompt caching.** Put the skill and few-shots first in the system prompt so the provider can cache them across emails and brands.
3. **Fewer images attached.** Attach only the 6-8 catalogue images likely for this slot, plus the homepage. Skip the Graza example image once the few-shot text covers finish.
4. **Skip render + review when deterministic checks already block.**
5. **Promote approved model layouts into the locked set.** When a model-built layout passes review and the owner approves it, templatise it as a locked block. Later brands get it for the cost of copy only. The model path then explores new variants instead of redesigning every email.
6. **Hybrid by value.** Sonnet for hot leads and the welcome flow; Gemini 3 Flash or locked templates for campaigns.
7. **Cap fix rounds at 2** and switch variant rather than loop.

## 8. How the new files load (branch only)

`scripts/gen-design-refs.mjs` (the existing skill loader) now also generates exports for the new files in `src/design/refs.js`: `EMAIL_DESIGN`, `EMAIL_REVIEW`, `POPUP_DESIGN`, `POPUP_REVIEW`, `LOOP_SPEC`, `FEW_SHOT`. No caller uses them yet, so production prompts are unchanged. To use them, `designPrompt` in `src/design/designer.js` would swap the SKILL/STARTER/SNIPPETS/RIDGE_W1 block for `EMAIL_DESIGN` plus one few-shot, and `reviewPrompt` would use `EMAIL_REVIEW`. That change needs the owner's go-ahead and a test run.
