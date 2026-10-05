import { getLocalizedSitePath } from './site-path';

export type LanguageNavigationOptions = {
  destination?: 'current' | 'root';
};

/** Change site UI language without changing an explicit post content language. */
export function getLanguageTargetPath(
  path: string,
  language: string,
  { destination = 'current' }: LanguageNavigationOptions = {},
): string {
  if (destination === 'root') return getLocalizedSitePath('/', language);
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const pathname = path.split(/[?#]/, 1)[0];
  const suffix = path.slice(pathname.length);
  const legal = /^\/(terms|privacy)(?:\/[^/]+)?\/?$/i.exec(pathname);
  if (legal) return `/${legal[1].toLowerCase()}/${language}${suffix}`;
  return getLocalizedSitePath(path, language);
}
