// First-class prospect-facing OFFER from the owner's brief.
// This is the agency offer (e.g. run email marketing for free for 30 days),
// not the customer-facing shop discount (that stays on discount_* / offerOf()).
export const DEFAULT_SERVICE_OFFER = 'I will run your email marketing for free for the next 30 days';
export const DEFAULT_HEADLINE = '{first}, {service_offer}';
export const DEFAULT_HEADLINE_SUB = "Take a look at what we made - this is the type of stuff we'd want to do for your business, to make you more money.";
export const DEFAULT_HIGHLIGHT = 'completely for free';

export function tidyOffer(s) {
  return String(s || '')
    .trim()
    .replace(/^["'\s]+|["'\s.]+$/g, (m, i) => (i === 0 ? '' : m.replace(/["'\s]+/g, '')))
    .replace(/^["']+|["']+$/g, '')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.,;:]+$/, '');
}

export function parseLabeledBrief(brief) {
  const text = String(brief || '');
  const out = {};
  const re = /^(OFFER|FOUNDER|ICP|BRAND RESEARCH|RESEARCH|CUSTOMER DISCOUNT|DISCOUNT\/TERMS|DISCOUNT|TERMS)\s*:\s*(.+)$/gim;
  let m;
  while ((m = re.exec(text))) {
    const key = m[1].toUpperCase().replace(/\s+/g, '_').replace('/', '_');
    out[key] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

export function parseOfferFromBrief(brief) {
  const labeled = parseLabeledBrief(brief);
  return tidyOffer(labeled.OFFER || '');
}

function looksLikeSentence(s) {
  return /\s/.test(s) && String(s).split(/\s+/).length >= 6;
}

export function serviceOfferOf(p = {}) {
  const explicit = tidyOffer(p.service_offer);
  if (explicit) return explicit;
  const fromBrief = parseOfferFromBrief(p.brief);
  if (fromBrief) return fromBrief;
  const accent = tidyOffer(p.headline_accent);
  if (accent && looksLikeSentence(accent)) return accent;
  return DEFAULT_SERVICE_OFFER;
}

export function highlightOf(p = {}, offer) {
  const o = offer || serviceOfferOf(p);
  const accent = tidyOffer(p.headline_accent);
  if (accent && o.toLowerCase().includes(accent.toLowerCase()) && !looksLikeSentence(accent)) return accent;
  const m = o.match(/for the next \d+ days completely for free|completely for free(?: for the next \d+ days)?|for free for the next \d+ days|completely for free|for free/i);
  return m ? m[0] : (accent && !looksLikeSentence(accent) ? accent : DEFAULT_HIGHLIGHT);
}

export function headlineTemplateOf(p = {}) {
  const h = String(p.headline || '').trim();
  return h || DEFAULT_HEADLINE;
}

export function headlineSubOf(p = {}) {
  const s = String(p.headline_sub || '').trim();
  return s || DEFAULT_HEADLINE_SUB;
}

export function sentenceCaseOffer(s) {
  const t = String(s || '').trim();
  if (!t) return t;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function closingOfferOf(p = {}, ctx) {
  if (String(p.offer || '').trim()) return p.offer;
  return '{service_offer}.';
}

export function briefSchemaHint() {
  return [
    'OFFER: [exact offer and terms, e.g. I will run your email marketing completely for free for the next 30 days]',
    'FOUNDER: [what you know about the founder]',
    'ICP: [who the customer is]',
    'BRAND RESEARCH: [what you noticed on the site]',
    'CUSTOMER DISCOUNT: [shopper offer, code, and terms]',
  ].join('\n');
}
