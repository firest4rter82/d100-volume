# Section library (All Niches page)

Generated from `scripts/figma/library-data.py`. Machine-readable copy: `docs/figma/section-library.json`.
126 section types: BUILT 126.

## top-bar (5)

### TB-ANN: Announcement strip [BUILT]
- Built as: `sections.campaignBar`
- Figma (wireframe/real): 199:5125/253:1199, 205:7184/253:1202, 172:20605/33:6817
- Geometry: 600 x 47-89 full-width colour strip; one line of caps 14-18 px, letter-spacing 0.12-0.18em; sits above the logo.
- HTML plan: <tr><td bgcolor=accent align=center style="padding:14px 24px;font:600 14px/1.3 caps">PROMO COPY</td></tr>
- Data: offer line or code
- Notes: Variant: "INVITE A FRIEND" referral strip (205:7184).

### TB-STARS: Rating strip [BUILT]
- Built as: `sections-z.topStars`
- Figma (wireframe/real): 199:5563/253:1205, 199:5965/33:9320, 199:6010/33:9319, 199:5915/253:1209
- Geometry: 600 x 104 band; 5 stars 27 px each (40 px pitch) + "4.8 from 17,000+ reviews" 15-16 px; centred.
- HTML plan: One table row: inline stars (text glyph or 5 small PNG/SVG stars in the accent colour) + caption.
- Data: review count + average rating (scrape). Hide when either is missing.

### TB-NAV: Link row under logo [BUILT]
- Built as: `sections-z.topNav`
- Figma (wireframe/real): 242:1093/33:9318, 249:2446/33:16639
- Geometry: 600 x 52-65; 3-6 caps links 12-20 px spread evenly (x 0/159/318/477), optional thin rule under.
- HTML plan: Table with N equal cells, each a text link; collapses to 2 rows at 390 px.
- Data: collection names + URLs (scrape nav)

### TB-TIMER: Countdown boxes [BUILT]
- Built as: `sections-z.topTimer`
- Figma (wireframe/real): 172:20790/253:1007, 203:6541/33:16641, 203:6889/33:16642, 251:4615/253:1207
- Geometry: 3 boxes 174 x 147 (digits ~120 px, label 14 px under), 20 px gaps; either a full-width band at the very top or one box pinned top-right of the hero (x 404, y 28).
- HTML plan: Static: render "48 : 00 : 00" style boxes as table cells (no live timer in email). Optional hosted GIF timer later.
- Data: end date / hours left of the offer (campaign calendar)
- Notes: Only for urgency/flash sends.

### TB-STRIPE: Three-colour stripe [BUILT]
- Built as: `sections-y.stripeDivider`
- Figma (wireframe/real): 172:20511/253:1002
- Geometry: 600 x 21; three 200 px colour bars.
- HTML plan: One row, three cells with bgcolor.
- Data: palette

## hero (31)

### H-A: Photo-sampled band hero (W1 model) [BUILT]
- Built as: `sections.heroBandPhoto`
- Figma (wireframe/real): (Graza/Curie refs)
- Geometry: Copy on a band sampled from the photo, photo below blending into the band.
- HTML plan: existing
- Data: hero photo
- Notes: the owner: the model for blending packshots.

### H-OVER: Full-bleed photo, copy over a fade [BUILT]
- Built as: `sections-y.heroOverlay`
- Figma (wireframe/real): 88:1221/253:1000, 172:20625/253:1004, 198:1430/253:1044, 198:4788/33:11196, 200:6467/253:1223, 199:5125/253:1199, 203:7124/33:16643, 249:2569/253:1225, 251:4530/255:286
- Geometry: Photo 600 x 756-1274 (most 776-990); gradient 600 x 552-562 from the top for legibility; logo 152 x 48 at y 27; headline block 280-470 px from top; CTA 401-415 x 67-82 centred at y 570-690.
- HTML plan: Background-image cell with VML fallback; copy in a centred inner table; gradient as a PNG overlay or a solid fallback band.
- Data: lifestyle photo with calm area (top or bottom third)

### H-BIGOFFER: Stacked offer headline, huge middle line [BUILT]
- Built as: `sections-z.heroBigOffer`
- Figma (wireframe/real): 88:1221/253:1000, 172:20960/253:1006, 231:1201/253:1210, 199:5125/253:1199
- Geometry: Three lines: small line 50 px ("Sale Is Here"), huge line 96-147 px ("20% OFF"), small line 50 px; line-height ~1.0; optional soft text shadow on photo grounds (0 4 20 rgba(0,0,0,.6)).
- HTML plan: Three stacked <div>s in the hero copy cell; the huge line uses the display font; on mobile scale the huge line to ~22vw max 96 px.
- Data: offer amount
- Notes: Variant H-CONTINUE (231:1201): headline continues BELOW the photo in the accent colour.

### H-PANEL: Rounded dark panel headline over photo [BUILT]
- Built as: `sections-y.heroPanel`
- Figma (wireframe/real): 172:20960/253:1006, 255:289
- Geometry: Panel 497 x 275 r 16-24, 3-line headline with accent middle line, code chip 114 x 45, button.
- HTML plan: existing
- Data: photo + offer

### H-TAPE: Diagonal tape strips across the photo [BUILT]
- Built as: `sections-z.heroTape`
- Figma (wireframe/real): 172:20960/253:1006, 172:21139/253:1017
- Geometry: Two strips 1300-1400 x 214-282 rotated ~-8 and +6 deg, repeating "Black Friday · Black Friday" 115-147 px text, crossing the photo bottom.
- HTML plan: Pre-rendered PNG strip (generated per brand colour) laid over the photo bottom with negative margin; text baked in an image is allowed here because it is decorative and repeated.
- Data: occasion word
- Background/asset: tape strip PNG per brand
- Notes: Needs a hero mode for the existing tape asset.

### H-WORD: One giant word / numerals [BUILT]
- Built as: `sections-y.heroBigWord`
- Figma (wireframe/real): 249:1617/253:1224, 242:1093/33:9318
- Geometry: Word or year 169-261 px, sub 40 px, button 239 x 47.
- HTML plan: existing
- Data: occasion word
- Notes: Variant: metallic gradient numerals "2025" (Bronze Snake) via gradient image text.

### H-REPEAT: Repeated-word stack beside a huge % [BUILT]
- Built as: `sections-z.heroRepeat`
- Figma (wireframe/real): 172:21003/253:1013, 200:6514/253:1216
- Geometry: 600 x 1903 single colour ground; "EXTRA" x5 stacked 80 px left; "10" 140-161 px + "%" 125 px + "off" 121 px right; small "ENJOY AN" 24 px; star decorations 52 px.
- HTML plan: Two-column table: left a stack of the repeated word (opacity steps 100/70/45/25/12%), right the big offer.
- Data: offer amount
- Background/asset: sparkle/star decorations

### H-RAYS: Converging line rays + centred product [BUILT]
- Built as: `sections-z.heroRays`
- Figma (wireframe/real): 119:2327/253:1015
- Geometry: 600 x 520 dark ground; ~20 thin lines 329 x 311 fanning from both edges to the centre; "Black Friday Savings" 96 px; product centred.
- HTML plan: Rays as a pre-rendered background image (one per brand colour); headline + cut-out on top.
- Data: product cut-out
- Background/asset: rays PNG (generated)

### H-STICKER: Round sticker badge on the hero [BUILT]
- Built as: `sections-z.heroSticker`
- Figma (wireframe/real): 118:2245/253:1014, 200:6328/253:1211
- Geometry: Sticker 157 x 157 at x 400, y 234, text "CYBER MONDAY SALE" 30 px on a circle; headline 73-147 px.
- HTML plan: Sticker as a small PNG (circle + curved text) or a round <td> with border-radius 50% and straight 2-line text.
- Data: occasion name

### H-EDIT: Editorial left/centred serif title [BUILT]
- Built as: `sections-y.heroEditorial`
- Figma (wireframe/real): 172:20605/33:6817, 199:5526/33:12013, 205:7283/253:1039, 203:7164/33:16640
- Geometry: Kicker 22-26 px, title 52-70 px, sub 47 px, text x 24 (left) or centred; image below 600 x 583 or grid.
- HTML plan: existing
- Data: title + photo

### H-SCRIPT: Script word + caps word headline [BUILT]
- Built as: `sections-z.heroScript`
- Figma (wireframe/real): 249:2591/33:16638, 205:7283/253:1039, 238:1342/33:9321
- Geometry: Spaced caps 30 px ("IT'S YA") above a huge handwritten/script word 137 px ("Birthday"); or script "the new" 30 px over serif "Anaya Top" 56 px; doodle accent.
- HTML plan: Script word as live text in a web font with a fallback stack; if the brand has no script face, render the word as an image (allowed: one word).
- Data: theme word
- Notes: Fits birthday, holiday, launch.

### H-GRADIENT: Soft mesh-gradient band headline [BUILT]
- Built as: `sections-z.heroGradient`
- Figma (wireframe/real): 248:1497/253:1219, 249:2619/255:280
- Geometry: Band 600 x 549; two-colour mesh gradient; caps headline 17/50 px, the key line with a 3 px offset accent shadow; bar button 465 x 49; full photo below.
- HTML plan: Gradient as a generated background image (brand colours), solid fallback bgcolor; copy centred.
- Data: two brand colours
- Background/asset: mesh gradient PNG (generated)

### H-MOSAIC: Photo grid hero [BUILT]
- Built as: `sections-y.heroMosaic`
- Figma (wireframe/real): 199:5526/33:12013, 253:1197
- Geometry: 3 x 2 tiles 174 x 187, 10 px gaps, x 29/213/396.
- HTML plan: existing
- Data: 6 photos (UGC or lifestyle)

### H-MASONRY: Staggered masonry grid with dot separators [BUILT]
- Built as: `sections-z.heroMasonry`
- Figma (wireframe/real): 199:5291/253:1197
- Geometry: 3 columns 147 wide at x 64/228/393, heights 254/221/254 then 187/221/84, gaps 14-34; small dot clusters 18 x 4 between; title 12-14 px caps above.
- HTML plan: Three column cells each with stacked images of different heights; dots as tiny inline images.
- Data: 6-8 photos

### H-STRIP: Tilted photo strip [BUILT]
- Built as: `sections-y.heroStrip`
- Figma (wireframe/real): 199:6055/253:1208
- Geometry: 4 photos 245 x 288 overlapping, stepped 27 px down each, bleeding off both edges.
- HTML plan: existing
- Data: 4 UGC photos

### H-SPLIT: Copy band beside photo [BUILT]
- Built as: `sections-y.heroSplit`
- Figma (wireframe/real): 253:1217
- Geometry: existing
- HTML plan: existing
- Data: photo

### H-ARCH: Arch-topped photo [BUILT]
- Built as: `sections-y.heroArch`
- Figma (wireframe/real): 119:4254/253:1020
- Geometry: Photo 599 x 783 with a huge top radius; HEADING 56/31 px overlaid at the bottom.
- HTML plan: existing
- Data: photo

### H-CARD: Paper card lifting over the photo [BUILT]
- Built as: `sections-y.heroCard`
- Figma (wireframe/real): 121:4530/253:1022
- Geometry: Photo 745 x 975 (cropped), card overlapping the photo bottom.
- HTML plan: existing
- Data: photo

### H-POLA: Taped polaroid [BUILT]
- Built as: `sections-y.heroPolaroid`
- Figma (wireframe/real): 199:6241/253:1204
- Geometry: Photo 321 x 395 in a 396 x 462 frame on a paper ground.
- HTML plan: existing
- Data: photo
- Background/asset: paper texture

### H-FLY: Flying cut-outs around the product (launch / new drop) [BUILT]
- Built as: `sections-z.heroFly`
- Figma (wireframe/real): 198:1430/253:1044, 199:5265/253:1201
- Geometry: Hero 600 x 1399; two-tone headline 39-45 px caps ("NEW DROP" / "BIG TOP POPCORN"); wide button 486 x 67; big tilted pack bleeding off the right edge; 4-6 small cut-out pieces 150-440 px scattered, some bleeding off edges; was/now price pill.
- HTML plan: One composed image (product cut-out + scattered pieces on the brand ground) generated per send, headline and button as live HTML above it. Do not place live text over the composite.
- Data: product cut-out(s) + brand colour
- Background/asset: AI composite: scattered product pieces on brand ground
- Notes: the owner wants AI versions of this (MaryJane new drop, Big Top Popcorn).

### H-CIRCLES: Round photos bleeding off an edge [BUILT]
- Built as: `sections-z.heroCircles`
- Figma (wireframe/real): 212:8449/253:1214, 198:3899/253:1042, 198:1469/253:1040
- Geometry: Centre circle 330, side circles 261 at x -53 and 411, top at y -49 to -83 (bleed off the top), or bottom-bleed variant; headline 90 px under, copy 43 px, button 308 x 66.
- HTML plan: Composite image of three circles cropped at the edge (rendered once per send from product/lifestyle photos), copy below as live HTML.
- Data: 3 photos (food/plates/products)
- Background/asset: optional pattern ground

### H-LETTER: Mock email card hero [BUILT]
- Built as: `sections-z.heroLetter`
- Figma (wireframe/real): 206:7810/253:1203
- Geometry: Soft gradient ground, white card with "To:" / "Subject: Your 20% OFF ends tonight" lines 19-23 px, envelope badge; "From X to Y" headline with accent word.
- HTML plan: Reuse letterEmail card markup in hero position.
- Data: offer + subject line
- Notes: Needs a hero mode.

### H-COUNTDOWN: Countdown-led hero [BUILT]
- Built as: `sections-z.heroCountdown`
- Figma (wireframe/real): 251:4615/253:1207, 172:20790/253:1007
- Geometry: Three digit boxes 174 x 147 across the top, then a white card hero over a colour band (534 x 671).
- HTML plan: TB-TIMER + a card hero.
- Data: hours left

### H-RING: Ring / stadium outline around the offer [BUILT]
- Built as: `sections-z.heroRing`
- Figma (wireframe/real): 250:3824/255:285, 251:4111/255:283
- Geometry: Thin circle 486 px (or stadium pill 520 x 156) outline around "50% OFF" 100-261 px; ribbon/label bar 433 x 77 across; faint grid lines on brand ground; hand-drawn underline.
- HTML plan: Ring as a generated transparent PNG over a bgcolor cell; offer text live HTML centred on top using a fixed-height cell.
- Data: offer amount
- Background/asset: ring PNG / grid-line ground

### H-TEAR: Torn-paper reveal [BUILT]
- Built as: `sections-z.heroTear`
- Figma (wireframe/real): 251:4192/255:281
- Geometry: Dark paper texture; a torn strip exposes a gradient with huge "50% OFF"; code box and button under.
- HTML plan: Composite image (torn edges + gradient + offer number); code + button live HTML.
- Data: offer amount
- Background/asset: torn paper + gradient (generated)

### H-TIERS: Offer tiers inside the hero [BUILT]
- Built as: `sections-z.heroTiers`
- Figma (wireframe/real): 231:1099/253:1212, 203:6889/33:16642, 250:4045/255:282
- Geometry: 2-3 columns separated by 1 px vertical rules: label 15-24 px ("Orders $50+"), huge % 153 px, small line; tier cards 108 x 26 tab labels; dashed code chip; button.
- HTML plan: Table with 2-3 cells and border-left rules; numbers live text.
- Data: tiered offer (spend thresholds)
- Notes: Also covers Rare Beauty free-gift tiers (other page) for "free gift with $X" offers.

### H-PODIUM: Product on a podium / shelf with splashes [BUILT]
- Built as: `sections-z.heroPodium`
- Figma (wireframe/real): 198:4788/33:11196, 203:7124/33:16643, 238:1342/33:9321
- Geometry: Product cut-out on a coloured podium or shelf, fruit/liquid splash decorations at the edges, headline under with one ALL CAPS key word, code line.
- HTML plan: AI-composited scene image (product cut-out placed on a generated podium); copy live below.
- Data: product cut-out
- Background/asset: AI podium/shelf scene + splashes

### H-FRAME: Whole email in a card over a blurred photo [BUILT]
- Built as: `sections-z.heroFrame`
- Figma (wireframe/real): 198:1469/253:1040
- Geometry: Full-bleed photo 599 x 1399 blurred behind; white rounded card 555 wide containing the whole email body; small ornament divider.
- HTML plan: Outer table with background image; inner 555-wide table with white bgcolor and radius; mobile: card goes full width.
- Data: one lifestyle photo
- Background/asset: blurred photo backdrop

### H-WAVE: Photo with a wave edge into a colour band [BUILT]
- Built as: `sections-z.heroWave`
- Figma (wireframe/real): 198:3936/253:1041, 198:3899/253:1042
- Geometry: Photo 599 x 658, wave vector 647 x 753 cutting into a dark band holding headline 85 px + copy + button 452 x 78.
- HTML plan: Wave as a transparent PNG strip in the band colour placed at the photo bottom.
- Data: photo
- Background/asset: wave strip PNG

### H-VS: Them vs Us headline hero [BUILT]
- Built as: `sections-z.heroVs`
- Figma (wireframe/real): 123:2083/253:1028, 123:2217/253:1029
- Geometry: "Them: ✕ Cheap Tricks" 31 px over "Us: ✓ Real Cacao" 50 px; or "BRAND / vs. / The Other Guys" stacked with a tiny "VS."; pill 321 x 64; photo 653 x 409 with torn bottom.
- HTML plan: Two lines of live text with icon glyphs; photo below.
- Data: brand claim vs category claim (grounded)

### H-SHIP: Shipping-deadline hero [BUILT]
- Built as: `sections-z.heroShip`
- Figma (wireframe/real): 232:1283/253:1221
- Geometry: Headline + dark panel card: gift icon, caps "LET'S GET TO SHIPPING", date tile "THURSDAY / 12TH / STANDARD SHIPPING" (12TH ~37 px).
- HTML plan: Card table with a calendar-tile cell; thin-bordered framed photo under.
- Data: shipping cut-off date (calendar)
- Notes: Holiday sends only.

## divider (10)

### D-CHECKER: Checkerboard strip [BUILT]
- Built as: `sections-x.checkerDivider`
- Figma (wireframe/real): 88:1221/253:1000, 123:1757/253:1024, 106:1213/253:1018
- Geometry: 11 squares 49 x 49 in two staggered rows (98 px tall), 30 px side inset; or full-width.
- HTML plan: existing
- Data: palette

### D-TORN: Torn paper edge [BUILT]
- Built as: `sections-x.tornDivider`
- Figma (wireframe/real): 172:21030/253:1016, 199:6055/253:1208
- Geometry: Strip 649 x 123-137.
- HTML plan: existing
- Data: palette
- Background/asset: torn edge PNG

### D-TAPE: Tape strip [BUILT]
- Built as: `sections-x.tapeDivider`
- Figma (wireframe/real): 172:21139/253:1017
- Geometry: Strip 1300 x 214 rotated.
- HTML plan: existing
- Data: occasion word

### D-MOUNTAIN: Mountain ridge [BUILT]
- Built as: `sections-y.mountainDivider`
- Figma (wireframe/real): 214:8680/253:1217
- Geometry: Vector 734 x 509 ridge.
- HTML plan: existing
- Data: palette

### D-SCALLOP: Scalloped edge [BUILT]
- Built as: `sections-y.scallopDivider`
- Figma (wireframe/real): 227:1087/253:1218
- Geometry: Scalloped top/bottom edge of an offer banner.
- HTML plan: existing
- Data: palette

### D-STRIPE: Hatched / colour stripe [BUILT]
- Built as: `sections-y.stripeDivider`
- Figma (wireframe/real): 242:1093/33:9318, 172:20511/253:1002
- Geometry: 21 px bars or diagonal hatch under the logo.
- HTML plan: existing
- Data: palette

### D-WAVE: Wave edge [BUILT]
- Built as: `sections-z.waveDivider`
- Figma (wireframe/real): 198:3936/253:1041, 198:3899/253:1042, 253:1041
- Geometry: Smooth wave 600 x 40-80 between two colours (used at hero bottom and into footer).
- HTML plan: Transparent PNG per colour pair, or an SVG-to-PNG render in the Worker.
- Data: palette
- Background/asset: wave PNG

### D-SKYLINE: Illustrated skyline / scene edge [BUILT]
- Built as: `sections-z.skylineDivider`
- Figma (wireframe/real): 199:5915/253:1209
- Geometry: Line-illustration skyline strip leading into a dark footer.
- HTML plan: Generated illustration strip (AI or vector) in the footer colour.
- Data: city/scene theme
- Background/asset: AI illustration strip

### D-RIBBON: Ribbon with bow across a seam [BUILT]
- Built as: `sections-z.ribbonDivider`
- Figma (wireframe/real): 172:21003/253:1013
- Geometry: Ribbon band across the full width with a bow centred, at the hero bottom.
- HTML plan: Generated PNG in brand colour.
- Data: palette
- Background/asset: ribbon+bow PNG

### D-DOTS: Small dot clusters [BUILT]
- Built as: `sections-z.dotsDivider`
- Figma (wireframe/real): 199:5291/253:1197
- Geometry: 18 x 4 dot clusters at column centres.
- HTML plan: Tiny inline images or bullet glyphs.
- Data: none

## decoration (2)

### D-UNDERLINE: Hand-drawn underline / squiggle [BUILT]
- Built as: `sections.accentLine`
- Figma (wireframe/real): 249:1541/253:1222, 251:4111/255:283, 242:1093/33:9318
- Geometry: Vector 84 x 21 under a key word or header.
- HTML plan: existing
- Data: accent

### D-PATTERN: Seasonal pattern frame / ground [BUILT]
- Built as: `sections-z.patternDivider`
- Figma (wireframe/real): 123:1757/253:1024, 212:8449/253:1214, 172:20441/253:1001, 214:8820/253:1213
- Geometry: Stars-and-stripes frame (536 wide inner content), line-illustration holiday pattern ground, heart pattern, small festive icons 68 px.
- HTML plan: Background-image pattern tile per occasion (generated once per brand + occasion) with bgcolor fallback.
- Data: occasion
- Background/asset: pattern tile (AI)

## header (4)

### HEAD-INLINE: Section heading on the next section's ground [BUILT]
- Built as: `sections-y.inlineHeader`
- Figma (wireframe/real): (most frames)
- Geometry: Title 29-40 px, optional body 23-38 px under, 20-30 px gap to content.
- HTML plan: existing
- Data: copy

### HEAD-PILL: Header as a pill badge [BUILT]
- Built as: `sections-z.headerPill`
- Figma (wireframe/real): 198:4435/253:1200
- Geometry: Badge 239 x 69 radius full, label 35 px ("MEN'S"), centred.
- HTML plan: Single cell with border-radius 999px and bgcolor.
- Data: category name

### HEAD-RULE: Header with long rules and outlined numerals [BUILT]
- Built as: `sections-z.headerRule`
- Figma (wireframe/real): 119:4254/253:1020
- Geometry: "SKIN —— MINIMALISM" 43 px with a 251 px rule between words; outlined numerals "101" 78 px.
- HTML plan: Table: word | 1 px rule cell | word; numerals with -webkit-text-stroke and a solid fallback.
- Data: copy

### HEAD-MIX: Caps + italic mixed heading [BUILT]
- Built as: `sections-z.headerMix`
- Figma (wireframe/real): 199:5526/33:12013, 255:286, 33:16642
- Geometry: "THE *Barn Jacket* COLLECTION": caps sans 14-18 px around an italic serif phrase 30-40 px.
- HTML plan: Inline spans with two font stacks.
- Data: copy
- Notes: Typographic token, usable in any header.

## products (23)

### P-ALT: Alternating photo | copy rows [BUILT]
- Built as: `sections.productAlt`
- Figma (wireframe/real): 88:1221/253:1000, 172:20552/253:1005
- Geometry: Photo 282 x 217 bleeding 16 px off the edge, name 30 px, desc 24 px, x 305.
- HTML plan: existing
- Data: products

### P-OFFSET: Offset bordered cards [BUILT]
- Built as: `sections-x.productsOffset`
- Figma (wireframe/real): 172:20751/253:1003, 199:5291/253:1197, 200:6480/253:1226
- Geometry: Card 438 x 271 with 2 px border, image 214 x 205 overlapping the card edge (x 33 or 351), name 57 px block, desc 33, button 257 x 55; alternates; 25-50 px between cards.
- HTML plan: existing
- Data: products
- Notes: Variant "BEST FOR:" line (Notice).

### P-SIZES: Product cards with size chips [BUILT]
- Built as: `sections-z.productsSizes`
- Figma (wireframe/real): 172:20625/253:1004, 200:6341/253:1220, 203:6763/255:284
- Geometry: Card 522 x 302, image 225 x 352 overlapping (x 38 / 337 alternating), name 45 px block, "Sizes:" 15 px, chips 46 x 31 in rows (XS S M L XL 2XL...), button full card width.
- HTML plan: Chip row as a nested table of bordered cells; unavailable sizes greyed.
- Data: variant size options + stock (scrape)
- Notes: Urgency: "LIMITED STOCK / Don't say we didn't warn you".

### P-RANKED: Ranked dark cards with medal badges [BUILT]
- Built as: `sections-y.productsRanked`
- Figma (wireframe/real): 198:4810/253:1047
- Geometry: Container 565 x 351, badge 106 x 102, image 248 x 219 breaking out of the card edge, alternating.
- HTML plan: existing
- Data: products + rank labels

### P-PANELS: Bordered colour panels (image top, name/price strip) [BUILT]
- Built as: `sections-y.productsPanels`
- Figma (wireframe/real): 198:1430/253:1044
- Geometry: Panel 466 x 306 + strip 466 x 104; images 308 x 375 and 256 x 325 overlapping; full-width button 466 x 67 under each.
- HTML plan: existing
- Data: products

### P-CHECKER: Checkerboard photo | text tiles [BUILT]
- Built as: `sections-y.productsChecker`
- Figma (wireframe/real): 227:1736/253:1215, 203:6889/33:16642, 106:1213/253:1018
- Geometry: Photo 246-300 x 287-300 beside a dark text block 319 x 300 (name 23, copy 53, button 201 x 34); swapped next row.
- HTML plan: existing
- Data: products

### P-CIRCLES: Circle photos alternating [BUILT]
- Built as: `sections-y.productsCircles`
- Figma (wireframe/real): 198:3899/253:1042
- Geometry: Circles 207 x 207 at x 45 / 345, name 29 px, button 275 x 58, on a 600 x 1010 colour band.
- HTML plan: existing
- Data: products

### P-POLA: Tilted polaroid product cards [BUILT]
- Built as: `sections-y.productsPolaroid`
- Figma (wireframe/real): 199:6241/253:1204
- Geometry: existing
- HTML plan: existing
- Data: products

### P-GRID2: 2 x 2 product grid [BUILT]
- Built as: `assemble products-2up`
- Figma (wireframe/real): 199:5178/253:1043, 198:4435/253:1200, 199:5210/253:1198
- Geometry: Tiles 249 x 363 at x 37 / 308 (22 px gutter), name 23 px, button 249 x 55, 50 px between rows.
- HTML plan: existing
- Data: 4 products

### P-GRID3: 3 x 3 "top picks" mini grid [BUILT]
- Built as: `sections-z.productsGrid3`
- Figma (wireframe/real): 172:20790/253:1007, 205:7184/253:1202, 251:4615/253:1207
- Geometry: Tiles 156-164 x 179-186 at x 36-38 / 218-226 / 398-417, caps name 12-22 px, small button 153-164 x 43; 3 rows, ~50 px between rows.
- HTML plan: 3-column table; stacks to 2 columns at 390 px (last tile centred).
- Data: 6-9 products (use only real ones; drop the last row if fewer)

### P-EDGE3: Edge-to-edge three-up row (centre narrower) [BUILT]
- Built as: `sections-z.productsEdge3`
- Figma (wireframe/real): 249:1541/253:1222
- Geometry: Images 195 / 180 / 195 x 300, no outer margin, 15 px gaps; caps names 20 px under; big 600 x 666 portrait between rows.
- HTML plan: Three cells width 32.5% / 30% / 32.5%, images width 100%.
- Data: collection products

### P-GALLERY: Big photo + thumbnail column [BUILT]
- Built as: `sections-z.productsGallery`
- Figma (wireframe/real): 172:20511/253:1002
- Geometry: Card 558 x 864: main photo 314 x 733 + column of 3 thumbs 160 x 182; title 25 px; alternates side; full bar button 556 x 58.
- HTML plan: Two-cell table; thumbs stacked in the narrow cell.
- Data: 1 product with 4 gallery images

### P-COLLECTION: Editorial collection blocks (J.Crew) [BUILT]
- Built as: `sections-z.productsCollection`
- Figma (wireframe/real): 199:5526/33:12013
- Geometry: Block per collection: HEAD-MIX title, photo 508 x 655, copy 38 px block, 3 thumbs 165 x 240 (x 45/217/389), button 509 x 55; repeated x3, ~70 px apart.
- HTML plan: Stacked rows; thumbs as a 3-cell table.
- Data: collections with a hero photo + 3 products each

### P-BANDS: Full-width collection bands [BUILT]
- Built as: `sections-x.collectionBands`
- Figma (wireframe/real): 172:21139/253:1017, 172:20960/253:1006, 172:21030/253:1016
- Geometry: Bands 600 x 295-296 photo with caps name 37 px + button 282 x 55; 4 bands stacked flush.
- HTML plan: existing
- Data: collections

### P-TICKS: Cut-out with "+" feature bullets and price sticker [BUILT]
- Built as: `sections-z.productsTicks`
- Figma (wireframe/real): 203:6541/33:16641, 203:6889/33:16642
- Geometry: Image 244 x 345 left, name 57 px block at x 337, three "+ feature" lines 20 px, small button 164 x 43; round sticker 109 px "25% Off" overlapping the photo corner; strike/now price 17/24 px.
- HTML plan: Two-cell row; sticker as a round cell positioned with negative margin (or baked into the photo tile).
- Data: product + 3 features + prices

### P-STACK: Stacked option cards with full-width buttons [BUILT]
- Built as: `sections-z.productsStack`
- Figma (wireframe/real): 198:3936/253:1041, 119:3496/253:1019
- Geometry: Card 453 x 564 (tinted): image 381 x 242, name 26 px, desc, full-width button 381 x 76; or full-width card 517 x 266 image + name 29 + copy + button 517 x 74.
- HTML plan: One card table per product with radius and bgcolor.
- Data: products / gift options

### P-GUIDE: Gift-guide rows (narrow column + tall image) [BUILT]
- Built as: `sections-z.productsGuide`
- Figma (wireframe/real): 214:8820/253:1213
- Geometry: Rows 600 x 393: left column 219 wide with thumb 177 x 213, caps name 54 px block, button 179 x 42; right tall image 381 x 393; rows separated by thin rules.
- HTML plan: Two-cell rows; stacks image-first on mobile.
- Data: gift picks per recipient

### P-SPLIT: Two colour panels side by side [BUILT]
- Built as: `sections-z.productsSplit`
- Figma (wireframe/real): 212:8449/253:1214
- Geometry: Columns 301 x 522 and 299 x 522 in two colours: title 25 px, copy 73 px block, button 192 x 40, image bleeding at the bottom.
- HTML plan: Two-cell table, each with its own bgcolor.
- Data: 2 products or recipes

### P-BUNDLE: Bundle contents card + P.S. sticker [BUILT]
- Built as: `sections-z.productsBundle`
- Figma (wireframe/real): 199:5265/253:1201
- Geometry: Card 351 x 508: product 292 x 332, name, strike $64 -> $59; round sticker 151 px "P.S. Offer ends July 31st." overlapping the top-right; "2x item" contents grid.
- HTML plan: Card table; sticker as round cell.
- Data: bundle items + prices + end date

### P-SALECARD: Sale cards: badge, strike price, stars [BUILT]
- Built as: `sections-z.productsSaleCards`
- Figma (wireframe/real): 231:1201/253:1210, 231:1099/253:1212
- Geometry: Cards 250 x 355 in 2 columns (x 43 / 306): image 219 x 210, round "-40%" badge 66 x 69 on the corner, stars 120 x 18, name 17 px, "€265.00 €159.00" strike/now 17 px; button 287 x 42 under the grid.
- HTML plan: 2-column table; badge as round cell over image corner.
- Data: products with compare-at price + rating

### P-OR: Two offers split by an OR badge [BUILT]
- Built as: `sections-z.productsOr`
- Figma (wireframe/real): 119:2327/253:1015
- Geometry: Copy block 113 px, round badge 61 px "OR" centred, second offer line 45 px.
- HTML plan: Centred rows; badge as round cell.
- Data: two offers

### P-CORNER: 2 x 2 grid with a shared-corner % badge [BUILT]
- Built as: `sections-z.productsCorner`
- Figma (wireframe/real): 119:2327/253:1015
- Geometry: Images 249 x 363 at x 37 / 323; round badge 111 px "50% OFF" at the shared corner (x 244); names 23 px; repeated rows.
- HTML plan: Badge row inserted between cells with negative margins; mobile: badge above each pair.
- Data: products + discount

### P-SPOT: Single big product spotlight [BUILT]
- Built as: `sections.spotlight`
- Figma (wireframe/real): 172:21139/253:1017, 119:4254/253:1020, 122:1186/33:15458, 203:7124/33:16643
- Geometry: Image 434-445 x 392-494 centred, name 30 px, copy, button 318 x 65.
- HTML plan: existing
- Data: product

## reviews (10)

### R-STORY: Long story cards [BUILT]
- Built as: `sections-x.reviewsStory`
- Figma (wireframe/real): 251:4615/253:1207
- Geometry: Card 476 x 658 with a 425 x 55 product-name tab, stars 144 x 27, long quote, "Verified Customer" with check 23 px; button 401 x 82 after each.
- HTML plan: existing
- Data: long reviews

### R-POST: Social-post style review [BUILT]
- Built as: `sections-x.reviewPost`
- Figma (wireframe/real): 123:2083/253:1028, 232:1283/253:1221
- Geometry: Card 528 x 349, buyer line 30 px, quote, logo row.
- HTML plan: existing
- Data: review

### R-COLLAGE: Torn-paper photo collage + review card [BUILT]
- Built as: `sections-y.reviewsCollage`
- Figma (wireframe/real): 199:6055/253:1208
- Geometry: Photos 378 x 458 and 306 x 372 overlapping; paper card 552 x 505 with avatar circle 81, stars 153 x 25, name 31, Verified 26.
- HTML plan: existing
- Data: UGC photos + reviews
- Background/asset: old paper texture

### R-STARS: Cut-out + big stars + quote, hairline between [BUILT]
- Built as: `sections-y.reviewsStars`
- Figma (wireframe/real): 199:6010/33:9319
- Geometry: Product 175 x 341 at x 222... stars 185 x 27, quote, 383 px hairline between, 3 rows.
- HTML plan: existing
- Data: reviews

### R-QROWS: Half photo + quote alternating [BUILT]
- Built as: `sections-y.reviewsQuoteRows`
- Figma (wireframe/real): 172:20552/253:1005
- Geometry: Photo 398 x 451 bleeding (x 19 / 168), quote, buyer row 254 x 21; 3 rows 44 px apart.
- HTML plan: existing
- Data: reviews with photos

### R-DEF: Dictionary definition card [BUILT]
- Built as: `sections-z.reviewsDefinition`
- Figma (wireframe/real): 199:5563/253:1205
- Geometry: White card 532 x 225 on red: word 61 px "Protean Protein (n.)", pronunciation 30 px italic, definition 55 px block.
- HTML plan: One card table; copy written by DeepSeek as a definition of the brand's key idea.
- Data: one coined term

### R-DARKQUOTE: Photo + dark quote card rows [BUILT]
- Built as: `sections-z.reviewsDarkQuote`
- Figma (wireframe/real): 199:5915/253:1209
- Geometry: Dark card 299 x 346 beside image 241 x 346, stars 105 x 15, quote 141 px block, name 23; 3 rows.
- HTML plan: Two-cell row, dark bgcolor cell.
- Data: reviews + product photos

### R-FEATURE: Colour panel with tall product + long quote [BUILT]
- Built as: `sections.reviewsFeatured`
- Figma (wireframe/real): 199:5965/33:9320
- Geometry: Panel 600 x 756: product 317 x 617 right, title 63 px, 272 px rule, stars, quote block.
- HTML plan: existing
- Data: one strong review

### R-PILLS: Product with floating benefit pills + review count [BUILT]
- Built as: `sections-z.reviewsPills`
- Figma (wireframe/real): 206:7810/253:1203
- Geometry: Product 315 x 339 / 504 x 351; pills 340-460 x 58-66 overlapping the photo; badge "503+ verified reviews"; button 309 x 60.
- HTML plan: Photo cell then pill rows with negative top margin (stacked on mobile).
- Data: product + 3 benefits + review count

### R-UGCTAG: "Tag us #hashtag" UGC band [BUILT]
- Built as: `sections-z.reviewsUgcTag`
- Figma (wireframe/real): 249:2569/253:1225, 255:3717 (other page)
- Geometry: Dark band 600 x 332 with copy 170 px block and hashtag; optional 4-photo strip.
- HTML plan: Band row + optional 4-cell photo row.
- Data: hashtag / instagram handle (scrape)

## offer (11)

### O-CODE: Code reminder / coupon ticket [BUILT]
- Built as: `sections.codeReminder / sections-y.closingTicket`
- Figma (wireframe/real): (many)
- Geometry: Code chip 114 x 45 or dashed ticket.
- HTML plan: existing
- Data: code

### O-TIERCODES: Tiered coupon tickets with scissors [BUILT]
- Built as: `sections-z.offerTierCodes`
- Figma (wireframe/real): 172:21139/253:1017
- Geometry: Tickets 493 x 160 dashed border, scissors icon 47 x 25 at the left, "20% off on orders over $100" 29 px + "with code: CODE20"; 2-3 tiers 28 px apart.
- HTML plan: One dashed-border table per tier.
- Data: tiered codes

### O-REFER: Refer-a-friend band [BUILT]
- Built as: `sections-z.offerRefer`
- Figma (wireframe/real): 172:20790/253:1007, 205:7184/253:1202, 253:1207
- Geometry: Colour band 600 x 313 with inner card 540 x 253: "REFER A FRIEND" 39 px, "Earn $20 when you refer a friend" 22 px, button 283 x 57.
- HTML plan: Band + card table.
- Data: referral offer (only if the brand has a programme; else skip)

### O-STAT: Stat callout box [BUILT]
- Built as: `sections.calloutInfographic`
- Figma (wireframe/real): 205:7184/253:1202
- Geometry: Box 469 x 208: graph icon 257 x 249, big "147%" 40+ px, caption.
- HTML plan: existing
- Data: one real stat (scrape)

### O-BEFOREAFTER: Before / after split [BUILT]
- Built as: `sections-z.offerBeforeAfter`
- Figma (wireframe/real): 205:7184/253:1202
- Geometry: Image 452 x 433 split; labels "AFTER" / "BEFORE" in pills 170 x 69 at the top corners.
- HTML plan: One photo (real before/after from the brand only) + label row.
- Data: real before/after image
- Notes: Never AI-generate before/after.

### O-BENEFITROWS: Circle photo + outlined pill benefit rows [BUILT]
- Built as: `sections-z.offerBenefitRows`
- Figma (wireframe/real): 205:7184/253:1202
- Geometry: Circle 129 in a 140 outline ring at x 44; outlined pill 398 x 114 with copy 37-47 px; 3 rows 20 px apart.
- HTML plan: Two-cell rows; pill as bordered radius cell.
- Data: 3 benefits + photos

### O-FREEGIFT: Free-gift tiers [BUILT]
- Built as: `sections-z.offerFreeGift`
- Figma (wireframe/real): 231:1201/253:1210, 31:6285 (other page)
- Geometry: Rows: circle photo + caps "FREE ... with $X order" + code; soft cards with round % badge.
- HTML plan: Rows of two-cell tables.
- Data: gift-with-purchase tiers
- Notes: Supports the owner's "free gift" offer variants.

### O-SHIPCARD: Shipping-deadline card [BUILT]
- Built as: `sections-z.offerShipCard`
- Figma (wireframe/real): 232:1283/253:1221
- Geometry: See H-SHIP; also usable mid-email.
- HTML plan: Card table.
- Data: cut-off date

### O-CATTILES: Category tile buttons [BUILT]
- Built as: `sections-z.offerCategoryTiles`
- Figma (wireframe/real): 242:1093/33:9318, 238:1342/33:9321
- Geometry: 3 x 4 outline buttons 167 x 43 at x 29 / 216 / 403, 21 px row gaps; or 2 x 3 gradient tiles with an arrow circle.
- HTML plan: Table of bordered link cells.
- Data: collection names + URLs

### O-PERKS: Icon perks / trust row [BUILT]
- Built as: `sections-y.trustBadges / trustLined / trustMarquee`
- Figma (wireframe/real): (many)
- Geometry: existing
- HTML plan: existing
- Data: brand perks

### O-PRESS: "As seen in" press logo row [BUILT]
- Built as: `sections-z.offerPress`
- Figma (wireframe/real): 253:1023, 253:1203, 255:6283 (other page)
- Geometry: Row of 4-6 greyscale press logos ~40 px tall, small caps label above.
- HTML plan: Logos as images with a single-colour filter applied at render; drop the row if fewer than 3 real logos.
- Data: press mentions with logos (scrape)

## education (11)

### E-MYTH: Myth / fact cards [BUILT]
- Built as: `sections-x.mythFact`
- Figma (wireframe/real): 119:4177/253:1023
- Geometry: Header 508 x 89 + body 508 x 267, reality/fact lines split by a 482 px rule.
- HTML plan: existing
- Data: myths

### E-TIPS: Numbered tips with thumbnails [BUILT]
- Built as: `sections-x.tipsList`
- Figma (wireframe/real): 121:4530/253:1022
- Geometry: existing
- HTML plan: existing
- Data: tips

### E-PILLS: Two tall pill columns of steps [BUILT]
- Built as: `sections-x.pillColumns`
- Figma (wireframe/real): 119:4352/253:1021
- Geometry: Pills 272 x 661-804, circle images 212 on top, numbered steps 27 px dots.
- HTML plan: existing
- Data: routine steps

### E-TABS: Step tab bar above product rows [BUILT]
- Built as: `sections-y.stepsTabs`
- Figma (wireframe/real): 199:5125/253:1199
- Geometry: Tab 605 x 73, row card 631 x 381, image 164 x 271 bleeding left, button 401 x 82.
- HTML plan: existing
- Data: routine

### E-ANNOT: Annotated product / model [BUILT]
- Built as: `sections-x.annotatedProduct`
- Figma (wireframe/real): 199:5210/253:1198, 122:1186/33:15458
- Geometry: Image 502 x 730 with feature labels 47 px + lines.
- HTML plan: existing
- Data: features

### E-STAGGER: Staggered 2 x 2 cards, one dark [BUILT]
- Built as: `sections-z.eduStagger`
- Figma (wireframe/real): 119:4254/253:1020
- Geometry: Cards 198 x 230 at x 118 / 331, second row offset; one card dark; bold key words 107 px block.
- HTML plan: 2-column table with top padding offset on the right column.
- Data: 4 short facts

### E-CHECKS: Product + check list [BUILT]
- Built as: `sections-z.eduChecks`
- Figma (wireframe/real): 123:1757/253:1024
- Geometry: Image 218 x 316 + 3 checkmark lines 32 x 27 icons, features 20 px.
- HTML plan: Two-cell row.
- Data: 3 features

### E-STORY: Customer / brand story blocks [BUILT]
- Built as: `sections-z.eduStory`
- Figma (wireframe/real): 123:1697/33:11898
- Geometry: Underlined name heading 29 px, intro 104 px block, long paragraph 209 px block, two photos 398 x 355 and 251 x 232 overlapping; repeated; 2 stacked outline buttons 296 x 54.
- HTML plan: Stacked rows; overlapping photos as one composed image or a 2-cell row.
- Data: stories + photos

### E-ARTICLE: Blog article body [BUILT]
- Built as: `sections-z.eduArticle`
- Figma (wireframe/real): 123:1757/253:1024
- Geometry: Title 29 px, 4-5 paragraphs 104-120 px blocks at x 77 (446 wide), a pull line 24 px, button 432 x 64 between parts.
- HTML plan: Plain text rows, max 446 px wide, 1.55 line-height.
- Data: article copy (DeepSeek, grounded)

### E-TIPBAND: Full-photo tip band [RETIRED]
- RETIRED v264 (the owner, Dec 16 2026): tip copy over a product photo; removed from the variety swap, pickers and the renderer
- Figma (wireframe/real): 122:1186/33:15458
- Geometry: Photo 601 x 556 with "TIP" label 29 px and a line 41 px over it, button 306 x 59.
- HTML plan: Background-image cell + live text.
- Data: one tip + photo

### E-OPTIONS: Option rows: photo | white card with accent title [BUILT]
- Built as: `sections-z.eduOptions`
- Figma (wireframe/real): 106:1213/253:1018
- Geometry: Photo 248 x 300 + card 319 x 300: accent "For Big Flavor:" 23 px, copy, button 217 x 67; full-width note card 576 x 167 after.
- HTML plan: Variant of P-CHECKER with a white card.
- Data: options

## comparison (2)

### V-TABLE: Comparison table with product photos on top [BUILT]
- Built as: `sections-x.compareTable`
- Figma (wireframe/real): 123:2083/253:1028, 123:2217/253:1029
- Geometry: Columns 195 x 903 (or 208 x 949), circles 122 on top, row labels 38-45 px, ✓ / ✕ cells.
- HTML plan: existing
- Data: grounded us/them rows

### V-COLS: Raised brand column vs others [BUILT]
- Built as: `sections-y.versusColumns`
- Figma (wireframe/real): 123:3363/253:1031, 123:2924/253:1030, 255:6283 (other page)
- Geometry: Brand column 270 x 848 (circle 212) raised above others 229 x 721 (circle 166); check icons 23 px.
- HTML plan: existing
- Data: grounded comparison
- Notes: Brand column now raised with a "The better choice" tab (t404u).

## closing (9)

### C-STATEMENT: Statement closing [BUILT]
- Built as: `sections-y.closingStatement`
- Figma (wireframe/real): 172:20605/33:6817, 123:3363/253:1031
- Geometry: Title 47 px, copy 94 px block.
- HTML plan: existing
- Data: copy

### C-BAND: Slanted/colour band closing [BUILT]
- Built as: `sections-y.closingBand`
- Figma (wireframe/real): (many)
- Geometry: existing
- HTML plan: existing
- Data: copy

### C-PICKS: P.S. you might also love 2 x 2 [BUILT]
- Built as: `sections-y.closingPicks`
- Figma (wireframe/real): 203:7164/33:16640
- Geometry: Tiles 258 x 286, names 12 px caps.
- HTML plan: existing
- Data: 4 products

### C-TICKET: Coupon ticket closing [BUILT]
- Built as: `sections-y.closingTicket`
- Figma (wireframe/real): 198:1469/253:1040
- Geometry: existing
- HTML plan: existing
- Data: code

### C-SIGNED: Signed closing [BUILT]
- Built as: `sections-y.closingSigned`
- Figma (wireframe/real): 253:1209
- Geometry: existing
- HTML plan: existing
- Data: signature

### C-PHOTO: Full-bleed closing photo with headline + button [BUILT]
- Built as: `sections-z.closingPhoto`
- Figma (wireframe/real): 88:1221/253:1000, 203:7124/33:16643, 123:1697/33:11898, 198:4788/33:11196
- Geometry: Photo 600 x 310-1067, title 38-40 px, copy, button 296-415 x 54-67; text in the photo's calm area.
- HTML plan: Background-image cell + VML; needs an image-kit backdrop with a calm area.
- Data: calm photo
- Background/asset: kit backdrop
- Notes: Re-enable once the image kit gives clean backdrops.

### C-PODIUM: Product / box on a podium closing [BUILT]
- Built as: `sections-z.closingPodium`
- Figma (wireframe/real): 199:5125/253:1199, 200:6480/253:1226, 253:1003
- Geometry: Image 649 x 799 product group or box with splash.
- HTML plan: Single image row (AI composite or real group shot).
- Data: product cut-outs
- Background/asset: AI podium scene

### C-EBOOK: Lead-magnet card (ebook/guide) [BUILT]
- Built as: `sections-z.closingEbook`
- Figma (wireframe/real): 121:4530/253:1022
- Geometry: Circle-cut image + italic serif "Access Your Free Recovery Ebook" + button.
- HTML plan: Two-cell row.
- Data: a real free resource (skip if none)

### C-REFER: Refer-a-friend closing [BUILT]
- Built as: `sections-z.closingRefer`
- Figma (wireframe/real): 172:20790/253:1007
- Geometry: See O-REFER.
- HTML plan: See O-REFER.
- Data: referral programme

## footer (6)

### F-WORD: Giant wordmark footer [BUILT]
- Built as: `sections-y.footerWordmark`
- Figma (wireframe/real): 255:287, 253:1197
- Geometry: Dark ground, pill buttons, giant full-width wordmark.
- HTML plan: existing
- Data: logo / brand name

### F-WATERMARK: Faded giant wordmark behind links [BUILT]
- Built as: `sections-z.footerWatermark`
- Figma (wireframe/real): 249:2446/33:16639, 249:2591/33:16638
- Geometry: Wordmark ~125 px at 8-12% opacity behind the link list.
- HTML plan: Wordmark as a background image (rendered text PNG) behind the link table.
- Data: brand name

### F-BOXES: 2 x 2 / 5 outline pill buttons footer [BUILT]
- Built as: `sections-y.footerBoxes`
- Figma (wireframe/real): 255:287, 253:1205, 253:1204
- Geometry: Pills ~260 x 48, last one full width.
- HTML plan: existing
- Data: nav links

### F-LINED: Ruled minimal footer [BUILT]
- Built as: `sections-y.footerLined`
- Figma (wireframe/real): 248:1497/253:1219
- Geometry: Rule 805 x 2 (full width), 3 links 11 px at x 27 / 214 / 430, socials 39-60 px, unsubscribe 11 px.
- HTML plan: existing
- Data: links + socials

### F-SCRIPT: Script signature footer [BUILT]
- Built as: `sections-z.footerScript`
- Figma (wireframe/real): 253:1209
- Geometry: Script signature, 2 x 2 buttons, socials, logo on dark after a skyline edge.
- HTML plan: Signature as text in a script stack; buttons as F-BOXES.
- Data: founder/brand name

### F-PRESS: Footer with press logos and category pills [BUILT]
- Built as: `sections-z.footerPress`
- Figma (wireframe/real): 253:1023
- Geometry: Press logo row then "Shop By Category" 2 pills.
- HTML plan: O-PRESS + pill row inside the footer.
- Data: press logos

## layout-mode (2)

### M-CARD: Body inside a card over a photo/colour ground [BUILT]
- Built as: `sections-z.cardMode`
- Figma (wireframe/real): 198:1469/253:1040, 172:20790/253:1007
- Geometry: Outer ground (photo or colour), inner 534-555 white card with radius 16-24.
- HTML plan: Outer table bg + inner fixed-width table.
- Data: ground image or colour
- Background/asset: ground image

### M-FRAME: Thin bordered frame around photo blocks [BUILT]
- Built as: `sections-z.productsFramed`
- Figma (wireframe/real): 249:2569/253:1225, 232:1283/253:1221
- Geometry: Photos 473 x 499 inside a 1-2 px frame with 12-16 px inset.
- HTML plan: Nested table with border.
- Data: photos
