# Brand color fidelity and the CTA rule [rule, t160u]

the owner: "the brand coloring should always be on par to the actual... use its colors, the rule with the call to
action buttons, all that."

## Extraction (src/brand-palette.js)
Sources in priority order: explicit saved palette -> site CSS variables / button colors from the scrape
(`theme.colors.primary/accent/surface/background/text`) -> logo color. Roles:

| Role | Use | Curie (approved) |
|---|---|---|
| paper | page ground | #FFF9F0 cream |
| tint / tint2 | alternating sections, review wash | #E3F3FF / #C9E6FE light blue |
| primary | logo/line accent, rules | #55ACFA logo blue |
| cta | primary buttons, underline, seal accents | #FFDD6E yellow |
| deep | ink for headlines, footer ground, split panel | #0B3A66 navy |
| text | body text on paper | #111111 |

- Section grounds use the brand's own palette roles. Black or grey is allowed where the brand uses it (Ridge is black and graphite).
- Any off-palette hex found in the rendered HTML is recolored to the nearest palette role and logged (R7).

## CTA rule
- Fill = the brand's pop color (cta role). Label = deep or text, whichever passes >= 4.5:1. If no palette color
  passes 4.5:1 with the fill, the label becomes the darkest palette ink and the check is flagged.
- Button vs its section background: contrast >= 1.3:1 **or** clearly different hue; never white-on-white.
- Secondary CTAs may be outline (deep border + deep text) but the primary CTA of every hero and offer card is solid.

## Reusable sections
- **Reviews wash [approved, Curie W1]:** tint ground, fine dot texture in deep at 13% alpha, centered eyebrow +
  serif "What People Are Saying", stars in deep, serif quotes in text color, names tracked uppercase in deep.

## Update 2026-12-03 (overrides earlier lines where they conflict)

- CTA shape: every CTA is a pill (999px radius), in every email and every brand. No square or outline-only CTA.
- CTA colour: the fill is the brand's verified pop colour (a colour the logo uses). If none is verified, the fill is the brand's own ink. Theme-only accents are not used.
- Section transitions: a shaped transition (curve, wave, slant or torn edge) between sections is the default, chosen to suit the brand's personality. A straight cut is the exception.
- Footer: logo 56px high (max 200px wide). Show a visible postal address placeholder, `[Postal address goes here]`, until a real address is supplied.
- Mock-ups only: nothing is sent from these emails.
