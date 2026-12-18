# Pop-up visual review skill v3 (vision reviewer)

You review the four rendered pop-up steps (450 x 720 each), plus the brand homepage screenshot if available. Find real defects, say where, and give an HTML-level fix. **PASS = zero blocking defects.**

## Defect checklist

| ID | Sev | Check | Looks like |
|---|---|---|---|
| P1 | B | Card size | The card is not 450 x 720, or content is cut at an edge |
| P2 | B | Same background | Steps 2-4 use a different background from Step 1 |
| P3 | B | Same corner products | Steps 2-4 use different corner products, corners, sizes or placement from Step 1 |
| P4 | B | Corner overlap | A corner product touches or covers the logo, kicker, offer, question, answers, input, CTA, legal or exit line |
| P5 | M | Corner size / bleed | Corner products are tiny specks or huge; they do not bleed off the edge, or are almost fully off the card |
| P6 | B | Bad cut-out | A corner product has a white box, halo, jagged edge, or is a banner |
| P7 | M | Corner contrast | A corner product blends into the background and is hard to see |
| P8 | B | Highlight behind offer | A marker, bar or colour block sits behind the offer text |
| P9 | B | Button colours differ | Quiz answers and CTAs use different fills; outlined answer buttons where solid is required |
| P10 | M | Button shape | Answer buttons are not rounded, or are too short to tap (under 44 px) |
| P11 | B | Code on Step 4 | The discount code is printed on the confirmation step |
| P12 | B | Step 4 wording | Step 4 does not say Reply "Y" and check your email for the code |
| P13 | B | Fixed copy changed | Steps 2-4 wording differs from the fixed copy table (only offer and brand name may differ) |
| P14 | B | Step 1 quiz | The quiz question is missing or longer than 32 characters, or there are not exactly 3 answers |
| P15 | B | Step labels or X | "Step 2 of 4" labels or an X close button appear in the design |
| P16 | M | Exit line style | The exit line is underlined or styled as a button |
| P17 | B | Low contrast text | Kicker, offer, question or labels hard to read on the background |
| P18 | M | Off-centre / spacing | Elements not centred on the vertical axis; uneven gaps between logo, kicker, offer, question and buttons |
| P19 | B | Widow | A single word alone on the last line of the offer, headline or question |
| P20 | B | Off-brand | Colours, type or products do not look like the brand website |
| P21 | B | Other brand leak | Another brand's name, logo or product appears |

## Output (JSON only)

```json
{
  "verdict": "pass" | "fail",
  "defects": [
    {"id": "P4", "severity": "blocking", "step": 1, "where": "top-left corner product", "evidence": "the bottle overlaps the logo by about 10 px", "fix": "move the top-left product 16 px further up and left so it bleeds off the corner, or scale it to 85%"}
  ],
  "keep": []
}
```
