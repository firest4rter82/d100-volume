---
name: brand-welcome-email-mvp
description: Use when building or reviewing a brand's welcome (W1) email mock-up from scraped brand data: hero, product tiles, transitions, offer card, footer, and render QA.
---

# Brand welcome email (W1) MVP

Lessons from building a Dream 100 welcome email. Read this before starting a W1 build. It covers what to do, what not to do, and how to QA before showing the user anything.

## 1. Ground every claim in the data

- Use only facts found in the export (`fixture.json`, D1 prospect row, product descriptions). If a claim is not in the data, leave it out.
- Check each claim before it goes into copy. Search the export for the words: `free shipping`, `trial`, `warranty`, `returns`, `days`.
- Use the policy's wording, not the competitor's. Example: a returns policy that says "within 99 days of purchase" becomes "99-Day Returns", not "risk-free trial".
- Product-level claims (one product description) are not site-wide claims. Flag them to the user for confirmation.
- Do not copy a competitor example's copy, footer slogans or claims. Use them for layout only.
- Do not fetch the brand's website unless the user asks for it. Work from the export.
- Keep the footer postal address as a clearly marked placeholder until the user supplies it.

## 2. Hero

- The photo sits behind the copy, not above it. Do not put a photo above the hero unless the user asks.
- Pick a photo with a dark area where the copy will sit. Use the wallet or product on dark stone, dark wood, or a dark studio shot.
- Darken the photo under the copy (about 50% ink) so white text reads. Fade the top and bottom into the ink colour with a smooth curve, not a short band.
- People are allowed in heroes when natural. Keep the head clear of any fade.
- Keep the copy block in one table cell with a background image. Add a solid background colour as a fallback for clients that block background images.

## 3. Product tiles

- Do not show white-background cut-outs as boxes. Put each product on a warm backdrop (a radial gradient from a light centre to a slightly darker edge) with a soft contact shadow.
- Check each cut-out against the product name before use. The export does not confirm which photo belongs to which product.
- Keep tile heights and button rows aligned. Use a shared row table so names, prices and buttons line up.
- Do not use a product photo that is missing: say so in the reply, and use what exists.

## 4. Transitions

- Default to straight edges: a flat band, a hairline rule, or a solid colour change. Diagonals only where a reference example uses one.
- A diagonal needs its own full-width image row. Do not draw it as a thin sliver at a section boundary.
- A card that overlaps two sections (grey above, black below) works as a background image split: grey down to a fixed line, black below. Put the card in one table cell, with natural height, on top of the split. Do not force row heights to match the card's height.
- Check that the split lands in the card's middle third. Make sure the card's top edge and bottom edge both clear the split line.

## 5. Offer card (end)

- Headline: "Your 15% Off Is Still Waiting" (Title Case, two lines). The code sits under it as a dashed-border pill (`USE CODE` + the code). The pill is a fixed-width table cell with padding, not a fixed height.
- One CTA button, solid, with one line of returns policy under it.
- The footer is the same black block as the card's lower half. Extend the footer below the card rather than adding a separate block.

## 6. Layout safety (email clients)

- The main table is 600px wide. Every child row must be a single cell that spans the full width, or a nested table of 600px or less.
- Never add extra columns to the main table. A nested table with its own `width="600"` contains multi-column layouts safely.
- Gutters plus content width must add to 600 exactly. Remember borders and padding add to a cell's width.
- Do not rely on `rowspan` with forced row heights. Clients that size content differently will overlap or squeeze text.
- Use `border-collapse:collapse` on nested tables. Set `bgcolor` on every cell that shows a colour, not only on the outer table.
- A hairline or gap between rows shows the page background. Give the wrapper cell the same background as the section it sits in.

## 7. Render QA (do this before showing the user anything)

1. Render the whole email at 2x or 1x width, using the skill's render tool or headless Chrome.
2. Check the full-page PNG width. If it is wider than 1200px at 2x (600px at 1x), a table overflowed. Fix the layout before anything else.
3. Crop the top third, the middle third and the bottom third at 600px wide. Read each crop. Check for: overflow, squashed pills, text over borders, lines at section edges, white gaps, widows.
4. Check each image has real dimensions (`identify`), not zero bytes. Check an image's pixels with `-format '%[fx:p{x,y}.r*255]'` when a fade or mask is involved. A blank output can look like a valid file.
5. For a fade or mask, sample the top row and the join row. The top row should be the ink colour. The join should change gradually.
6. Re-render after each fix. Keep a count. The skill allows three review passes; after three, stop, write the defect log, and ask the user before continuing.

## 8. Image tooling pitfalls

- ImageMagick `-fx` with several images: `u`, `v`, `w` refer to the first three images, and `b` is the blue channel (not a variable name). Do not name a variable `b`, `w` or `u`.
- `-compose CopyOpacity` with a mask made by `-fx` produced an empty image. Use a single-image `-fx` expression for fades instead. Verify with `identify` and pixel samples.
- Render the hero at 1200px wide (2x), then display at 600px.
- Compress final JPEGs under about 100 KB before sending.

## 9. Process and blockers

- Do not call a blocked step a success. If the export or any write is blocked by a permission check, stop, say what was blocked, and ask the user to run it on their side.
- Do not work around a blocked step by reaching the same data through another tool.
- Do not fetch the brand's website when the user has said not to. Ask first.
- Keep the user's preferences in the brief: approved palette, no founder in W1, people allowed in heroes when natural, straight transitions by default.
- Show the user a full-length render at 600px wide after each change, and name what changed in one short list.
- Be explicit about what is grounded and what is not. List unverified claims and missing assets in the reply.

## 10. Checklist before sending a render

- [ ] Every claim in the copy is in the data, with the policy's wording
- [ ] No photo above the hero; the photo sits behind the copy
- [ ] Product tiles have a warm backdrop and shadow, no white boxes
- [ ] Transitions are straight unless a reference uses a diagonal
- [ ] Offer card straddles the boundary through its middle, with natural height
- [ ] Footer extends the black block below the card; sign-off and address placeholder present
- [ ] Main table stays at 600px; no overflow at 2x
- [ ] Full-length render cropped and read top, middle and bottom
- [ ] Pass count noted; defect log written if a third pass was used
- [ ] Missing assets and unverified claims listed for the user
