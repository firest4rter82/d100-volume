// Stable IDs, set once at scrape time and stored on the records, so every later step (brief, copy, design) uses the same IDs.
// PRD-nn products, REV-nn reviews, REV-nn-PH the photo of that review. A photo only ever belongs to its own review.
const pad = (n) => String(n).padStart(2, '0');
export const refOfProduct = (i) => `PRD-${pad(i + 1)}`;
export const refOfReview = (i) => `REV-${pad(i + 1)}`;
export const refOfReviewPhoto = (reviewRef) => `${reviewRef}-PH`;
export function withProductRefs(list = []) {
  return (list || []).map((p, i) => ({ ...p, ref: p.ref || refOfProduct(i) }));
}
export function withReviewRefs(list = [], products = []) {
  const byTitle = new Map((products || []).map((p) => [p.title, p.ref]));
  return (list || []).map((r, i) => {
    const ref = r.ref || refOfReview(i);
    return { ...r, ref, product_ref: r.product_ref || (r.product ? byTitle.get(r.product) || null : null), photo_ref: r.photo ? refOfReviewPhoto(ref) : null };
  });
}
