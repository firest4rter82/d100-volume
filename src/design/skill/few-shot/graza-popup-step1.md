# Few-shot: Graza pop-up, Step 1 quiz (gold, hand-built)

Card 450 x 720. Paper background with a very soft warm gradient. Two product cut-outs: Drizzle top-left (about 17% of card width, tilted -14 degrees, bleeding off the left edge), Sizzle bottom-right (about 17%, tilted +11 degrees, bleeding off the right and bottom edges). Neither touches the logo, offer, question or answers.

```html
<div class="shell" style="position:relative;width:450px;height:720px;overflow:hidden;
  background:radial-gradient(ellipse 120% 80% at 50% 38%, #FFFBF3 0%, #F7F3EA 55%, #EFE8D8 100%);color:#3C422E;">
  <img class="prod" src="IMG:PRD-01-PH2" alt="" style="position:absolute;left:-6%;top:8px;width:17%;transform:rotate(-14deg);">
  <img class="prod" src="IMG:PRD-02-PH2" alt="" style="position:absolute;right:-8%;bottom:-6%;width:17%;transform:rotate(11deg);">
  <main style="position:relative;height:100%;padding:96px 32px 88px;display:flex;flex-direction:column;align-items:center;text-align:center;">
    <img class="logo" src="IMG:LOGO-1" alt="Graza" style="height:30px;margin:0 auto 24px;">
    <div class="kicker" style="font-size:19px;letter-spacing:.16em;text-transform:uppercase;">You’ve Got</div>
    <h1 class="offer" style="font-family:'ITC Garamond Condensed',Georgia,serif;font-size:96px;line-height:.9;">20% OFF</h1>
    <p class="q" style="font-size:18px;">How do you cook most nights?</p>
    <div class="answers" style="width:100%;display:flex;flex-direction:column;gap:10px;">
      <button style="min-height:54px;border-radius:14px;background:#D1E030;color:#3C422E;font-weight:700;font-size:17px;">Everyday weeknight cooking</button>
      <button style="min-height:54px;border-radius:14px;background:#D1E030;color:#3C422E;font-weight:700;font-size:17px;">Finishing dishes &amp; dipping</button>
      <button style="min-height:54px;border-radius:14px;background:#D1E030;color:#3C422E;font-weight:700;font-size:17px;">A little bit of both</button>
    </div>
    <button class="optout" style="margin-top:auto;background:transparent;border:0;text-decoration:none;color:#6B7058;">No thanks, I’d rather pay full price</button>
  </main>
</div>
```

Why it works:
- The offer is huge and plain, in the brand's condensed display face: it is the whole message.
- The quiz is one short question and three solid rounded answers in the pop colour, easy to tap.
- Corner products add brand presence without crowding the form; they bleed off the card so they feel placed, not pasted.
- Steps 2-4 reuse this background and these two corner products exactly; only the middle content changes.

Do not copy from the old file:
- The old CSS drew a faint lime highlight behind "20% OFF" and a drop shadow on the corner products. Rule now: no highlight behind the offer, no shadows.
- The old answer buttons were outlined cream. Rule now: solid rounded answer buttons in the pop colour.
- The old exit line was underlined. Rule now: plain text.
