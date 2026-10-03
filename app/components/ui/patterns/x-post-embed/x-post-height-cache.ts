import {
  getSocialEmbedHeightCache,
  SocialEmbedHeightCache,
} from '../social-embed/social-embed-height-cache';

export type XPostHeightIdentity = {
  statusId: string;
  language: string;
  theme: 'light' | 'dark';
  conversation: 'none' | 'all';
};

export function xHeightIdentity(identity: XPostHeightIdentity) {
  return {
    provider: 'x',
    postId: identity.statusId,
    language: identity.language,
    theme: identity.theme,
    context: identity.conversation,
  };
}

/** Preserve the X contract while sharing bounded geometry storage across providers. */
export class XPostHeightCache {
  constructor(
    maxEntries?: number,
    ttlMs?: number,
    now?: () => number,
    private cache = new SocialEmbedHeightCache(maxEntries, ttlMs, now),
  ) {}

  get(identity: XPostHeightIdentity, width: number) {
    return this.cache.get(xHeightIdentity(identity), width);
  }

  set(identity: XPostHeightIdentity, width: number, height: number) {
    this.cache.set(xHeightIdentity(identity), width, height);
  }
}

const caches = new WeakMap<Window, XPostHeightCache>();
export function getXPostHeightCache(browser: Window): XPostHeightCache {
  let cache = caches.get(browser);
  if (!cache) {
    cache = new XPostHeightCache(
      undefined,
      undefined,
      undefined,
      getSocialEmbedHeightCache(browser),
    );
    caches.set(browser, cache);
  }
  return cache;
}
