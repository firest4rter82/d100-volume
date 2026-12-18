# QA loop (our version, runs in the Worker)

Source: `email-design-skill-v2/SKILL.md` section 11 (the Graza-based skill). What it did by hand, we do in code:
render, audit, look at every slice, log the defects, fix them in one edit, re-render, and stop on a clean pass.

Status: spec only. Nothing here is deployed. Thresholds are proposals until calibration passes.

## 1. Render (Worker: Browser Rendering, env.BROWSER)
- Full-length PNG at 600px wide, 2x.
- Slices: top, middle, bottom (about 600px tall each, so each one can be read at full size).
- Mobile: 390px wide.

## 2. Audit (objective, in-page checks; blocking list must be empty)
- Clipped or overflowing text; text under 12px (legal text excepted).
- Contrast: every headline, offer, body line and CTA label passes 4.5:1 (CTA fill vs page 1.3:1 or a different hue).
- Every image loads and has alt text. No `href="#"`, no `{{placeholder}}`.
- Every CTA is a pill (radius at least half its height) and all CTAs in one row share size and style.
- Footer logo is 56px high.
- Section colours come only from the verified palette.
- Postal-address placeholder count is reported (allowed in mock-ups only; blocks a real send).

## 3. Look (judgement: vision model, one call per slice)
Inputs: the slice, the checklist below, and one reference image of a good email.
Output: defects JSON (schema below). The model finds defects; the code scores them.

Checklist (answer per slice):
- Overlap: no copy over a product, no seal or chip over the headline.
- Seams: no visible line between a band and a photo, no sliver between sections, transitions are smooth.
- Crops: no cut-off heads or products, no clipped columns.
- Copy: no orphan words, no ragged lines, balanced line breaks.
- Imagery: no AI look, no warped product, no halo on a cut-out, nothing soft or upscaled.
- Rhythm: section colours alternate, one dark section per email, no two transitions in a row are the same.
- Footer: logo, nav, icons, tagline, address placeholder, unsubscribe.
- Brand: colours, type and tone match the brand's own site.

## 4. Log (D1 table, one row per defect)
| pass | slice | section | check | severity | fix | fixed |
- severity: blocking or advisory.
- fix: layout, transition, crop, contrast, copy, button, image, palette or footer.

Judge output schema:
```
{ "defects": [ { "slice": "middle-2", "section": "products", "check": "overlap",
                 "severity": "blocking", "where": { "x": 40, "y": 620, "w": 520, "h": 180 },
                 "note": "price sits on the bottle cap", "fix": "layout" } ] }
```

## 5. Fix
- Deterministic fixes first (pill radius, logo size, palette recolour, contrast).
- Then re-plan for layout, transition, hero or copy problems.
- Apply every fix in one pass, then re-render.

## 6. Score and stop
- Score starts at 100. Each blocking defect: -10. Each advisory defect: -3. Floor 0. Computed from the log.
- Ship at 90 or above. Hot leads need 95.
- Stop when a full pass has no blocking defects and the score passes.
- Maximum three passes. If a fourth is needed, re-plan the framework or hero, do not nudge pixels.
- If still failing after three passes, stop and report the open defects to a person.

## 7. Calibration (before the judge can block anything)
- Known bad: Rabba pass 1 (defects listed in `examples/worked-examples.md`), and the Graza early-pass defects in section 15.
- Known good: the Graza W1-W8 sheet, the approved Curie W1.
- Pass rule (proposed): the judge catches at least 80% of known defects and raises no more than one false blocking defect per good email.
- Until it passes, the judge only advises: its defects are logged but do not stop a send.

## 8. Where it runs
- Screenshot: Browser Rendering (`env.BROWSER`), as `pipeline-v6.js` does now.
- Audit: in-page checks, as in `scripts/visual-qa.mjs` locally.
- Judge: the vision helper (`vision.js`) through the OpenRouter key the Worker already holds.
- Log: D1. Score and stop rules: in code, not in the model's answer.
