# Ridge W1 welcome email: final mock-up (HTML only)

The email HTML from the Ridge W1 build, as of Dec 2, 2026 (version 6, hero variant H). Images are not in git (`brands/` is gitignored). To render it locally, copy the images into `brands/ridge/images/` as named below.

## Images it expects (in `images/`)
- `hero-h.jpg`: wallet photo behind the copy, darkened, faded into ink (built from `img_rkhjzzxwkwq5j9kf4y`)
- `logo-light.png`: cream logo for dark backgrounds
- `wallet-tile.jpg`, `powerbank-tile.jpg`: product tiles on a warm backdrop with shadow
- `slant-paper-tint.png`: diagonal between paper and tint (used only above the reviews)
- `end-split.png`: 600x480, grey (#f0efea) top 200px, black (#070a09) below. Background for the end card
- `facebook-white.png`, `instagram-white.png`, `tiktok-white.png`, `x-white.png`: footer icons
- Not included in this HTML: the `slant-ink-olive.png` and `slant-offer-footer.png` diagonals were removed in later versions

## Section order and what changed in the last tweaks
1. Eyebrow code bar (olive, cream text)
2. Hero: wallet photo behind copy, darkened; ink fades; headline "The Gear You Rely On Every Day"; 15% off line; dashed WELCOME15 pill; cream "Shop 15% Off" button
3. Claims band: flat olive band, three columns: Lifetime Warranty, 99-Day Returns, Free Shipping Worldwide (product-description claim; confirm before send)
4. Essentials: two product tiles on warm backdrop with shadow; aligned rows (name, price, description, button)
5. Straight-edge transition to tint, then reviews: "Carried Every Day", three cards, "Shop Wallets"
6. End card: "Your 15% Off Is Still Waiting", dashed code pill, "Shop Ridge", returns line. The card straddles the grey reviews and the black footer, via a background split
7. Footer: extended black block, links, socials, tagline, "Built Better.", "© 2026 Ridge. All rights reserved.", postal-address placeholder, unsubscribe

## Placeholders before send
- Postal address (user to supply)
- ESP unsubscribe tag (currently `https://ridge.com`)
- Confirm "Free Shipping Worldwide" is site-wide
- Keycase and ring cut-outs are not in this version
