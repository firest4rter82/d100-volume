# Below-the-fold section catalogue (from the "Campaign Templates" Figma file)

Source: Figma file `pngRqa1mhHznOFpOerXiKL` (a Wellcopy template pack). 4 pages: All Niches, Consumable, Apparel, Health & Beauty.
Each template is a pair: a real brand email (image) + a wireframe of it. The three niche pages mostly re-sort the same emails
from page 1, and many emails appear in several sections, so the ~185 templates come down to roughly 55-60 distinct emails
(estimate from a visual pass, not an exact count).

Reviewed 2026-12-10 from section screenshots. Below are the distinct BODY section designs found (hero and footer excluded),
compared with the 18 section types the design library already has (src/design/library/assemble.js).

Legend: **NEW** = not in the library yet. "Have" = the library already has a close equivalent.
Data: what the section needs from the scrape. "OK" = we already have it.

## Products
| ID | Section | Examples in Figma | Status | Data |
|---|---|---|---|---|
| P1 | Offset bordered product cards: photo breaks out of a thin-bordered card, alternating sides, pill button | Notice (Wingman, LA bars), Forest Ink | **NEW** | OK |
| P2 | Ranked dark cards with medal badge (#1 / Most loved), product cut-out overlapping | Hat Pros | **NEW** | OK (rank = bestseller order) |
| P3 | Collection image bands: full-width photo tiles, big label + button per band | Forest Ink (Bloomers / Bestsellers), Holy Pals collections | **NEW** | OK (product families) |
| P4 | Circle-photo product grid, 2-up, under a wave divider | Instead of Flowers | **NEW** | OK |
| P5 | Annotated product: one big product photo with labels pointing at parts / feature tags | Made In utensils, Shelter bottle, Seamlux | **NEW** | OK (description facts) |
| P6 | Product with floating benefit pills (icon + short claim) and star count | Dr Brighten | **NEW** | OK |
| P7 | Tilted polaroid cards with handwritten labels and dotted connectors | Bronze Snake | **NEW** | OK |
| P8 | Lifestyle mosaic: 3x2 / asymmetric photo collage, one line + CTA | Notice "Endless summer", J.Crew Icons | **NEW** | needs 4-6 lifestyle photos |
| P9 | Discount-badge grid: products with round % badge, struck-through price | Airback, Colleen Rothschild, Fat Buddha | **NEW** | OK for sale sends only |
| P10 | Option chooser cards: stars + variant name + short "best for" + product | Capital Farms ratios | **NEW** | variants needed |
| P11 | Size-chip product cards | Forest Ink | park (apparel only, needs sizes) | sizes not scraped |
| - | Alternating product rows / 2-up grid | many | Have (products-alt, products-2up) | |

## Education / infographic
| ID | Section | Examples | Status | Data |
|---|---|---|---|---|
| E1 | Myth vs Fact cards (Myth header bar, Reality / Fact rows) | Livfresh | **NEW** | OK (FAQs + grounded facts) |
| E2 | Two tall pill columns, circle photo on top, numbered mini-steps | Notice "Lather. Rinse. Repeat." | **NEW** | OK |
| E3 | Routine steps with a highlighted step tab ("STEP 1: MOISTURISE") beside the product | Cocunat | **NEW** (library steps are 3 cards) | OK |
| E4 | Numbered tips list with square thumbnails | HealFast | **NEW** | OK |
| E5 | Ingredient / material circles with labels and one-line facts | Conscious (Cacao, Dates) | **NEW** | needs ingredient facts |
| E6 | Recipe / article cards: photo, underlined title, line, button | Instead of Flowers, Amigo Foods | **NEW** | consumables only |
| E7 | Split colour panels (two columns, two colours) | holiday recipes | **NEW** | OK |
| E8 | Stat callout box (big %, small chart icon) | Routine | park | needs real stats |
| E9 | Before / after split photo | Routine | park | needs before/after photos |
| - | 3 numbered steps, spotlight with 3 points, highlight statement | | Have | |

## Comparison
| ID | Section | Examples | Status | Data |
|---|---|---|---|---|
| C1 | Table with a highlighted brand column (rows of attributes, brand column in a coloured pill) | Conscious, Capital Farms, London Brow | **NEW** (library has a 2-column ticks list) | OK |
| C2 | Brand product vs generic silhouette, check list under each | Thrivin | **NEW** | OK |

## Social proof
| ID | Section | Examples | Status | Data |
|---|---|---|---|---|
| R1 | Customer story cards: name heading + tag strip ("Frizz after illness") + long quote | Routine | **NEW** | OK (long reviews) |
| R2 | Social-post style review (avatar, name, heart / share icons) overlapping a product | Conscious, Holy Pals | **NEW** | OK |
| R3 | Paper-texture review cards with initial avatar + verified badge over a photo collage | HWLF | **NEW** | OK |
| R4 | Image + dark quote card, alternating | Willie's Remedy | **NEW** | OK (review photos or product photos) |
| R5 | Product image + big stars + quote, thin rules between | Heatonist | **NEW** | OK |
| R6 | Press logo bar ("as seen in") | Dr Brighten, Livfresh | **NEW** | needs press logos (often scrapeable) |
| - | Stacked review cards, featured review | | Have | |

## Text-led (founder / letter emails)
| ID | Section | Examples | Status | Data |
|---|---|---|---|---|
| T1 | Mock email card ("To: / Subject:" header, plain letter, signature) | Dr Brighten | **NEW** | OK |
| T2 | Bordered statement box with bullet list on a colour band | Willie's Remedy | **NEW** | OK |
| T3 | Long-form blog excerpt with centered small-caps heading and pull quote | Blundstone, Capital Farms blog | **NEW** | OK |
| - | Founder note card / inline / signed | | Have (3) | |

## Offer / urgency blocks (campaigns only, never the welcome offer)
| ID | Section | Examples | Status |
|---|---|---|---|
| U1 | Tiered coupon tickets (dashed ticket shape, 3 tiers) | Holy Pals "Biggest sale" | **NEW** |
| U2 | Countdown boxes | Routine, Holy Pals | **NEW** (static image; live timers need a provider) |
| U3 | Shipping-deadline card (calendar date tile) | Holy Pals | **NEW** |

## Small bands
| ID | Section | Examples | Status |
|---|---|---|---|
| B1 | Trust icon row with thin dividers | Capital, London Brow, Bronze Snake | Have (ticker) - add icon variant |
| B2 | Values badges (3 circles) | Instead of Flowers | **NEW** |
| B3 | Refer-a-friend band | Routine, Days | **NEW** |

## Transitions / dividers (tag each flat vs organic)
| ID | Divider | Examples | Style |
|---|---|---|---|
| D1 | Checkerboard strip | Capital Farms | flat / bold |
| D2 | Tape strips with repeated text ("Black Friday") | Forest Ink, Holy Pals | flat / loud (campaign moments) |
| D3 | Torn paper edge | Forest Ink, Bronze Snake | organic |
| D4 | Ribbon + bow across a seam | Holy Pals | seasonal |
| D5 | Mountain / skyline silhouette | MTN Head, Willie's | organic |
| D6 | Wave | Instead of Flowers, YMT now | organic (have) |
| D7 | Solid bar / hairline rule | Ridge now | flat (have) |

## Built (t400u, 2026-12-10, not deployed)
- `src/design/library/sections-x.js`: P1 offset cards (`products-offset`), P3 collection bands (`collection-bands`), P5 annotated product (`annotated`), E1 myth-fact (`myth-fact`), C1 comparison table (`compare-table`), E4 tips list (`tips-list`), E2 pill columns (`pill-columns`), R1 story cards (`reviews-story`), R2 social-post review (`review-post`), T1 email-card letter (`letter-email`); dividers checker / torn / tape.
- `src/design/library/variety.js`: rotation across W1-W8 + campaigns 1-15 (W1 keeps the original designs, W2 keeps the founder intro, neighbours never repeat a design, campaign batches continue from the run before, a single-slot regenerate keeps its stored design). Flat sites get checker dividers, organic sites torn edges.
- Switch: KV `design-lib:variety-flag` = `on` (or Worker var `SECTION_VARIETY=on`). Off by default.
- Preview without models: `VARIETY=1 node scripts/bundle-run.mjs scripts/preview-assemble.mjs <prospect.json> <status.json,...> <outDir>`.
- Tests: `scripts/test-t400-sections.mjs` (46 checks). Full chain: 40/41 pass; the one failure is the known t348 packshot test.

## Built (t402u, 2026-12-10, not deployed) - whole-email variety
Source: a full visual pass over the "Applicable To All Niches" page (all 8 sections, ~60 distinct emails; notes per frame id in the
commit history of this doc's branch). New module `src/design/library/sections-y.js`, wired in `assemble.js`, rotated in `variety.js`.

**Heroes (10 layouts, `hero.layout`)**: H-OVER full-bleed photo with the copy over a fade (Notice 253:1223), H-SPLIT copy band beside
the photo (Conscious 253:1217), H-EDIT editorial left-aligned (Made In 33:9320), H-STRIP three photos with the middle raised (HWLF 253:1208,
Capital 253:1205), H-MOSAIC 3x2 photo grid (Notice 253:1197, J.Crew 33:12013), H-ARCH arch-framed photo (Shelter 253:1020), H-PANEL rounded
ink panel headline (Forest Ink 253:1006), H-CARD paper card lifting over the photo (HealFast 253:1022), H-POLA taped polaroid (Bronze
Snake 253:1204), H-WORD one giant word (Bronze Snake 253:1224, Reverb 33:9318). W1 keeps the proven band hero.
Rules: a text-only hero always gets a picture (the email's own product, shown whole on the tile tint); packshot heroes never get the
full-bleed layouts (H-OVER / H-ARCH / H-CARD); strip / mosaic photo sets rotate so two emails never show the same set; logos only ever
sit on a light ground (the in-page logo fitter keeps "complex" logos as stored, so a dark logo vanished on the ink band).

**Founder notes W2 / W8 (5 new + 3 existing + letter card)**: FN-STORY text-first story (Thrivin 253:1031), FN-POLA taped polaroid of the
founder beside the note, FN-QUOTE big pull quote + circle + rest of the letter, FN-ARCH founder photo in an arch, FN-MAIL the note as an
email card with the founder in its header (Dr Brighten 253:1203); plus FN-CARD / FN-INLINE / FN-SIGNED and the T-EMAIL letter (W8 only).
W2 and W8 never share a design.

**Closing blocks (6 new + the overlap card, `plan.closing`)**: C-STATEMENT big line between rules (Boll & Branch 33:6817), C-TICKET dashed
coupon ticket with notches + scissors (Holy Pals 253:1017), C-BAND slanted brand band (Hat Pros 253:1047), C-SIGNED script-signed note
(Willie's 253:1209), C-BLEED paper card over a full-bleed photo (Pins & Aces 253:1206), C-PICKS "P.S. You might also love" 2x2 of products
the email did not show (Rare Beauty 33:16640). Campaigns never show the welcome code in any closing.

**Footers (3 new + classic, `plan.footer_style`)**: F-WORD outlined pill nav + giant brand name (Notice), F-LINED light ruled list
(Mediclo / Colleen Rothschild), F-BOXES boxed 2x2 nav (Capital / Bronze Snake). Same legal lines and unsubscribe in all.

**Trust band under the hero (3 new + classic ink bar)**: B-LINED ruled row with marks, B-BADGES three round badges (Instead of
Flowers 253:1001), B-MARQUEE tilted repeated strip (Rael 33:16643).

**Body sections (12 new)**: P-RANK ranked dark cards with medal labels (Hat Pros), P-CIRCLE round product photos (Instead of Flowers),
P-POLA tilted polaroid cards with handwritten names + dotted connectors (Bronze Snake), P-CHECKER photo / text checkerboard with price
badge (Capital 253:1215, Colleen R 33:16642), P-PANELS two colour panels (Amigo 253:1214), R-COLLAGE torn photo + overlapping review card
with initial avatar (HWLF 253:1208), R-QROWS photo + dark quote card rows (Willie's / Mediclo), R-STARS product + big stars + quote with
rules (Heatonist 33:9319), E-TABS step tab bars (Cocunat 253:1199), C-COLS brand vs others columns (Thrivin 253:1031), T-BOX statement
box with star bullets (Willie's 253:1209), P-PILLS product with floating benefit pills (Dr Brighten 253:1203).

**Dividers (3 new)**: mountain ridge (Conscious 253:1217), scallop (Instead of Flowers 253:1218), hatched stripe (Reverb 33:9318).
Flat brands rotate auto / checker / stripe; organic brands auto / torn / scallop / mountain.

**Still to build** (need data the scrape does not have yet, or campaign-only offers): ingredient circles, recipe / article cards,
option chooser, discount-badge grid and tiered coupon tickets (sale sends), countdown and shipping-deadline card, press logo bar,
blog excerpt, refer-a-friend, ribbon divider, size chips, stat callout, before / after.

Tests: `scripts/test-t402-library.mjs` (141 checks). Full chain: 42/43, the one failure is the known t348 packshot test.
Mobile: all 46 Ridge + YMT emails checked at 390px, no horizontal overflow.
