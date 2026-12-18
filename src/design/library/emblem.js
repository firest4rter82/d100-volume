// t64r4 (the owner t431u): emblem / badge / certification / press-logo detector (YMT 'Echoing Green' emblem shown as a review photo)
// ---------- 4. emblems, badges, certifications, press logos: never an email photo ----------
export const EMBLEM_RE = /\b(echoing ?green|b ?corp|bcorp|1 ?(%|pct|percent)|one ?percent|for the planet|climate neutral|carbon neutral (cert|logo|badge)|fair ?trade|usda|non ?gmo|kosher|leaping ?bunny|vegan (society|cert|logo)|badges?|seals?|awards?|award ?winn\w*|medals?|winner|cert|certs|certified|certification|as ?seen ?(in|on)|featured ?in|press ?(logo|bar|strip|mention)s?|logos?|icons?|trust ?(badge|seal|pilot)|emblems?|stickers?|stamp|payment|visa|mastercard|paypal|amex|klarna|afterpay|shop ?pay|favicon|sprite|placeholder|avatar)\b/i;
const fileOf = (u) => { try { return decodeURIComponent(String(u || '').split(/[?#]/)[0].split('/').pop() || ''); } catch (e) { return String(u || ''); } };
export function isEmblemImage(url, { alt = '', w = 0, h = 0 } = {}) {
  if (!url) return true;
  const text = `${fileOf(url)} ${alt || ''}`.replace(/\.(jpe?g|png|webp|avif|gif|svg)$/i, '').replace(/[_\-.+%20]+/g, (m) => (m.includes('%') ? '% ' : ' ')).replace(/([a-z])([A-Z])/g, '$1 $2');
  if (EMBLEM_RE.test(text)) return true;
  if (/\.svg(\?|$)/i.test(String(url))) return true; // vector art = logos / icons / badges, never a photo
  if (w && h && (w < 240 || h < 240)) return true;   // small square-ish graphics are emblems, not photos
  return false;
}

