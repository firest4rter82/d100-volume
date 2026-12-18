# YOUR_AGENCY_NAME D100 knowledge pack (v1.1.0, 2026-11-28)

The Worker reads this pack on every Generate run. It is the written form of the Graza and Curie back-and-forth
with the owner (Nov 26-28, 2026): every rule he gave, what he approved, what he rejected, and *why* each choice worked.

How it is used in code (`src/knowledge/index.js` bundles these files as text):

| File | Read by | Purpose |
|---|---|---|
| `principles.md` | art director + copywriter | References are direction, not templates; reason from the brand; product range coverage. |
| `style-guide.md` | art director + copywriter + critic | The non-negotiables. Short enough to send on every call. |
| `image-tiers.md` | brand read + art director | Rich / thin / worst-case imagery and the designed path for each. |
| `color-and-cta.md` | palette lock + critic | Brand palette roles, CTA contrast rule. |
| `hero-recipes.md` | art director | The hero library (ids match `src/compose/heroes.js`) and when to use each. |
| `roles/popup.md`, `roles/welcome.md`, `roles/campaigns.md` | art director + copywriter | Per-asset jobs (P1-P4, W1-W8, campaign themes). |
| `copy-voice.md` | copywriter | ICP-first, grounded copy; few-shot examples the owner approved. |
| `anti-patterns.md` | critic | Things the owner rejected, with the reason. |
| `references/*.md` | art director + copywriter | Annotated approved examples: "what worked and why". |

Provenance tags used below: **[approved]** the owner said he liked it; **[rule]** an explicit instruction from the owner;
**[rejected]** something he pushed back on; **[learned]** an inference from results (stated as such, not as his words).

Versioning: bump the version line above when a rule changes, and note the change in `CHANGELOG` at the bottom.

## CHANGELOG
- 1.1.0 (2026-11-28): the owner t163u: references are direction not one-for-one copies (`principles.md`, originality check); market the whole catalogue (coverage rule).
- 1.0.0 (2026-11-28): first pack, from the Graza build (Nov 26-27) and the Curie redesign (Nov 27-28).
