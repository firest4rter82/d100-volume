# Image tiers: what to do when the website is thin [rule, t152u + t160u]

the owner: "there are gonna be times where brand websites are not optimal for our system... we need to figure out a way
to make it look like this and still work with what we got." And: "what happens if a website or a brand doesn't have
enough good images... the worst case scenario, how can we still make it look good?"

**Evidence [learned]:** the same Worker made Graza look great (~145 lifestyle photos) and Curie flat (113 product
shots, 3 in-use photos), because the templates assumed a lifestyle-photo library. The two Curie emails the owner
approved used zero AI and only real packshots + the founder photo, so the right *layout* carries thin brands.

The brand read classifies every scraped image (`src/brand-intel.js`):
- **lifestyle**: real scene / in-use photo, no baked text (counts toward rich)
- **packshot**: product on a plain studio ground (white/cream). Blendable onto paper with `mix-blend-mode: multiply`.
- **founder**: the founder portrait (about page / prospect photo)
- **excluded**: banners, screenshots, infographics, baked text, gift cards, logos, tiny images (< 400px)

| Tier | Test | Designed path (all Graza-quality, all palette-driven) |
|---|---|---|
| **rich** | >= 3 usable lifestyle photos | Lifestyle-scrim heroes (light cream veil), real product rows, duo spotlight, review wash. Rotate photos so no hero repeats. |
| **thin** | < 3 lifestyle but >= 2 usable packshots | **Curie path [approved]:** cream packshot hero (real packshots blended onto paper, staggered, contact shadows), founder split hero for founder emails, quote-poster heroes from real reviews, typographic heroes, packshot cards, detail-zoom crops of the same photo at different angles. |
| **worst** | 0-1 usable images (or only baked-text/low-res) | **Product-free path:** wordmark-forward hero (logo large on paper/deep), typographic offer poster, quote poster, value strip, editorial letter, receipt / notebook tactile modules, brand-color blocks and textures (dots, lines, paper). One usable packshot, if any, appears once at modest size, never stretched. No empty image boxes. |

Rules for every tier:
- Never stretch a low-res image past its natural width / 2 (2x render). Never show an image with baked text as a hero.
- AI empty backdrops are the last resort, only when a tier path still has an empty hero, max 2 per brand, cheapest
  model, logged with cost. Default is $0.
- The art director must pick heroes the tier can actually support (the planner is given the inventory counts).
