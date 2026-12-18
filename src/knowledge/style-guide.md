# Style guide: the non-negotiables (read on every call)

**North star [rule]:** Graza is the quality bar: same level, consistency and detail, re-skinned in each brand's own
colors. "Graza quality emails all in the system... every email shouldn't look the same." Every pop-up step, welcome
email and campaign must look designed for *this* brand and this email's job, never a mail merge, never "AI-looking".

## System (locked, every asset)
1. **Brand palette only [rule].** Paper, tint, ink/deep, accent/CTA come from the brand's own site (CSS vars, buttons,
   logo). Section backgrounds come from the brand's own palette, including black or grey where the brand uses them.
2. **CTA pop [rule].** Every CTA is a solid high-contrast brand pop color (Curie yellow #FFDD6E with navy text; Graza
   lime). Text on button >= 4.5:1; button must stand apart from its background (>= 1.3:1, ideally a different hue).
   Never white-on-white, never ghost buttons as the primary CTA.
3. **Conversion row under the hero headline, above the fold [rule]:** headline -> subhead -> `USE CODE` + dashed code
   pill -> solid CTA. Clear of every product cap and label. Welcome emails always show the pill.
4. **Hero contrast with brand colors [rule]:** maximum text contrast, achieved with brand ink on a light, short
   cream scrim (the Curie "v3-lite" veil) [approved]. Heavy dark gradients over light photos are [rejected]
   ("too dark"). A dark top scrim is only right when the photo itself is naturally dark (Graza W1 pour).
5. **No people in heroes [rule].** Heroes blend the brand's real website product photos, Graza-style. Exception
   [approved, Curie W2]: the founder email may use a split hero with the real founder photo; flag it in the plan notes.
6. **Real assets first [rule].** Real website product photos, founder photo, logo, real reviews. AI only for empty,
   product-free backdrops as a last resort (never draw or edit the product, never people, never text). Prefer $0.
7. **Never invent [rule]:** reviews, names, discounts, deadlines, prices, founder facts, shipping cutoffs.
   Missing reviews -> other review sources -> ratings/press -> benefits/guarantee section. Flag every fallback.
8. **Mobile-first type floor [rule]** (600px canvas rendered at 2x): headlines 44-56px Title Case; body, review, SMS
   copy 18-20px (14-16px only inside tight cards); CTAs and code pills 15-16px bold; eyebrows, tags and footer links
   >= 13px. No 9-12px micro text.
9. **Section rhythm [rule]:** Hero -> Bridge -> Theme -> Products & Reviews -> Offer reminder -> Footer, with a clear
   CTA in every theme section. Centered section subheads above centered cards [rule].
10. **Footer [rule]:** logo, nav links, social icons, tagline, unsubscribe. Branded deep color with a large radius or
    a Graza edge (scallop, torn, wave); the offer card overlaps the footer seam.
11. **Graza craft [approved]:** overlapping seal on the hero/body seam, hairline values rule, rounded 240x300 product
    cards with a flipped second row, centered duo spotlight, torn-paper and lined-letter textures, smooth non-blur
    transitions, tactile modules (tape, paper, receipt, notebook).
12. **Uniqueness [rule]:** no two emails share a hero recipe + body module combination; neighbours never share a hero
    recipe or a signature module; vary crop, scale, backdrop and section order. If two thumbnails could be swapped
    without anyone noticing, redo one.
13. **Thumbnails top-aligned [rule]:** previews crop the bottom, never the logo or hero top.

## Self-QA at thumbnail size (~200px wide)
You can read the wordmark, the offer callout and the CTA, and you can see real products (or, on a no-image brand,
a confident type-led layout in brand colors). If the headline melts into the photo, contrast is too weak.

## Update 2026-12-03 (overrides earlier lines where they conflict)

- CTA shape: every CTA is a pill (999px radius), in every email and every brand. No square or outline-only CTA.
- CTA colour: the fill is the brand's verified pop colour (a colour the logo uses). If none is verified, the fill is the brand's own ink. Theme-only accents are not used.
- Section transitions: a shaped transition (curve, wave, slant or torn edge) between sections is the default, chosen to suit the brand's personality. A straight cut is the exception.
- Footer: logo 56px high (max 200px wide). Show a visible postal address placeholder, `[Postal address goes here]`, until a real address is supplied.
- Mock-ups only: nothing is sent from these emails.
