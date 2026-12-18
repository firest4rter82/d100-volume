// t444u: what a gift contains. Stored in the existing JSON column gen_opts as { package_type }, so no D1 migration is needed.
// Absent / null / unknown = 'full' (every gift made before this switch keeps its pop-up + welcome + campaigns).
export const PACKAGE_TYPES = ['full', 'popup_welcome', 'campaigns_only'];
export const PACKAGES = {
  full: { key: 'full', label: 'Full Package', blurb: 'Pop-up + 8 welcome + 15 campaigns', popup: true, welcome: true, campaigns: true, emails: 23 },
  popup_welcome: { key: 'popup_welcome', label: 'Pop-Up + Welcome', blurb: '4-step pop-up + 8 welcome emails', popup: true, welcome: true, campaigns: false, emails: 8 },
  campaigns_only: { key: 'campaigns_only', label: 'Campaigns Only', blurb: '15 campaigns for next month', popup: false, welcome: false, campaigns: true, emails: 15 },
};
// t57 fd1: the free-design reply page (one welcome email, built by /api/free-design only). Not a D100 gift package:
// never offered in the dashboard (PACKAGE_TYPES above is unchanged) and never shown in the gift list.
PACKAGES.free_design = { key: 'free_design', label: 'Free design', blurb: 'Welcome email 1 only (free-design reply page)', popup: false, welcome: true, campaigns: false, emails: 1, welcome_slots: ['welcome-1'], hidden: true };
// t57 rebuild live test: pop-up + Welcome Email 1 only (one live end-to-end check of a pipeline change without building the whole gift).
// Hidden like free_design: never offered in the dashboard; set through gen_opts.package_type.
PACKAGES.popup_w1 = { key: 'popup_w1', label: 'Pop-up + Welcome 1 (test)', blurb: '4-step pop-up + welcome email 1', popup: true, welcome: true, campaigns: false, emails: 1, welcome_slots: ['welcome-1'], hidden: true };
export const ALL_PACKAGE_TYPES = [...PACKAGE_TYPES, 'free_design', 'popup_w1'];
export const normalizePackageType = (t) => (ALL_PACKAGE_TYPES.includes(t) ? t : 'full');
// p may be a prospect (gen_opts as object or JSON string) or a bare gen_opts object
export function packageTypeOf(p) {
  if (!p) return 'full';
  let o = p.gen_opts !== undefined ? p.gen_opts : p;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = null; } }
  return normalizePackageType(o && typeof o === 'object' ? o.package_type : null);
}
export const packageOf = (p) => PACKAGES[packageTypeOf(p)];
