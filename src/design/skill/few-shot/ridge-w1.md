# Few-shot: Ridge Welcome #1 (gold, hand-built by Grok Bot, not Worker output)

Brand: dark, sharp-corner gear brand. Tokens: ink #070A09, paper #FCFBF6, sand #ECEBE7 (packshot ground), olive #636A51 (ticker), band #161518 (sampled from the hero photo's top edge), pop #FF5E5E with ink label (6.6:1). Display: condensed uppercase; buttons sharp (radius 0) with a 1.5 px ink outline, like the site.

Order: offer callout -> hero (copy on the dark band, photo below, blend baked into the JPEG) -> trust ticker -> bridge "Four ways to carry less." -> product 1 row (image left) -> product 2 row (image right) -> products 3+4 2-up -> slant divider -> reviews (3 stacked cards, rating line) -> code reminder card -> footer.

```html
<!-- 1. OFFER CALLOUT -->
<tr><td align="center" class="caps" style="background:#070A09;color:#FCFBF6;font-size:12px;padding:13px 24px 12px;">
  Use code <span style="color:#FF5E5E;">WELCOME15</span> · 15% off your first order</td></tr>

<!-- 2. HERO H-A: dark band sampled from the photo; copy above the photo, never over the product -->
<tr><td align="center" style="background:#161518;color:#FCFBF6;padding:30px 44px 0;">
  <img src="IMG:LOGO-1" width="150" alt="Ridge">
  <div class="caps" style="opacity:.78;">Welcome to Ridge</div>
  <h1 class="disp" style="font-size:72px;line-height:.94;">Carry less.<br>Save 15%.</h1>
  <p style="max-width:410px;">Take 15% off your first order. Slim wallets, power banks, KeyCases and rings, built to endure.</p>
  <div><span class="caps">Use code</span> <span class="chip">WELCOME15</span></div>
  <a class="btn" style="background:#FF5E5E;color:#070A09;border:1.5px solid #070A09;border-radius:0;">Shop wallets</a>
</td></tr>
<tr><td style="background:#161518;line-height:0;"><img src="IMG:LIFE-1" width="600" height="440" alt="A hand holding a red Ridge Wallet against dark fabric"></td></tr>

<!-- 2b. B-TICKER: Ridge's own trust strip from the homepage -->
<tr><td style="background:#636A51;color:#FFF;"><table width="100%"><tr>
  <td align="center" class="caps">Lifetime<br>warranty</td>
  <td align="center" class="caps" style="border-left:1px solid rgba(255,255,255,.35);border-right:1px solid rgba(255,255,255,.35);">99-day<br>risk-free trial</td>
  <td align="center" class="caps">Fast &amp; free<br>shipping</td></tr></table></td></tr>

<!-- 3. BRIDGE B-INTRO -->
<tr><td align="center" style="padding:48px 56px 34px;"><div class="caps">Start here</div>
  <h2 class="disp" style="font-size:46px;">Four ways to<br>carry less.</h2>
  <p>Start with the wallet. Then add the power, keys and ring you reach for every day.</p></td></tr>

<!-- 4. PRODUCTS P-ROWS-2UP: fixed copy height so Shop now aligns -->
<tr><td style="padding:0 40px 36px;"><table width="520"><tr>
  <td width="250" valign="top"><img src="IMG:PRD-01-PH1" width="250" height="250" alt="Ridge Wallet, Stonewashed Titanium"></td>
  <td width="24"></td>
  <td valign="top"><table width="100%">
    <tr><td height="176" valign="top"><div class="caps">The wallet</div><div class="pname">Ridge Wallet</div>
      <div>Stonewashed Titanium</div><div><strong>$99</strong> <s>$150</s></div><div>Slim and RFID-blocking. Ditch the bulky wallet.</div></td></tr>
    <tr><td valign="bottom"><a class="btn">Shop now</a></td></tr></table></td>
</tr></table></td></tr>
<!-- next row: copy left, image right (PRD-02 power bank). Then 2-up: PRD-03 KeyCase | PRD-04 ring set, copyh height 198 -->

<!-- 4d. X-SLANT divider paper -> sand (sharp brand: no waves) -->
<!-- 5. REVIEWS R-STACK on sand -->
<tr><td align="center" style="background:#ECEBE7;padding:30px 40px 50px;">
  <div class="caps">4.79 average · 101,314 reviews</div>
  <h2 class="disp">From people<br>who carry it.</h2>
  <table width="520" style="background:#FCFBF6;"><tr><td align="center" style="padding:26px 34px;">
    <div>★★★★★</div><div>“I really like this wallet a lot. It's light and compact. Easy to carry. You don't even notice it in your pocket.”</div>
    <div class="caps">Josh S. · Ridge Wallet</div></td></tr></table>
  <!-- two more cards: REV (power bank), REV (KeyCase) -->
  <a class="btn">Shop best sellers</a></td></tr>

<!-- 6. C-CODE over sand/ink split -->
<tr><td style="padding:0 34px 44px;background:linear-gradient(180deg,#ECEBE7 0 46px,#070A09 46px);">
  <table width="532" style="background:#FCFBF6;border:1.5px solid #070A09;"><tr><td align="center" style="padding:36px 30px;">
    <div class="disp" style="font-size:44px;">Your 15% off<br>is waiting.</div>
    <p>Use it on your first order, on anything you just saw.</p>
    <div><span class="caps">Use code</span> <span class="chip">WELCOME15</span></div>
    <a class="btn">Shop with 15% off</a></td></tr></table></td></tr>

<!-- 7. FOOTER: light logo, real nav (Wallets · Rings · Travel · Tech · KeyCase), IG / TikTok / Pinterest icons, tagline, legal -->
```

Why it works:
- Band #161518 is the photo's own top edge, and the blend is baked into the image, so there is no seam.
- Copy sits on the band above the photo: the wallet in the hand is fully visible.
- Headline is two balanced fragments: "Carry less. / Save 15%." Both lines carry weight.
- The button copies the brand's shape (sharp corners, ink outline) but uses one pop colour everywhere: 7 identical buttons.
- Product photos sit on their native sand ground; no tiles added, no shadows.
- Fixed-height copy cells keep Shop now on one line across the 2-up pair.
- The slant divider suits a sharp-corner brand; waves would look off.
- Reviews are verbatim, each tagged with the product line it is about; the rating line is the real aggregate.

Known compromises (do not repeat blindly): the hand-built footer shows Ridge's real networks (Instagram, TikTok, Facebook, X). The platform rule is Instagram, TikTok and Pinterest icons on every footer.
