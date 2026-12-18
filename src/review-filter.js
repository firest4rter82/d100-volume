// t438u / t439u (the owner, Bite review QA): review widgets (Junip, Okendo, Yotpo...) render the merchant's public replies and widget
// metadata ("Review left on: Fluoride Toothpaste") in the same blocks as customer reviews. 13 of Bite's 60 kept "reviews" were
// merchant replies or metadata. These never reach an email.
export const MERCHANT_REPLY_RE = /thanks? (you )?(so much )?for sharing your (feedback|experience|review)|we appreciate (your|you)|supporting our (brand|company|small business)|so happy to hear (you|that you) (loved|love|are loving|enjoy)|thank you (so much )?for (your|the) (review|kind words|feedback|support)|glad (you're|you are|to hear you're) (enjoying|loving)|we('re| are) (so )?(sorry|glad|thrilled|happy) to hear|please (reach out|contact|email) (to )?(us|our)|our (customer )?(care|support|happiness) team|hi there,? thank|^hi [a-z]+,? thank|\breply from\b|\bstore owner\b|-\s*the [a-z ]+ team\b/i;
export const WIDGET_META_RE = /\bthis review was (written|posted|submitted|left|published|originally (posted|written)) (on|in|at)\b|^(written|posted|submitted|reviewed|published) on\b|^(review|reviewed) (date|on)\s*:|\bverified (buyer|purchase|reviewer|customer)\b|review left on:?|\bwas this (review )?helpful\??|\bverified (buyer|purchase)\s*$|\breviewed (in|on) [a-z ]+ on\b|\bitem type:|\bsee more reviews\b|\bwrite a review\b|\d+ people found this helpful/i;

// t469u (Joe test: '.jdgm-rev-widg{ display: none } Customer Reviews' and 10 Judge.me form strings stored as reviews): code / CSS and
// review-widget UI text are never a review
export const CODE_RE = /[{}<>]|\bdisplay\s*:|\.jdgm|jdgm-|\bfunction\s*\(|=>|!important|@media|\bvar\s+\w+\s*=|\b(px|rem|em);|^[.#][a-z][\w-]*\s*\{?/i;
export const WIDGET_UI_RE = /already reviewed|write another (one|review)|would love it if you would share|we'?ll only contact you|this won'?t be visible|we are processing it|will appear on the store soon|please confirm your email|clicking the link we just sent|would you like to share your experience|we value your feedback|choose a review picture|how we use your data|by submitting your review|be the first to (write|review)|no reviews yet|thank you for (submitting|your review)|sort by|most recent|highest rating|lowest rating|only show reviews with|filter reviews|reviews? with photos|load more reviews|^\s*(customer )?reviews?\s*$/i;
export function isWidgetJunk(quote) { const q = String(quote || ''); return CODE_RE.test(q) || WIDGET_UI_RE.test(q); }
export function isMerchantReply(quote) { return MERCHANT_REPLY_RE.test(String(quote || '')); }

// strips trailing widget metadata ("... Review left on: Mouthwash Bits"); returns '' when nothing real remains
export function cleanReviewQuote(quote) {
  let q = String(quote || '').replace(/\s+/g, ' ').trim();
  q = q.replace(/^\s*(verified (buyer|purchase|reviewer|customer))\s*[\u2713\u2714\u00b7|:\-\u2013\u2014]*\s*/i, '').trim(); // t57 v248: leading badge
  q = q.replace(/\s*review left on:?\s*[\s\S]*$/i, '').replace(/\s*was this (review )?helpful\??[\s\S]*$/i, '').replace(/\s*\d+ people found this helpful[\s\S]*$/i, '').trim();
  q = q.replace(/\s*(verified (buyer|purchase))\s*$/i, '').trim();
  if (q.length < 20 || isMerchantReply(q) || WIDGET_META_RE.test(q) || isWidgetJunk(q)) return '';
  if (!hasReviewWords(q)) return ''; // t57 v248: dates / ratings / names only is not a review
  return q;
}

// filters a review list in place-safe way; returns { kept, filtered }
export function filterReviewList(list) {
  const kept = []; let filtered = 0;
  for (const r of list || []) {
    if (!r || typeof r.quote !== 'string') continue;
    const q = cleanReviewQuote(r.quote);
    if (!q) { filtered++; continue; }
    kept.push(q === r.quote ? r : { ...r, quote: q });
  }
  return { kept, filtered };
}

// t57 v248 (the owner, Taffy "This review was written on December 19, 2025"): a quote must read as a person's words: at least 4 real words
// left once dates, numbers and star glyphs are removed
const DATE_RE = /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?\s+\d{1,2}(st|nd|rd|th)?,?\s*\d{0,4}\b|\b\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4}\b/gi;
export function hasReviewWords(quote) {
  const words = String(quote || '').replace(DATE_RE, ' ').replace(/[\u2605\u2606\u2B50]/g, ' ').replace(/\b\d+(\.\d+)?\b/g, ' ').split(/\s+/).filter((w) => /[a-z]{2,}/i.test(w));
  return words.length >= 4;
}
// is this a real person's review text (used by the pre-render content check and the review renderers)
export function isRealReviewText(quote) { return !!cleanReviewQuote(quote); }
// reviewer names: no flag / emoji glyphs, no "Verified Buyer" badge, no check marks ("Janice R. \u{1F1FA}\u{1F1F8} Verified Buyer" -> "Janice R.")
export function cleanReviewerName(name) {
  let n = String(name || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, ' ').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ');
  n = n.replace(/\b(verified|verififed)\s*(buyer|purchase|reviewer|customer|owner)?\b/gi, ' ').replace(/\b(buyer|reviewer)\s*$/i, ' ');
  n = n.replace(/[\u2713\u2714\u2611|\u00b7]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-\u2013\u2014,:]+|[\s\-\u2013\u2014,:]+$/g, '').trim();
  return n;
}

// v257 (the owner t593u: "complete sentences only"): a review quote shown in an email starts at a sentence start and ends at a sentence end.
// Returns the quote (trimmed back to its last full sentence when it trails off with "...") or '' when it starts mid-sentence.
export function completeQuote(quote) {
  let s = String(quote || '').replace(/\s+/g, ' ').trim().replace(/^["\u201c\u201d'\s]+|["\u201c\u201d'\s]+$/g, '').trim();
  if (s.length < 12) return '';
  if (/^(\.\.\.|\u2026|[,;:)\]\-\u2013\u2014])/.test(s)) return ''; // "...and it tastes" / ", which" = starts mid-sentence
  if (/^[a-z]/.test(s) && !/^i\b/.test(s)) return ''; // lowercase opener = cut from the middle of a sentence ("i love" is a real opener)
  if (/(\.\.\.|\u2026)$/.test(s) || /[a-z0-9,;:]$/i.test(s) && s.length >= 140) {
    const cut = s.replace(/(\.\.\.|\u2026)$/, '');
    const m = cut.match(/^[\s\S]*[.!?](?=\s|$)/);
    if (!m || m[0].trim().length < 20) return '';
    s = m[0].trim();
  }
  return s;
}
