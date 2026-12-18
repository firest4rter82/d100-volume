# Design skill v3 (branch `design-skill-v3`)

Production-grade design skill files for the model design path (OpenRouter + Cloudflare Worker + Browser Rendering). Base commit: `8750aee` (local `test` branch on the owner's laptop; not pushed to GitHub at the time of writing).

| File | Who reads it | Purpose |
|---|---|---|
| `email-design.md` | design model (system prompt) | Brand system, grid, one button, layout vocabulary, W1-W8 job table with design variants, campaigns, image/review choice by ID, copy fit, uniqueness matrix, HTML + sidecar contract |
| `email-review.md` | vision reviewer | Yes/no defect checklist with blocking vs minor, what each fault looks like, structured JSON fixes, one pass mark |
| `popup-design.md` | design model (pop-up) | 4-step pop-up from the Graza pop-up |
| `popup-review.md` | vision reviewer (pop-up) | Pop-up defect checklist |
| `few-shot/*.md` | design model | Compact gold examples with "why it works" notes: Graza W1, Graza W2 founder letter, Ridge W1, Graza pop-up step 1 |
| `LOOP.md` | engineers | Loop spec, storage, token budgets, model/cost table, pass-mark conflicts and proposed diffs, cost-saving plan |

Existing files kept unchanged: `SKILL.md` (v2), `starter-template.html`, `snippets.html`, `ridge-w1.html`.

Loading: `scripts/gen-design-refs.mjs` writes `src/design/refs.js` with the new exports `EMAIL_DESIGN`, `EMAIL_REVIEW`, `POPUP_DESIGN`, `POPUP_REVIEW`, `LOOP_SPEC`, `FEW_SHOT`. Nothing imports them yet. Test: `node scripts/test-design-skill-v3.mjs`.
