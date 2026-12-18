# Few-shot: Graza Welcome #1 (gold, hand-built)

Job: offer first. Order: offer callout + hero (logo, kicker, offer headline, sub, code chip, one CTA over the photo's calm top) -> seal -> bridge "Two oils. That's the whole idea." + ruled facts -> two alternating product rows (Drizzle, Sizzle) -> set spotlight -> code reminder -> footer (IG, TikTok, Pinterest).

Trimmed structure (image URLs replaced with the ID that would be used):

```html
<table role="presentation" class="email" width="600" align="center" style="background:#FFF4EC;color:#3C422E;">
  <!-- HERO H-B: photo behind copy; the photo's top is dark foliage so the light copy reads without a heavy overlay -->
  <tr><td style="background:#1a2418 url(IMG:LIFE-hero) center/cover;">
    <div class="caps" style="font-size:12px;letter-spacing:.18em;color:#D1E030;">Use code HELLO20 · 20% off your first order</div>
    <img src="IMG:LOGO-1" width="144" alt="Graza">
    <div class="display" style="font-size:24px;">Welcome to Graza</div>
    <h1 class="display" style="font-size:50px;line-height:.92;">Here’s <em>20% off</em><br>your first order.</h1>
    <p class="sub">Fresh, same-season olive oil from Spain. No blending. Just really good juice.</p>
    <div><span class="caps">Use code</span> <span class="chip">HELLO20</span></div>
    <a class="btn" style="background:#D1E030;color:#3C422E;border-radius:999px;">Shop 20% Off</a>
  </td></tr>
  <!-- BRIDGE B-INTRO + B-FACTS -->
  <tr><td align="center" style="padding:36px 48px;">
    <h2 class="display" style="font-size:40px;">Two oils.<br>That’s the whole idea.</h2>
    <p>One for the pan, one for the plate. That’s all you need.</p>
    <div class="facts"><strong>Same-season</strong> · Never blended · <strong>Squeeze and pour</strong></div>
  </td></tr>
  <!-- PRODUCTS P-ALT -->
  <tr><td style="padding:0 40px 36px;"><table width="520"><tr>
    <td width="240"><img src="IMG:PRD-01-PH1" width="240" alt="Drizzle"></td>
    <td style="padding-left:28px;"><div class="caps">Finishing oil</div><h3>“Drizzle”</h3><div>$22.99</div>
      <p>Bright and peppery. The last thing you pour over whatever’s on the table.</p>
      <a class="btn">Shop Now</a></td>
  </tr></table></td></tr>
  <!-- second row reversed: copy left, image right (PRD-02-PH1 "Sizzle") -->
  <!-- P-FEATURE: the set, centred image PRD-03-PH1, "Drizzle & Sizzle", $42.98, Shop the Set -->
  <!-- C-CODE: card over a paper/deep split, rounded top corners on the deep footer -->
  <tr><td align="center" style="background:linear-gradient(180deg,#FFF4EC 0 55%,#3C422E 55%);padding:44px 34px;">
    <table width="532" style="background:#FFFDF8;border-radius:22px;"><tr><td align="center" style="padding:34px 30px;">
      <h2>Your 20% off is waiting.</h2>
      <div><span class="caps">Use code</span> <span class="chip">HELLO20</span></div>
      <a class="btn">Shop 20% Off</a>
    </td></tr></table>
  </td></tr>
  <!-- FOOTER: logo, Shop · Get Refills · About · Glog, IG / TikTok / Pinterest, tagline "Always fresh. Never blended.", legal -->
</table>
```

Why it works:
- The offer is the first thing seen, repeated as a chip in the hero and again in the reminder: one code, three places.
- The hero photo's top is naturally dark, so cream copy is readable with only a soft scrim; the product (the bottle being poured) sits low and is never covered.
- Headline breaks on meaning: "Here's 20% off / your first order." No word alone on a line.
- Bridge is two short lines that explain the product idea, then a ruled facts row: rhythm without clutter.
- Product rows flip sides, so the section does not feel like a repeated block. Product photos are whole, on their own light ground.
- The code reminder card straddles the paper and the deep footer with rounded corners: a designed transition, not a line.
- Footer is calm and identical across the flow.

Do not copy from it:
- The gold file uses outlined "Shop Now" buttons on the product rows. Later rule: every button is the same solid pop-colour button. Use solid.
- It uses a positioned background photo with `object-fit:cover`. The Worker checks block cropping: put the photo in its own row under the copy (`H-A`) unless the photo's top area is calm and dark enough.
- Reviews are missing in this version. W1 requires real reviews after products.
