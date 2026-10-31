import { Language } from '~/common/config';

import {
  getHomePathLanguage,
  getLocalizedSitePath,
  stripSitePathLanguage,
} from './site-path';

export type LanguageNavigationOptions = {
  destination?: 'current' | 'root';
};

/** Home URLs carry the selected UI language; other neutral page policies stay intact. */
export function getLanguageTargetPath(
  path: string,
  language: string,
  { destination = 'current' }: LanguageNavigationOptions = {},
): string {
  if (destination === 'root') return getLocalizedSitePath('/', language);
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const pathname = path.split(/[?#]/, 1)[0];
  const suffix = path.slice(pathname.length);
  if (pathname === '/' || getHomePathLanguage(pathname) !== null)
    return getLocalizedSitePath(path, language);
  const docs = /^\/docs\/[^/]+(?=\/|$)/i.exec(pathname);
  if (docs && Object.values(Language).includes(language as Language)) {
    // Translated headings have different anchors; switch to the same document.
    const translatedSuffix =
      docs[0].split('/')[2] === language ? suffix : suffix.split('#', 1)[0];
    return `/docs/${language}${pathname.slice(docs[0].length)}${translatedSuffix}`;
  }
  const legal = /^\/(terms|privacy)(?:\/[^/]+)?\/?$/i.exec(pathname);
  if (legal) return `/${legal[1].toLowerCase()}${suffix}`;
  // Explicit post suffixes select body content; changing UI preferences preserves them.
  return stripSitePathLanguage(path);
}
