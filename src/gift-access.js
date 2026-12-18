// Who can see a gift page, and whether it is a never-counted owner preview.
// Public visitors cannot see Draft pages (even if a stale KV copy remains).
// A valid ?preview=<ownerToken>, a signed-in admin session, or a valid owner
// cookie always renders the gift in preview mode — including Drafts.
import { ownerToken, isAuthed, hasOwnerCookie } from './auth.js';

export async function resolveGiftOwner(env, req, previewToken) {
  const validPreview = !!(previewToken && env.SESSION_SECRET && previewToken === await ownerToken(env));
  const isOwner = validPreview || await isAuthed(env, req) || await hasOwnerCookie(env, req);
  return { validPreview, isOwner };
}

// 'preview' | 'public' | 'not_found'
export function giftAccess({ prospect, hasKvPage, isOwner }) {
  if (isOwner && prospect) return 'preview';
  if (!prospect || prospect.status === 'draft' || !hasKvPage) return 'not_found';
  return 'public';
}
