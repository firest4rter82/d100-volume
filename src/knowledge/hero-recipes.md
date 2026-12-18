# Hero library (ids match src/compose/heroes.js)

The art director picks one recipe per asset. Every recipe is palette-driven, 600px wide, ~700-740px tall, and puts
the conversion row (code pill + solid CTA) under the headline above the fold.

| id | Needs | Tier | Looks like | Why it works / when to use |
|---|---|---|---|---|
| `cream-packshot` | >= 1 packshot (best 3) | thin, rich | Paper ground, real packshots blended (multiply) and staggered at the bottom with contact shadows, light cream veil, deep serif headline with the offer in italics + CTA-color underline, overlapping seal on the seam | **[approved] Curie W1 v7.** Real products are the hero; cream + navy reads at thumbnail size; no AI. Default for W1 and offer-led sends. |
| `founder-split` | founder photo | any | Left half real founder photo, right half deep panel: eyebrow "A note from the founder", italic serif pull-quote in the founder's voice (synthesized from the about page), code pill, CTA; torn-paper seam into a lined letter | **[approved] Curie W2 v7.** Personal, unmistakably different from W1. Only for founder emails (W2, W8). The only allowed people-in-hero exception. |
| `quote-poster` | >= 1 real review | any | Tint ground with dot texture, giant serif quote marks, a short real review (<= 24 words, trimmed at a clause, never reworded), stars, name, offer row | Thin brands' strongest asset is often their reviews. Social-proof emails (W5), testimonial campaigns. |
| `typographic` | nothing | worst, thin | Big Title Case offer headline set in the display serif on paper or deep, CTA-color underline/burst, small values rule, optional single packshot badge | Works with zero images; confident and editorial rather than empty. Offer/urgency sends. |
| `wordmark` | logo | worst | Logo very large and centered on deep or tint, tagline in serif italic, offer row, texture (lines/dots) | Brand-forward worst-case hero; still on-brand with no photos. |
| `lifestyle-scrim` | >= 1 real lifestyle photo | rich | Full-bleed real photo, light cream veil (top ~44%), deep type, bottom fade into paper | Graza's photo heroes. Use only real lifestyle photos without baked text; rotate so no photo repeats. |
| `faq-poster` | nothing | any | Paper ground, oversized "?" or Q mark in CTA color, headline "Your Questions, Answered", offer row | W7 FAQ email; pairs with the SMS Q&A thread. |
| `detail-zoom` | 1 packshot | thin | Tint panel with one product photo cropped large (macro framing), headline + offer below | Single-product brands; a different crop of the same photo reads as a new image. |
| `receipt` | nothing | worst, thin | Paper receipt card on tint with torn edges listing the offer line items, code as a barcode-style pill | Tactile Graza module; last-call and urgency emails. |

Rules: never repeat a recipe in neighbouring emails; W1 and W2 must differ; use at most 3 uses of any recipe across
the 8 welcome emails; campaigns follow their theme first (a recipe email can use `detail-zoom` + steps).
