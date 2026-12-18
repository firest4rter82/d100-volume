// Stable IDs for scraped brand data. Assigned once at scrape time and stored with the brand:
// PRD-nn products, PRD-nn-PHk product photos, REV-nn reviews, REV-nn-PH review photos (with the product they are about, when the source names it).
import { normImg } from './qa-loop.js';
import { refOfReview, refOfReviewPhoto } from './ids.js';
const pad = (n) => String(n).padStart(2, '0');
const norm = (s) => String(s || '').trim().toLowerCase();
export function assignRefs(theme) {
  if (!theme || typeof theme !== 'object') return theme;
  const titleRef = new Map();
  // One ID scheme (src/ids.js): PRD-nn in list order, including products the owner hid later, so hiding a product
  // never renumbers the others and never duplicates an ID. An existing ref is kept.
  const prods = theme.products || [];
  const taken = new Set(prods.filter((p) => p && /^PRD-\d+$/.test(String(p.ref || ''))).map((p) => p.ref));
  let next = 0;
  const freeRef = () => { let r; do { next++; r = `PRD-${pad(next)}`; } while (taken.has(r)); taken.add(r); return r; };
  for (const p of prods) {
    if (!p) continue;
    if (!/^PRD-\d+$/.test(String(p.ref || ''))) p.ref = freeRef();
    if (!titleRef.has(norm(p.title))) titleRef.set(norm(p.title), p.ref);
    p.photo_refs = {};
    [p.image, ...(p.images || [])].filter(Boolean).slice(0, 6).forEach((u, k) => { p.photo_refs[normImg(u)] = `${p.ref}-PH${k + 1}`; });
  }
  // Reviews: REV-nn (padded, 1-based) and photo_ref REV-nn-PH, matching src/ids.js. A legacy unpadded ref (REV-0) is
  // rewritten to the padded form so a review and its photo always share the same number.
  (theme.reviews || []).forEach((r, i) => {
    if (!r) return;
    r.ref = /^REV-\d{2,}$/.test(String(r.ref || '')) ? r.ref : refOfReview(i);
    if (r.photo) r.photo_ref = refOfReviewPhoto(r.ref); else if (r.photo_ref && !String(r.photo_ref).startsWith(r.ref + '-')) r.photo_ref = null;
    r.product_ref = r.product ? (titleRef.get(norm(r.product)) || null) : (r.product_ref || null);
  });
  return theme;
}
