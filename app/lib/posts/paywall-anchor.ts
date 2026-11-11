import {
  getPostCanonicalPath,
  type PostLocalization,
} from '~/common/utils/post-localization';
import { getPostPath } from '~/lib/utils';

/** Shared by the source reader and Outlet; encode the fragment separately from its DOM ID. */
export function getPaywallAnchorId(key: string): string {
  return `paywall-${encodeURIComponent(key)}`;
}

export function getPaywallPostPath({
  postId,
  paywallKey,
  language,
  localization,
}: {
  postId: string;
  paywallKey: string;
  language?: string | null;
  localization?: PostLocalization;
}): string {
  const path = localization
    ? getPostCanonicalPath(postId, language, localization)
    : getPostPath({ id: postId });
  return `${path}#${encodeURIComponent(getPaywallAnchorId(paywallKey))}`;
}

export function readPaywallAnchor(hash: string): string | null {
  if (!hash.startsWith('#') || hash.length > 4096) return null;
  try {
    const id = decodeURIComponent(hash.slice(1));
    return id.startsWith('paywall-') && id.length > 'paywall-'.length ? id : null;
  } catch {
    return null;
  }
}
