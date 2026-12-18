# Section library from the Figma "Applicable To All Niches" page (file pngRqa1mhHznOFpOerXiKL, page 0:1).
# One entry per distinct section type. Geometry is measured from the editable wireframes
# (docs/figma/all-niches-wireframes.json, px at the 600-wide email canvas). Style notes come from the paired real
# brand emails (screenshots). Status: BUILT = exists in src/design/library (function named), PARTIAL = close
# equivalent exists but needs the variant described, NEW = not built.
# Run: python3 scripts/figma/library-data.py  -> writes docs/figma/section-library.json and docs/figma/SECTION-LIBRARY.md

import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

L = []
def S(id, part, name, status, fn, sources, geometry, html, data, notes='', bg=''):
    L.append(dict(id=id, part=part, name=name, status=status, built_fn=fn, sources=sources,
                  geometry=geometry, html_plan=html, data_needs=data, notes=notes, background=bg))

# ---------------------------------------------------------------- TOP BARS (above or inside the hero top)
S('TB-ANN', 'top-bar', 'Announcement strip', 'BUILT', 'sections.campaignBar',
  ['199:5125/253:1199', '205:7184/253:1202', '172:20605/33:6817'],
  '600 x 47-89 full-width colour strip; one line of caps 14-18 px, letter-spacing 0.12-0.18em; sits above the logo.',
  '<tr><td bgcolor=accent align=center style="padding:14px 24px;font:600 14px/1.3 caps">PROMO COPY</td></tr>',
  'offer line or code', 'Variant: "INVITE A FRIEND" referral strip (205:7184).')
S('TB-STARS', 'top-bar', 'Rating strip', 'NEW', None,
  ['199:5563/253:1205', '199:5965/33:9320', '199:6010/33:9319', '199:5915/253:1209'],
  '600 x 104 band; 5 stars 27 px each (40 px pitch) + "4.8 from 17,000+ reviews" 15-16 px; centred.',
  'One table row: inline stars (text glyph or 5 small PNG/SVG stars in the accent colour) + caption.',
  'review count + average rating (scrape). Hide when either is missing.')
S('TB-NAV', 'top-bar', 'Link row under logo', 'NEW', None,
  ['242:1093/33:9318', '249:2446/33:16639'],
  '600 x 52-65; 3-6 caps links 12-20 px spread evenly (x 0/159/318/477), optional thin rule under.',
  'Table with N equal cells, each a text link; collapses to 2 rows at 390 px.',
  'collection names + URLs (scrape nav)')
S('TB-TIMER', 'top-bar', 'Countdown boxes', 'NEW', None,
  ['172:20790/253:1007', '203:6541/33:16641', '203:6889/33:16642', '251:4615/253:1207'],
  '3 boxes 174 x 147 (digits ~120 px, label 14 px under), 20 px gaps; either a full-width band at the very top or one box pinned top-right of the hero (x 404, y 28).',
  'Static: render "48 : 00 : 00" style boxes as table cells (no live timer in email). Optional hosted GIF timer later.',
  'end date / hours left of the offer (campaign calendar)', 'Only for urgency/flash sends.')
S('TB-STRIPE', 'top-bar', 'Three-colour stripe', 'BUILT', 'sections-y.stripeDivider',
  ['172:20511/253:1002'], '600 x 21; three 200 px colour bars.', 'One row, three cells with bgcolor.', 'palette')

# ---------------------------------------------------------------- HEROES
S('H-A', 'hero', 'Photo-sampled band hero (W1 model)', 'BUILT', 'sections.heroBandPhoto',
  ['(Graza/Curie refs)'], 'Copy on a band sampled from the photo, photo below blending into the band.', 'existing', 'hero photo',
  'the owner: the model for blending packshots.')
S('H-OVER', 'hero', 'Full-bleed photo, copy over a fade', 'BUILT', 'sections-y.heroOverlay',
  ['88:1221/253:1000', '172:20625/253:1004', '198:1430/253:1044', '198:4788/33:11196', '200:6467/253:1223', '199:5125/253:1199', '203:7124/33:16643', '249:2569/253:1225', '251:4530/255:286'],
  'Photo 600 x 756-1274 (most 776-990); gradient 600 x 552-562 from the top for legibility; logo 152 x 48 at y 27; headline block 280-470 px from top; CTA 401-415 x 67-82 centred at y 570-690.',
  'Background-image cell with VML fallback; copy in a centred inner table; gradient as a PNG overlay or a solid fallback band.',
  'lifestyle photo with calm area (top or bottom third)')
S('H-BIGOFFER', 'hero', 'Stacked offer headline, huge middle line', 'NEW', None,
  ['88:1221/253:1000', '172:20960/253:1006', '231:1201/253:1210', '199:5125/253:1199'],
  'Three lines: small line 50 px ("Sale Is Here"), huge line 96-147 px ("20% OFF"), small line 50 px; line-height ~1.0; optional soft text shadow on photo grounds (0 4 20 rgba(0,0,0,.6)).',
  'Three stacked <div>s in the hero copy cell; the huge line uses the display font; on mobile scale the huge line to ~22vw max 96 px.',
  'offer amount', 'Variant H-CONTINUE (231:1201): headline continues BELOW the photo in the accent colour.')
S('H-PANEL', 'hero', 'Rounded dark panel headline over photo', 'BUILT', 'sections-y.heroPanel',
  ['172:20960/253:1006', '255:289'], 'Panel 497 x 275 r 16-24, 3-line headline with accent middle line, code chip 114 x 45, button.', 'existing', 'photo + offer')
S('H-TAPE', 'hero', 'Diagonal tape strips across the photo', 'PARTIAL', 'sections-x.tapeDivider (divider only)',
  ['172:20960/253:1006', '172:21139/253:1017'],
  'Two strips 1300-1400 x 214-282 rotated ~-8 and +6 deg, repeating "Black Friday · Black Friday" 115-147 px text, crossing the photo bottom.',
  'Pre-rendered PNG strip (generated per brand colour) laid over the photo bottom with negative margin; text baked in an image is allowed here because it is decorative and repeated.',
  'occasion word', 'Needs a hero mode for the existing tape asset.', bg='tape strip PNG per brand')
S('H-WORD', 'hero', 'One giant word / numerals', 'BUILT', 'sections-y.heroBigWord',
  ['249:1617/253:1224', '242:1093/33:9318'], 'Word or year 169-261 px, sub 40 px, button 239 x 47.', 'existing', 'occasion word',
  'Variant: metallic gradient numerals "2025" (Bronze Snake) via gradient image text.')
S('H-REPEAT', 'hero', 'Repeated-word stack beside a huge %', 'NEW', None,
  ['172:21003/253:1013', '200:6514/253:1216'],
  '600 x 1903 single colour ground; "EXTRA" x5 stacked 80 px left; "10" 140-161 px + "%" 125 px + "off" 121 px right; small "ENJOY AN" 24 px; star decorations 52 px.',
  'Two-column table: left a stack of the repeated word (opacity steps 100/70/45/25/12%), right the big offer.',
  'offer amount', bg='sparkle/star decorations')
S('H-RAYS', 'hero', 'Converging line rays + centred product', 'NEW', None,
  ['119:2327/253:1015'],
  '600 x 520 dark ground; ~20 thin lines 329 x 311 fanning from both edges to the centre; "Black Friday Savings" 96 px; product centred.',
  'Rays as a pre-rendered background image (one per brand colour); headline + cut-out on top.',
  'product cut-out', bg='rays PNG (generated)')
S('H-STICKER', 'hero', 'Round sticker badge on the hero', 'NEW', None,
  ['118:2245/253:1014', '200:6328/253:1211'],
  'Sticker 157 x 157 at x 400, y 234, text "CYBER MONDAY SALE" 30 px on a circle; headline 73-147 px.',
  'Sticker as a small PNG (circle + curved text) or a round <td> with border-radius 50% and straight 2-line text.',
  'occasion name')
S('H-EDIT', 'hero', 'Editorial left/centred serif title', 'BUILT', 'sections-y.heroEditorial',
  ['172:20605/33:6817', '199:5526/33:12013', '205:7283/253:1039', '203:7164/33:16640'],
  'Kicker 22-26 px, title 52-70 px, sub 47 px, text x 24 (left) or centred; image below 600 x 583 or grid.', 'existing', 'title + photo')
S('H-SCRIPT', 'hero', 'Script word + caps word headline', 'NEW', None,
  ['249:2591/33:16638', '205:7283/253:1039', '238:1342/33:9321'],
  'Spaced caps 30 px ("IT\'S YA") above a huge handwritten/script word 137 px ("Birthday"); or script "the new" 30 px over serif "Anaya Top" 56 px; doodle accent.',
  'Script word as live text in a web font with a fallback stack; if the brand has no script face, render the word as an image (allowed: one word).',
  'theme word', 'Fits birthday, holiday, launch.')
S('H-GRADIENT', 'hero', 'Soft mesh-gradient band headline', 'NEW', None,
  ['248:1497/253:1219', '249:2619/255:280'],
  'Band 600 x 549; two-colour mesh gradient; caps headline 17/50 px, the key line with a 3 px offset accent shadow; bar button 465 x 49; full photo below.',
  'Gradient as a generated background image (brand colours), solid fallback bgcolor; copy centred.',
  'two brand colours', bg='mesh gradient PNG (generated)')
S('H-MOSAIC', 'hero', 'Photo grid hero', 'BUILT', 'sections-y.heroMosaic',
  ['199:5526/33:12013', '253:1197'], '3 x 2 tiles 174 x 187, 10 px gaps, x 29/213/396.', 'existing', '6 photos (UGC or lifestyle)')
S('H-MASONRY', 'hero', 'Staggered masonry grid with dot separators', 'NEW', None,
  ['199:5291/253:1197'],
  '3 columns 147 wide at x 64/228/393, heights 254/221/254 then 187/221/84, gaps 14-34; small dot clusters 18 x 4 between; title 12-14 px caps above.',
  'Three column cells each with stacked images of different heights; dots as tiny inline images.',
  '6-8 photos')
S('H-STRIP', 'hero', 'Tilted photo strip', 'BUILT', 'sections-y.heroStrip',
  ['199:6055/253:1208'], '4 photos 245 x 288 overlapping, stepped 27 px down each, bleeding off both edges.', 'existing', '4 UGC photos')
S('H-SPLIT', 'hero', 'Copy band beside photo', 'BUILT', 'sections-y.heroSplit', ['253:1217'], 'existing', 'existing', 'photo')
S('H-ARCH', 'hero', 'Arch-topped photo', 'BUILT', 'sections-y.heroArch', ['119:4254/253:1020'],
  'Photo 599 x 783 with a huge top radius; HEADING 56/31 px overlaid at the bottom.', 'existing', 'photo')
S('H-CARD', 'hero', 'Paper card lifting over the photo', 'BUILT', 'sections-y.heroCard', ['121:4530/253:1022'],
  'Photo 745 x 975 (cropped), card overlapping the photo bottom.', 'existing', 'photo')
S('H-POLA', 'hero', 'Taped polaroid', 'BUILT', 'sections-y.heroPolaroid', ['199:6241/253:1204'],
  'Photo 321 x 395 in a 396 x 462 frame on a paper ground.', 'existing', 'photo', bg='paper texture')
S('H-FLY', 'hero', 'Flying cut-outs around the product (launch / new drop)', 'NEW', None,
  ['198:1430/253:1044', '199:5265/253:1201'],
  'Hero 600 x 1399; two-tone headline 39-45 px caps ("NEW DROP" / "BIG TOP POPCORN"); wide button 486 x 67; big tilted pack bleeding off the right edge; 4-6 small cut-out pieces 150-440 px scattered, some bleeding off edges; was/now price pill.',
  'One composed image (product cut-out + scattered pieces on the brand ground) generated per send, headline and button as live HTML above it. Do not place live text over the composite.',
  'product cut-out(s) + brand colour', 'the owner wants AI versions of this (MaryJane new drop, Big Top Popcorn).',
  bg='AI composite: scattered product pieces on brand ground')
S('H-CIRCLES', 'hero', 'Round photos bleeding off an edge', 'NEW', None,
  ['212:8449/253:1214', '198:3899/253:1042', '198:1469/253:1040'],
  'Centre circle 330, side circles 261 at x -53 and 411, top at y -49 to -83 (bleed off the top), or bottom-bleed variant; headline 90 px under, copy 43 px, button 308 x 66.',
  'Composite image of three circles cropped at the edge (rendered once per send from product/lifestyle photos), copy below as live HTML.',
  '3 photos (food/plates/products)', bg='optional pattern ground')
S('H-LETTER', 'hero', 'Mock email card hero', 'PARTIAL', 'sections-x.letterEmail / sections-y.founderMail',
  ['206:7810/253:1203'],
  'Soft gradient ground, white card with "To:" / "Subject: Your 20% OFF ends tonight" lines 19-23 px, envelope badge; "From X to Y" headline with accent word.',
  'Reuse letterEmail card markup in hero position.', 'offer + subject line', 'Needs a hero mode.')
S('H-COUNTDOWN', 'hero', 'Countdown-led hero', 'NEW', None,
  ['251:4615/253:1207', '172:20790/253:1007'],
  'Three digit boxes 174 x 147 across the top, then a white card hero over a colour band (534 x 671).',
  'TB-TIMER + a card hero.', 'hours left')
S('H-RING', 'hero', 'Ring / stadium outline around the offer', 'NEW', None,
  ['250:3824/255:285', '251:4111/255:283'],
  'Thin circle 486 px (or stadium pill 520 x 156) outline around "50% OFF" 100-261 px; ribbon/label bar 433 x 77 across; faint grid lines on brand ground; hand-drawn underline.',
  'Ring as a generated transparent PNG over a bgcolor cell; offer text live HTML centred on top using a fixed-height cell.',
  'offer amount', bg='ring PNG / grid-line ground')
S('H-TEAR', 'hero', 'Torn-paper reveal', 'NEW', None,
  ['251:4192/255:281'],
  'Dark paper texture; a torn strip exposes a gradient with huge "50% OFF"; code box and button under.',
  'Composite image (torn edges + gradient + offer number); code + button live HTML.',
  'offer amount', bg='torn paper + gradient (generated)')
S('H-TIERS', 'hero', 'Offer tiers inside the hero', 'NEW', None,
  ['231:1099/253:1212', '203:6889/33:16642', '250:4045/255:282'],
  '2-3 columns separated by 1 px vertical rules: label 15-24 px ("Orders $50+"), huge % 153 px, small line; tier cards 108 x 26 tab labels; dashed code chip; button.',
  'Table with 2-3 cells and border-left rules; numbers live text.',
  'tiered offer (spend thresholds)', 'Also covers Rare Beauty free-gift tiers (other page) for "free gift with $X" offers.')
S('H-PODIUM', 'hero', 'Product on a podium / shelf with splashes', 'NEW', None,
  ['198:4788/33:11196', '203:7124/33:16643', '238:1342/33:9321'],
  'Product cut-out on a coloured podium or shelf, fruit/liquid splash decorations at the edges, headline under with one ALL CAPS key word, code line.',
  'AI-composited scene image (product cut-out placed on a generated podium); copy live below.',
  'product cut-out', bg='AI podium/shelf scene + splashes')
S('H-FRAME', 'hero', 'Whole email in a card over a blurred photo', 'NEW', None,
  ['198:1469/253:1040'],
  'Full-bleed photo 599 x 1399 blurred behind; white rounded card 555 wide containing the whole email body; small ornament divider.',
  'Outer table with background image; inner 555-wide table with white bgcolor and radius; mobile: card goes full width.',
  'one lifestyle photo', bg='blurred photo backdrop')
S('H-WAVE', 'hero', 'Photo with a wave edge into a colour band', 'NEW', None,
  ['198:3936/253:1041', '198:3899/253:1042'],
  'Photo 599 x 658, wave vector 647 x 753 cutting into a dark band holding headline 85 px + copy + button 452 x 78.',
  'Wave as a transparent PNG strip in the band colour placed at the photo bottom.',
  'photo', bg='wave strip PNG')
S('H-VS', 'hero', 'Them vs Us headline hero', 'NEW', None,
  ['123:2083/253:1028', '123:2217/253:1029'],
  '"Them: ✕ Cheap Tricks" 31 px over "Us: ✓ Real Cacao" 50 px; or "BRAND / vs. / The Other Guys" stacked with a tiny "VS."; pill 321 x 64; photo 653 x 409 with torn bottom.',
  'Two lines of live text with icon glyphs; photo below.', 'brand claim vs category claim (grounded)')
S('H-SHIP', 'hero', 'Shipping-deadline hero', 'NEW', None,
  ['232:1283/253:1221'],
  'Headline + dark panel card: gift icon, caps "LET\'S GET TO SHIPPING", date tile "THURSDAY / 12TH / STANDARD SHIPPING" (12TH ~37 px).',
  'Card table with a calendar-tile cell; thin-bordered framed photo under.',
  'shipping cut-off date (calendar)', 'Holiday sends only.')

# ---------------------------------------------------------------- DIVIDERS / TRANSITIONS
S('D-CHECKER', 'divider', 'Checkerboard strip', 'BUILT', 'sections-x.checkerDivider',
  ['88:1221/253:1000', '123:1757/253:1024', '106:1213/253:1018'], '11 squares 49 x 49 in two staggered rows (98 px tall), 30 px side inset; or full-width.', 'existing', 'palette')
S('D-TORN', 'divider', 'Torn paper edge', 'BUILT', 'sections-x.tornDivider', ['172:21030/253:1016', '199:6055/253:1208'], 'Strip 649 x 123-137.', 'existing', 'palette', bg='torn edge PNG')
S('D-TAPE', 'divider', 'Tape strip', 'BUILT', 'sections-x.tapeDivider', ['172:21139/253:1017'], 'Strip 1300 x 214 rotated.', 'existing', 'occasion word')
S('D-MOUNTAIN', 'divider', 'Mountain ridge', 'BUILT', 'sections-y.mountainDivider', ['214:8680/253:1217'], 'Vector 734 x 509 ridge.', 'existing', 'palette')
S('D-SCALLOP', 'divider', 'Scalloped edge', 'BUILT', 'sections-y.scallopDivider', ['227:1087/253:1218'], 'Scalloped top/bottom edge of an offer banner.', 'existing', 'palette')
S('D-STRIPE', 'divider', 'Hatched / colour stripe', 'BUILT', 'sections-y.stripeDivider', ['242:1093/33:9318', '172:20511/253:1002'], '21 px bars or diagonal hatch under the logo.', 'existing', 'palette')
S('D-WAVE', 'divider', 'Wave edge', 'NEW', None, ['198:3936/253:1041', '198:3899/253:1042', '253:1041'],
  'Smooth wave 600 x 40-80 between two colours (used at hero bottom and into footer).', 'Transparent PNG per colour pair, or an SVG-to-PNG render in the Worker.', 'palette', bg='wave PNG')
S('D-SKYLINE', 'divider', 'Illustrated skyline / scene edge', 'NEW', None, ['199:5915/253:1209'],
  'Line-illustration skyline strip leading into a dark footer.', 'Generated illustration strip (AI or vector) in the footer colour.', 'city/scene theme', bg='AI illustration strip')
S('D-RIBBON', 'divider', 'Ribbon with bow across a seam', 'NEW', None, ['172:21003/253:1013'],
  'Ribbon band across the full width with a bow centred, at the hero bottom.', 'Generated PNG in brand colour.', 'palette', bg='ribbon+bow PNG')
S('D-DOTS', 'divider', 'Small dot clusters', 'NEW', None, ['199:5291/253:1197'], '18 x 4 dot clusters at column centres.', 'Tiny inline images or bullet glyphs.', 'none')
S('D-UNDERLINE', 'decoration', 'Hand-drawn underline / squiggle', 'BUILT', 'sections.accentLine',
  ['249:1541/253:1222', '251:4111/255:283', '242:1093/33:9318'], 'Vector 84 x 21 under a key word or header.', 'existing', 'accent')
S('D-PATTERN', 'decoration', 'Seasonal pattern frame / ground', 'NEW', None,
  ['123:1757/253:1024', '212:8449/253:1214', '172:20441/253:1001', '214:8820/253:1213'],
  'Stars-and-stripes frame (536 wide inner content), line-illustration holiday pattern ground, heart pattern, small festive icons 68 px.',
  'Background-image pattern tile per occasion (generated once per brand + occasion) with bgcolor fallback.', 'occasion', bg='pattern tile (AI)')

# ---------------------------------------------------------------- SECTION HEADERS
S('HEAD-INLINE', 'header', 'Section heading on the next section\'s ground', 'BUILT', 'sections-y.inlineHeader', ['(most frames)'],
  'Title 29-40 px, optional body 23-38 px under, 20-30 px gap to content.', 'existing', 'copy')
S('HEAD-PILL', 'header', 'Header as a pill badge', 'NEW', None, ['198:4435/253:1200'],
  'Badge 239 x 69 radius full, label 35 px ("MEN\'S"), centred.', 'Single cell with border-radius 999px and bgcolor.', 'category name')
S('HEAD-RULE', 'header', 'Header with long rules and outlined numerals', 'NEW', None, ['119:4254/253:1020'],
  '"SKIN —— MINIMALISM" 43 px with a 251 px rule between words; outlined numerals "101" 78 px.', 'Table: word | 1 px rule cell | word; numerals with -webkit-text-stroke and a solid fallback.', 'copy')
S('HEAD-MIX', 'header', 'Caps + italic mixed heading', 'NEW', None, ['199:5526/33:12013', '255:286', '33:16642'],
  '"THE *Barn Jacket* COLLECTION": caps sans 14-18 px around an italic serif phrase 30-40 px.', 'Inline spans with two font stacks.', 'copy', 'Typographic token, usable in any header.')

# ---------------------------------------------------------------- PRODUCT BODIES
S('P-ALT', 'products', 'Alternating photo | copy rows', 'BUILT', 'sections.productAlt',
  ['88:1221/253:1000', '172:20552/253:1005'], 'Photo 282 x 217 bleeding 16 px off the edge, name 30 px, desc 24 px, x 305.', 'existing', 'products')
S('P-OFFSET', 'products', 'Offset bordered cards', 'BUILT', 'sections-x.productsOffset',
  ['172:20751/253:1003', '199:5291/253:1197', '200:6480/253:1226'],
  'Card 438 x 271 with 2 px border, image 214 x 205 overlapping the card edge (x 33 or 351), name 57 px block, desc 33, button 257 x 55; alternates; 25-50 px between cards.', 'existing', 'products', 'Variant "BEST FOR:" line (Notice).')
S('P-SIZES', 'products', 'Product cards with size chips', 'NEW', None,
  ['172:20625/253:1004', '200:6341/253:1220', '203:6763/255:284'],
  'Card 522 x 302, image 225 x 352 overlapping (x 38 / 337 alternating), name 45 px block, "Sizes:" 15 px, chips 46 x 31 in rows (XS S M L XL 2XL...), button full card width.',
  'Chip row as a nested table of bordered cells; unavailable sizes greyed.', 'variant size options + stock (scrape)', 'Urgency: "LIMITED STOCK / Don\'t say we didn\'t warn you".')
S('P-RANKED', 'products', 'Ranked dark cards with medal badges', 'BUILT', 'sections-y.productsRanked',
  ['198:4810/253:1047'], 'Container 565 x 351, badge 106 x 102, image 248 x 219 breaking out of the card edge, alternating.', 'existing', 'products + rank labels')
S('P-PANELS', 'products', 'Bordered colour panels (image top, name/price strip)', 'BUILT', 'sections-y.productsPanels',
  ['198:1430/253:1044'], 'Panel 466 x 306 + strip 466 x 104; images 308 x 375 and 256 x 325 overlapping; full-width button 466 x 67 under each.', 'existing', 'products')
S('P-CHECKER', 'products', 'Checkerboard photo | text tiles', 'BUILT', 'sections-y.productsChecker',
  ['227:1736/253:1215', '203:6889/33:16642', '106:1213/253:1018'], 'Photo 246-300 x 287-300 beside a dark text block 319 x 300 (name 23, copy 53, button 201 x 34); swapped next row.', 'existing', 'products')
S('P-CIRCLES', 'products', 'Circle photos alternating', 'BUILT', 'sections-y.productsCircles',
  ['198:3899/253:1042'], 'Circles 207 x 207 at x 45 / 345, name 29 px, button 275 x 58, on a 600 x 1010 colour band.', 'existing', 'products')
S('P-POLA', 'products', 'Tilted polaroid product cards', 'BUILT', 'sections-y.productsPolaroid', ['199:6241/253:1204'], 'existing', 'existing', 'products')
S('P-GRID2', 'products', '2 x 2 product grid', 'BUILT', 'assemble products-2up',
  ['199:5178/253:1043', '198:4435/253:1200', '199:5210/253:1198'], 'Tiles 249 x 363 at x 37 / 308 (22 px gutter), name 23 px, button 249 x 55, 50 px between rows.', 'existing', '4 products')
S('P-GRID3', 'products', '3 x 3 "top picks" mini grid', 'NEW', None,
  ['172:20790/253:1007', '205:7184/253:1202', '251:4615/253:1207'],
  'Tiles 156-164 x 179-186 at x 36-38 / 218-226 / 398-417, caps name 12-22 px, small button 153-164 x 43; 3 rows, ~50 px between rows.',
  '3-column table; stacks to 2 columns at 390 px (last tile centred).', '6-9 products (use only real ones; drop the last row if fewer)')
S('P-EDGE3', 'products', 'Edge-to-edge three-up row (centre narrower)', 'NEW', None,
  ['249:1541/253:1222'], 'Images 195 / 180 / 195 x 300, no outer margin, 15 px gaps; caps names 20 px under; big 600 x 666 portrait between rows.', 'Three cells width 32.5% / 30% / 32.5%, images width 100%.', 'collection products')
S('P-GALLERY', 'products', 'Big photo + thumbnail column', 'NEW', None,
  ['172:20511/253:1002'], 'Card 558 x 864: main photo 314 x 733 + column of 3 thumbs 160 x 182; title 25 px; alternates side; full bar button 556 x 58.', 'Two-cell table; thumbs stacked in the narrow cell.', '1 product with 4 gallery images')
S('P-COLLECTION', 'products', 'Editorial collection blocks (J.Crew)', 'NEW', None,
  ['199:5526/33:12013'],
  'Block per collection: HEAD-MIX title, photo 508 x 655, copy 38 px block, 3 thumbs 165 x 240 (x 45/217/389), button 509 x 55; repeated x3, ~70 px apart.',
  'Stacked rows; thumbs as a 3-cell table.', 'collections with a hero photo + 3 products each')
S('P-BANDS', 'products', 'Full-width collection bands', 'BUILT', 'sections-x.collectionBands',
  ['172:21139/253:1017', '172:20960/253:1006', '172:21030/253:1016'], 'Bands 600 x 295-296 photo with caps name 37 px + button 282 x 55; 4 bands stacked flush.', 'existing', 'collections')
S('P-TICKS', 'products', 'Cut-out with "+" feature bullets and price sticker', 'NEW', None,
  ['203:6541/33:16641', '203:6889/33:16642'],
  'Image 244 x 345 left, name 57 px block at x 337, three "+ feature" lines 20 px, small button 164 x 43; round sticker 109 px "25% Off" overlapping the photo corner; strike/now price 17/24 px.',
  'Two-cell row; sticker as a round cell positioned with negative margin (or baked into the photo tile).', 'product + 3 features + prices')
S('P-STACK', 'products', 'Stacked option cards with full-width buttons', 'NEW', None,
  ['198:3936/253:1041', '119:3496/253:1019'],
  'Card 453 x 564 (tinted): image 381 x 242, name 26 px, desc, full-width button 381 x 76; or full-width card 517 x 266 image + name 29 + copy + button 517 x 74.',
  'One card table per product with radius and bgcolor.', 'products / gift options')
S('P-GUIDE', 'products', 'Gift-guide rows (narrow column + tall image)', 'NEW', None,
  ['214:8820/253:1213'],
  'Rows 600 x 393: left column 219 wide with thumb 177 x 213, caps name 54 px block, button 179 x 42; right tall image 381 x 393; rows separated by thin rules.',
  'Two-cell rows; stacks image-first on mobile.', 'gift picks per recipient')
S('P-SPLIT', 'products', 'Two colour panels side by side', 'NEW', None,
  ['212:8449/253:1214'], 'Columns 301 x 522 and 299 x 522 in two colours: title 25 px, copy 73 px block, button 192 x 40, image bleeding at the bottom.', 'Two-cell table, each with its own bgcolor.', '2 products or recipes')
S('P-BUNDLE', 'products', 'Bundle contents card + P.S. sticker', 'NEW', None,
  ['199:5265/253:1201'],
  'Card 351 x 508: product 292 x 332, name, strike $64 -> $59; round sticker 151 px "P.S. Offer ends July 31st." overlapping the top-right; "2x item" contents grid.',
  'Card table; sticker as round cell.', 'bundle items + prices + end date')
S('P-SALECARD', 'products', 'Sale cards: badge, strike price, stars', 'NEW', None,
  ['231:1201/253:1210', '231:1099/253:1212'],
  'Cards 250 x 355 in 2 columns (x 43 / 306): image 219 x 210, round "-40%" badge 66 x 69 on the corner, stars 120 x 18, name 17 px, "€265.00 €159.00" strike/now 17 px; button 287 x 42 under the grid.',
  '2-column table; badge as round cell over image corner.', 'products with compare-at price + rating')
S('P-OR', 'products', 'Two offers split by an OR badge', 'NEW', None,
  ['119:2327/253:1015'], 'Copy block 113 px, round badge 61 px "OR" centred, second offer line 45 px.', 'Centred rows; badge as round cell.', 'two offers')
S('P-CORNER', 'products', '2 x 2 grid with a shared-corner % badge', 'NEW', None,
  ['119:2327/253:1015'], 'Images 249 x 363 at x 37 / 323; round badge 111 px "50% OFF" at the shared corner (x 244); names 23 px; repeated rows.', 'Badge row inserted between cells with negative margins; mobile: badge above each pair.', 'products + discount')
S('P-SPOT', 'products', 'Single big product spotlight', 'BUILT', 'sections.spotlight',
  ['172:21139/253:1017', '119:4254/253:1020', '122:1186/33:15458', '203:7124/33:16643'], 'Image 434-445 x 392-494 centred, name 30 px, copy, button 318 x 65.', 'existing', 'product')

# ---------------------------------------------------------------- SOCIAL PROOF
S('R-STORY', 'reviews', 'Long story cards', 'BUILT', 'sections-x.reviewsStory', ['251:4615/253:1207'],
  'Card 476 x 658 with a 425 x 55 product-name tab, stars 144 x 27, long quote, "Verified Customer" with check 23 px; button 401 x 82 after each.', 'existing', 'long reviews')
S('R-POST', 'reviews', 'Social-post style review', 'BUILT', 'sections-x.reviewPost', ['123:2083/253:1028', '232:1283/253:1221'], 'Card 528 x 349, buyer line 30 px, quote, logo row.', 'existing', 'review')
S('R-COLLAGE', 'reviews', 'Torn-paper photo collage + review card', 'BUILT', 'sections-y.reviewsCollage', ['199:6055/253:1208'],
  'Photos 378 x 458 and 306 x 372 overlapping; paper card 552 x 505 with avatar circle 81, stars 153 x 25, name 31, Verified 26.', 'existing', 'UGC photos + reviews', bg='old paper texture')
S('R-STARS', 'reviews', 'Cut-out + big stars + quote, hairline between', 'BUILT', 'sections-y.reviewsStars', ['199:6010/33:9319'],
  'Product 175 x 341 at x 222... stars 185 x 27, quote, 383 px hairline between, 3 rows.', 'existing', 'reviews')
S('R-QROWS', 'reviews', 'Half photo + quote alternating', 'BUILT', 'sections-y.reviewsQuoteRows', ['172:20552/253:1005'],
  'Photo 398 x 451 bleeding (x 19 / 168), quote, buyer row 254 x 21; 3 rows 44 px apart.', 'existing', 'reviews with photos')
S('R-DEF', 'reviews', 'Dictionary definition card', 'NEW', None, ['199:5563/253:1205'],
  'White card 532 x 225 on red: word 61 px "Protean Protein (n.)", pronunciation 30 px italic, definition 55 px block.', 'One card table; copy written by DeepSeek as a definition of the brand\'s key idea.', 'one coined term')
S('R-DARKQUOTE', 'reviews', 'Photo + dark quote card rows', 'NEW', None, ['199:5915/253:1209'],
  'Dark card 299 x 346 beside image 241 x 346, stars 105 x 15, quote 141 px block, name 23; 3 rows.', 'Two-cell row, dark bgcolor cell.', 'reviews + product photos')
S('R-FEATURE', 'reviews', 'Colour panel with tall product + long quote', 'BUILT', 'sections.reviewsFeatured', ['199:5965/33:9320'],
  'Panel 600 x 756: product 317 x 617 right, title 63 px, 272 px rule, stars, quote block.', 'existing', 'one strong review')
S('R-PILLS', 'reviews', 'Product with floating benefit pills + review count', 'NEW', None, ['206:7810/253:1203'],
  'Product 315 x 339 / 504 x 351; pills 340-460 x 58-66 overlapping the photo; badge "503+ verified reviews"; button 309 x 60.', 'Photo cell then pill rows with negative top margin (stacked on mobile).', 'product + 3 benefits + review count')
S('R-UGCTAG', 'reviews', '"Tag us #hashtag" UGC band', 'NEW', None, ['249:2569/253:1225', '255:3717 (other page)'],
  'Dark band 600 x 332 with copy 170 px block and hashtag; optional 4-photo strip.', 'Band row + optional 4-cell photo row.', 'hashtag / instagram handle (scrape)')

# ---------------------------------------------------------------- OFFER / PROMO BLOCKS
S('O-CODE', 'offer', 'Code reminder / coupon ticket', 'BUILT', 'sections.codeReminder / sections-y.closingTicket', ['(many)'], 'Code chip 114 x 45 or dashed ticket.', 'existing', 'code')
S('O-TIERCODES', 'offer', 'Tiered coupon tickets with scissors', 'NEW', None, ['172:21139/253:1017'],
  'Tickets 493 x 160 dashed border, scissors icon 47 x 25 at the left, "20% off on orders over $100" 29 px + "with code: CODE20"; 2-3 tiers 28 px apart.', 'One dashed-border table per tier.', 'tiered codes')
S('O-REFER', 'offer', 'Refer-a-friend band', 'NEW', None, ['172:20790/253:1007', '205:7184/253:1202', '253:1207'],
  'Colour band 600 x 313 with inner card 540 x 253: "REFER A FRIEND" 39 px, "Earn $20 when you refer a friend" 22 px, button 283 x 57.', 'Band + card table.', 'referral offer (only if the brand has a programme; else skip)')
S('O-STAT', 'offer', 'Stat callout box', 'BUILT', 'sections.calloutInfographic', ['205:7184/253:1202'],
  'Box 469 x 208: graph icon 257 x 249, big "147%" 40+ px, caption.', 'existing', 'one real stat (scrape)')
S('O-BEFOREAFTER', 'offer', 'Before / after split', 'NEW', None, ['205:7184/253:1202'],
  'Image 452 x 433 split; labels "AFTER" / "BEFORE" in pills 170 x 69 at the top corners.', 'One photo (real before/after from the brand only) + label row.', 'real before/after image', 'Never AI-generate before/after.')
S('O-BENEFITROWS', 'offer', 'Circle photo + outlined pill benefit rows', 'NEW', None, ['205:7184/253:1202'],
  'Circle 129 in a 140 outline ring at x 44; outlined pill 398 x 114 with copy 37-47 px; 3 rows 20 px apart.', 'Two-cell rows; pill as bordered radius cell.', '3 benefits + photos')
S('O-FREEGIFT', 'offer', 'Free-gift tiers', 'NEW', None, ['231:1201/253:1210', '31:6285 (other page)'],
  'Rows: circle photo + caps "FREE ... with $X order" + code; soft cards with round % badge.', 'Rows of two-cell tables.', 'gift-with-purchase tiers', 'Supports the owner\'s "free gift" offer variants.')
S('O-SHIPCARD', 'offer', 'Shipping-deadline card', 'NEW', None, ['232:1283/253:1221'], 'See H-SHIP; also usable mid-email.', 'Card table.', 'cut-off date')
S('O-CATTILES', 'offer', 'Category tile buttons', 'NEW', None, ['242:1093/33:9318', '238:1342/33:9321'],
  '3 x 4 outline buttons 167 x 43 at x 29 / 216 / 403, 21 px row gaps; or 2 x 3 gradient tiles with an arrow circle.', 'Table of bordered link cells.', 'collection names + URLs')
S('O-PERKS', 'offer', 'Icon perks / trust row', 'BUILT', 'sections-y.trustBadges / trustLined / trustMarquee', ['(many)'], 'existing', 'existing', 'brand perks')
S('O-PRESS', 'offer', '"As seen in" press logo row', 'NEW', None, ['253:1023', '253:1203', '255:6283 (other page)'],
  'Row of 4-6 greyscale press logos ~40 px tall, small caps label above.', 'Logos as images with a single-colour filter applied at render; drop the row if fewer than 3 real logos.', 'press mentions with logos (scrape)')

# ---------------------------------------------------------------- EDUCATION / CONTENT
S('E-MYTH', 'education', 'Myth / fact cards', 'BUILT', 'sections-x.mythFact', ['119:4177/253:1023'], 'Header 508 x 89 + body 508 x 267, reality/fact lines split by a 482 px rule.', 'existing', 'myths')
S('E-TIPS', 'education', 'Numbered tips with thumbnails', 'BUILT', 'sections-x.tipsList', ['121:4530/253:1022'], 'existing', 'existing', 'tips')
S('E-PILLS', 'education', 'Two tall pill columns of steps', 'BUILT', 'sections-x.pillColumns', ['119:4352/253:1021'], 'Pills 272 x 661-804, circle images 212 on top, numbered steps 27 px dots.', 'existing', 'routine steps')
S('E-TABS', 'education', 'Step tab bar above product rows', 'BUILT', 'sections-y.stepsTabs', ['199:5125/253:1199'], 'Tab 605 x 73, row card 631 x 381, image 164 x 271 bleeding left, button 401 x 82.', 'existing', 'routine')
S('E-ANNOT', 'education', 'Annotated product / model', 'BUILT', 'sections-x.annotatedProduct', ['199:5210/253:1198', '122:1186/33:15458'], 'Image 502 x 730 with feature labels 47 px + lines.', 'existing', 'features')
S('E-STAGGER', 'education', 'Staggered 2 x 2 cards, one dark', 'NEW', None, ['119:4254/253:1020'],
  'Cards 198 x 230 at x 118 / 331, second row offset; one card dark; bold key words 107 px block.', '2-column table with top padding offset on the right column.', '4 short facts')
S('E-CHECKS', 'education', 'Product + check list', 'NEW', None, ['123:1757/253:1024'],
  'Image 218 x 316 + 3 checkmark lines 32 x 27 icons, features 20 px.', 'Two-cell row.', '3 features')
S('E-STORY', 'education', 'Customer / brand story blocks', 'NEW', None, ['123:1697/33:11898'],
  'Underlined name heading 29 px, intro 104 px block, long paragraph 209 px block, two photos 398 x 355 and 251 x 232 overlapping; repeated; 2 stacked outline buttons 296 x 54.', 'Stacked rows; overlapping photos as one composed image or a 2-cell row.', 'stories + photos')
S('E-ARTICLE', 'education', 'Blog article body', 'NEW', None, ['123:1757/253:1024'],
  'Title 29 px, 4-5 paragraphs 104-120 px blocks at x 77 (446 wide), a pull line 24 px, button 432 x 64 between parts.', 'Plain text rows, max 446 px wide, 1.55 line-height.', 'article copy (DeepSeek, grounded)')
S('E-TIPBAND', 'education', 'Full-photo tip band', 'RETIRED', None, ['122:1186/33:15458'],
  'Photo 601 x 556 with "TIP" label 29 px and a line 41 px over it, button 306 x 59.', 'Background-image cell + live text.', 'one tip + photo')
S('E-OPTIONS', 'education', 'Option rows: photo | white card with accent title', 'PARTIAL', 'sections-y.productsChecker',
  ['106:1213/253:1018'], 'Photo 248 x 300 + card 319 x 300: accent "For Big Flavor:" 23 px, copy, button 217 x 67; full-width note card 576 x 167 after.', 'Variant of P-CHECKER with a white card.', 'options')

# ---------------------------------------------------------------- COMPARISON
S('V-TABLE', 'comparison', 'Comparison table with product photos on top', 'BUILT', 'sections-x.compareTable',
  ['123:2083/253:1028', '123:2217/253:1029'], 'Columns 195 x 903 (or 208 x 949), circles 122 on top, row labels 38-45 px, ✓ / ✕ cells.', 'existing', 'grounded us/them rows')
S('V-COLS', 'comparison', 'Raised brand column vs others', 'BUILT', 'sections-y.versusColumns',
  ['123:3363/253:1031', '123:2924/253:1030', '255:6283 (other page)'], 'Brand column 270 x 848 (circle 212) raised above others 229 x 721 (circle 166); check icons 23 px.', 'existing', 'grounded comparison',
  'Make sure the brand column is taller/raised (Luvia, London Brow).')

# ---------------------------------------------------------------- CLOSINGS
S('C-STATEMENT', 'closing', 'Statement closing', 'BUILT', 'sections-y.closingStatement', ['172:20605/33:6817', '123:3363/253:1031'], 'Title 47 px, copy 94 px block.', 'existing', 'copy')
S('C-BAND', 'closing', 'Slanted/colour band closing', 'BUILT', 'sections-y.closingBand', ['(many)'], 'existing', 'existing', 'copy')
S('C-PICKS', 'closing', 'P.S. you might also love 2 x 2', 'BUILT', 'sections-y.closingPicks', ['203:7164/33:16640'], 'Tiles 258 x 286, names 12 px caps.', 'existing', '4 products')
S('C-TICKET', 'closing', 'Coupon ticket closing', 'BUILT', 'sections-y.closingTicket', ['198:1469/253:1040'], 'existing', 'existing', 'code')
S('C-SIGNED', 'closing', 'Signed closing', 'BUILT', 'sections-y.closingSigned', ['253:1209'], 'existing', 'existing', 'signature')
S('C-PHOTO', 'closing', 'Full-bleed closing photo with headline + button', 'PARTIAL', 'sections-y.closingBleed (parked)',
  ['88:1221/253:1000', '203:7124/33:16643', '123:1697/33:11898', '198:4788/33:11196'],
  'Photo 600 x 310-1067, title 38-40 px, copy, button 296-415 x 54-67; text in the photo\'s calm area.', 'Background-image cell + VML; needs an image-kit backdrop with a calm area.', 'calm photo', 'Re-enable once the image kit gives clean backdrops.', bg='kit backdrop')
S('C-PODIUM', 'closing', 'Product / box on a podium closing', 'NEW', None, ['199:5125/253:1199', '200:6480/253:1226', '253:1003'],
  'Image 649 x 799 product group or box with splash.', 'Single image row (AI composite or real group shot).', 'product cut-outs', bg='AI podium scene')
S('C-EBOOK', 'closing', 'Lead-magnet card (ebook/guide)', 'NEW', None, ['121:4530/253:1022'],
  'Circle-cut image + italic serif "Access Your Free Recovery Ebook" + button.', 'Two-cell row.', 'a real free resource (skip if none)')
S('C-REFER', 'closing', 'Refer-a-friend closing', 'NEW', None, ['172:20790/253:1007'], 'See O-REFER.', 'See O-REFER.', 'referral programme')

# ---------------------------------------------------------------- FOOTERS
S('F-WORD', 'footer', 'Giant wordmark footer', 'BUILT', 'sections-y.footerWordmark', ['255:287', '253:1197'], 'Dark ground, pill buttons, giant full-width wordmark.', 'existing', 'logo / brand name')
S('F-WATERMARK', 'footer', 'Faded giant wordmark behind links', 'PARTIAL', 'sections-y.footerWordmark', ['249:2446/33:16639', '249:2591/33:16638'],
  'Wordmark ~125 px at 8-12% opacity behind the link list.', 'Wordmark as a background image (rendered text PNG) behind the link table.', 'brand name')
S('F-BOXES', 'footer', '2 x 2 / 5 outline pill buttons footer', 'BUILT', 'sections-y.footerBoxes', ['255:287', '253:1205', '253:1204'], 'Pills ~260 x 48, last one full width.', 'existing', 'nav links')
S('F-LINED', 'footer', 'Ruled minimal footer', 'BUILT', 'sections-y.footerLined', ['248:1497/253:1219'],
  'Rule 805 x 2 (full width), 3 links 11 px at x 27 / 214 / 430, socials 39-60 px, unsubscribe 11 px.', 'existing', 'links + socials')
S('F-SCRIPT', 'footer', 'Script signature footer', 'NEW', None, ['253:1209'], 'Script signature, 2 x 2 buttons, socials, logo on dark after a skyline edge.', 'Signature as text in a script stack; buttons as F-BOXES.', 'founder/brand name')
S('F-PRESS', 'footer', 'Footer with press logos and category pills', 'NEW', None, ['253:1023'], 'Press logo row then "Shop By Category" 2 pills.', 'O-PRESS + pill row inside the footer.', 'press logos')

# ---------------------------------------------------------------- LAYOUT MODES (whole-email)
S('M-CARD', 'layout-mode', 'Body inside a card over a photo/colour ground', 'NEW', None, ['198:1469/253:1040', '172:20790/253:1007'],
  'Outer ground (photo or colour), inner 534-555 white card with radius 16-24.', 'Outer table bg + inner fixed-width table.', 'ground image or colour', bg='ground image')
S('M-FRAME', 'layout-mode', 'Thin bordered frame around photo blocks', 'NEW', None, ['249:2569/253:1225', '232:1283/253:1221'],
  'Photos 473 x 499 inside a 1-2 px frame with 12-16 px inset.', 'Nested table with border.', 'photos')

# t404u: everything built. Ids listed here moved from NEW / PARTIAL to BUILT (sections-z.js unless noted).
BUILT_Z = {'TB-STARS': 'topStars', 'TB-NAV': 'topNav', 'TB-TIMER': 'topTimer', 'H-BIGOFFER': 'heroBigOffer', 'H-TAPE': 'heroTape', 'H-REPEAT': 'heroRepeat', 'H-RAYS': 'heroRays', 'H-STICKER': 'heroSticker', 'H-SCRIPT': 'heroScript', 'H-GRADIENT': 'heroGradient', 'H-MASONRY': 'heroMasonry', 'H-FLY': 'heroFly', 'H-CIRCLES': 'heroCircles', 'H-LETTER': 'heroLetter', 'H-COUNTDOWN': 'heroCountdown', 'H-RING': 'heroRing', 'H-TEAR': 'heroTear', 'H-TIERS': 'heroTiers', 'H-PODIUM': 'heroPodium', 'H-FRAME': 'heroFrame', 'H-WAVE': 'heroWave', 'H-VS': 'heroVs', 'H-SHIP': 'heroShip', 'D-WAVE': 'waveDivider', 'D-SKYLINE': 'skylineDivider', 'D-RIBBON': 'ribbonDivider', 'D-DOTS': 'dotsDivider', 'D-PATTERN': 'patternDivider', 'HEAD-PILL': 'headerPill', 'HEAD-RULE': 'headerRule', 'HEAD-MIX': 'headerMix', 'P-SIZES': 'productsSizes', 'P-GRID3': 'productsGrid3', 'P-EDGE3': 'productsEdge3', 'P-GALLERY': 'productsGallery', 'P-COLLECTION': 'productsCollection', 'P-TICKS': 'productsTicks', 'P-STACK': 'productsStack', 'P-GUIDE': 'productsGuide', 'P-SPLIT': 'productsSplit', 'P-BUNDLE': 'productsBundle', 'P-SALECARD': 'productsSaleCards', 'P-OR': 'productsOr', 'P-CORNER': 'productsCorner', 'R-DEF': 'reviewsDefinition', 'R-DARKQUOTE': 'reviewsDarkQuote', 'R-PILLS': 'reviewsPills', 'R-UGCTAG': 'reviewsUgcTag', 'O-TIERCODES': 'offerTierCodes', 'O-REFER': 'offerRefer', 'O-BEFOREAFTER': 'offerBeforeAfter', 'O-BENEFITROWS': 'offerBenefitRows', 'O-FREEGIFT': 'offerFreeGift', 'O-SHIPCARD': 'offerShipCard', 'O-CATTILES': 'offerCategoryTiles', 'O-PRESS': 'offerPress', 'E-STAGGER': 'eduStagger', 'E-CHECKS': 'eduChecks', 'E-STORY': 'eduStory', 'E-ARTICLE': 'eduArticle', 'E-OPTIONS': 'eduOptions', 'C-PHOTO': 'closingPhoto', 'C-PODIUM': 'closingPodium', 'C-EBOOK': 'closingEbook', 'C-REFER': 'closingRefer', 'F-WATERMARK': 'footerWatermark', 'F-SCRIPT': 'footerScript', 'F-PRESS': 'footerPress', 'M-CARD': 'cardMode', 'M-FRAME': 'productsFramed'}
for x in L:
    if x['id'] in BUILT_Z:
        x['status'] = 'BUILT'; x['built_fn'] = 'sections-z.' + BUILT_Z[x['id']]
    if x['id'] == 'V-COLS': x['notes'] = 'Brand column now raised with a "The better choice" tab (t404u).'

if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'docs/figma'), exist_ok=True)
    json.dump(L, open(os.path.join(ROOT, 'docs/figma/section-library.json'), 'w'), indent=1, ensure_ascii=False)
    from collections import Counter
    c = Counter(x['status'] for x in L); p = Counter(x['part'] for x in L)
    out = ['# Section library (All Niches page)', '',
           'Generated from `scripts/figma/library-data.py`. Machine-readable copy: `docs/figma/section-library.json`.',
           f'{len(L)} section types: ' + ', '.join(f'{k} {v}' for k, v in c.items()) + '.', '']
    order = ['top-bar','hero','divider','decoration','header','products','reviews','offer','education','comparison','closing','footer','layout-mode']
    for part in order:
        rows = [x for x in L if x['part'] == part]
        if not rows: continue
        out += [f'## {part} ({len(rows)})', '']
        for x in rows:
            out += [f"### {x['id']}: {x['name']} [{x['status']}]",
                    f"- Built as: `{x['built_fn']}`" if x['built_fn'] else '- Built as: not yet',
                    f"- Figma (wireframe/real): {', '.join(x['sources'])}",
                    f"- Geometry: {x['geometry']}",
                    f"- HTML plan: {x['html_plan']}",
                    f"- Data: {x['data_needs']}"]
            if x['background']: out.append(f"- Background/asset: {x['background']}")
            if x['notes']: out.append(f"- Notes: {x['notes']}")
            out.append('')
    open(os.path.join(ROOT, 'docs/figma/SECTION-LIBRARY.md'), 'w').write('\n'.join(out))
    print(len(L), dict(c))
