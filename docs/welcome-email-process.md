# Welcome email (W1): process, system, and next steps

Status: working notes from the Ridge W1 build (Dec 2, 2026). Brand files are local only, because `brands/` is gitignored.

## What is the same across brands (the system)

- Section order: hero, products, reviews, offer card, footer.
- Everything centred on one 600px grid; product rows share a row table so names, prices and buttons line up.
- One primary button style per email (solid, most saturated colour on screen).
- One offer card: discount headline, code pill, one button, one returns line.
- One transition style per email, chosen per brand.
- Footer: logo, links, socials, tagline, sign-off, unsubscribe.

## What varies per brand

- Palette and accent colour (from the brand's own colours).
- Typography (from the export's font data).
- Photography and hero mode (dark or light, from the brand's best photo).
- Transition style (straight, curved, or diagonal, if it suits the brand).
- Shadow recipe (soft drop shadow or contact shadow), consistent within one email.
- Review header wording and product set.

## How the Ridge build was made

- HTML: hand-written 600px table email with inline styles (written by the assistant).
- Data: read-only export of one prospect from D1 and KV (`scripts/export-brand.mjs`), using `wrangler` via the Cloudflare API.
- Images: ImageMagick (fades, masks, tiles, shadows), rsvg-convert (logo SVG), headless Chrome (renders).
- QA: `scripts/audit.mjs` (render + audit JSON), `scripts/compare.mjs` (side-by-side with a reference), `scripts/gate.mjs` (checks brand notes, plan approval, pass count, audit results).
- No image-generation AI was used. Product and lifestyle images came from the scrape.

## Gaps (what is not automated yet)

- The repo's welcome template (`src/templates/welcome/w1.js`, `render.js`, tests in `scripts/test-w1-template.mjs`) was not used for the Ridge build. The hand-built HTML is not produced by the template, so consistency across brands is enforced by review, not by code.
- Image selection is manual (contact sheet, then pick).
- Brand variables (palette, type, photo mode, transition) are chosen by hand and not recorded in a schema.
- The footer postal address and the ESP unsubscribe tag are placeholders.
- Keycase and ring cut-outs are missing.

## Lessons (short)

- Ground every claim in the export. Check the search terms in the data before using a claim.
- No photo above the hero; the photo sits behind the copy.
- Use straight transitions unless a brand reference uses a curve or diagonal.
- Render the full email at 600px and read top, middle and bottom crops before sending a render.
- Check image pixels (`identify`, `-format`), not just the render, when a fade or mask is involved.
- Stop and ask when a step is blocked (for example a permission check); do not route around it.

## Next steps (to make it end-to-end)

1. Export the brand (read-only), then write a brand brief (`brand.md`) that records the brand variables.
2. Shortlist images from the export on a contact sheet, and pick one hero by the three questions: dark or light area for copy, product visible, palette match.
3. Build the email from the welcome template with the brand variables, instead of by hand. Tests in `scripts/test-w1-template.mjs` should pass.
4. Render the full email, run `audit.mjs` and `compare.mjs`, read the crops, and fix. Keep to three passes, then write the defect log and ask.
5. Run `gate.mjs`, get the user's approval, and set the score.
6. Host images, replace placeholders (address, unsubscribe tag), then send to the ESP.
7. Keep a second brand (for example a Graza-style test) through the same steps, to check the system holds without copying.
