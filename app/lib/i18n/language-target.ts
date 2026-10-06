import { stripSitePathLanguage } from './site-path';

export type LanguageNavigationOptions = {
  destination?: 'current' | 'root';
};

/** Save a UI preference without introducing language parameters into navigation. */
export function getLanguageTargetPath(
  path: string,
  _language: string,
  { destination = 'current' }: LanguageNavigationOptions = {},
): string {
  if (destination === 'root') return '/';
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const pathname = path.split(/[?#]/, 1)[0];
  const suffix = path.slice(pathname.length);
  const legal = /^\/(terms|privacy)(?:\/[^/]+)?\/?$/i.exec(pathname);
  if (legal) return `/${legal[1].toLowerCase()}${suffix}`;
  // Explicit post suffixes select body content; changing UI preferences preserves them.
  return stripSitePathLanguage(path);
}
