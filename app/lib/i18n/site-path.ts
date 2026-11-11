import { Language } from '~/common/config';

const SITE_LANGUAGES = Object.values(Language);

function pathnameOf(path: string) {
  return path.split(/[?#]/, 1)[0] || '/';
}

function isPublicPathname(pathname: string) {
  return (
    pathname === '/' ||
    /^\/(?:explore|markets|channels)\/?$/i.test(pathname) ||
    /^\/(?:markets|channels)\/[^/]+\/?$/i.test(pathname)
  );
}

/** Normalize the retired Outlet locale aliases without changing UI language. */
function neutralOutletPath(path: string): string | null {
  const pathname = pathnameOf(path);
  const match = /^\/(?:(?:en|ja|ko)\/)?outlet(\/library)?\/?$/i.exec(pathname);
  return match
    ? `/outlet${match[1] ? '/library' : ''}${path.slice(pathname.length)}`
    : null;
}

/** Only localized home URLs act as entry points that save the UI language. */
export function getHomePathLanguage(path: string): Language | null {
  const match = /^\/(en|ja|ko)\/?$/i.exec(pathnameOf(path));
  return match ? (match[1].toLowerCase() as Language) : null;
}

/** Return a URL language only for the public routes with localized variants. */
export function getSitePathLanguage(path: string): Language | null {
  const pathname = pathnameOf(path);
  const match = /^\/(en|ja|ko)(?=\/|$)/i.exec(pathname);
  if (!match) return null;
  const base = pathname.slice(match[0].length) || '/';
  return isPublicPathname(base) ? (match[1].toLowerCase() as Language) : null;
}

/** Public/document URLs localize the UI; post suffixes localize content only. */
export function getUiRouteLanguage(path: string): Language | null {
  const prefixed = getSitePathLanguage(path);
  if (prefixed) return prefixed;
  const match =
    /^\/docs\/([^/]+)(?:\/|$)/i.exec(pathnameOf(path)) ??
    /^\/(?:terms|privacy)\/([^/]+)\/?$/i.exec(pathnameOf(path));
  const language = match?.[1]?.toLowerCase().split('-')[0] as Language | undefined;
  return language && SITE_LANGUAGES.includes(language) ? language : null;
}

/** Remove the locale prefix while retaining query parameters and fragments. */
export function stripSitePathLanguage(path: string): string {
  const outlet = neutralOutletPath(path);
  if (outlet) return outlet;
  const language = getSitePathLanguage(path);
  if (!language) return path;
  const stripped = path.slice(language.length + 1);
  return stripped.startsWith('/') ? stripped : `/${stripped}`;
}

/** Includes both neutral entry URLs and explicit language versions. */
export function isLocalizedSitePath(path: string): boolean {
  return isPublicPathname(pathnameOf(stripSitePathLanguage(path)));
}

/** Localize only public site routes; post/legal suffixes and private paths stay intact. */
export function getLocalizedSitePath(path: string, language: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const outlet = neutralOutletPath(path);
  if (outlet) return outlet;
  const locale = language.toLowerCase().split('-')[0] as Language;
  if (!SITE_LANGUAGES.includes(locale) || !isLocalizedSitePath(path)) return path;
  const base = stripSitePathLanguage(path);
  const pathname = pathnameOf(base);
  const suffix = base.slice(pathname.length);
  const normalizedPathname = pathname.replace(
    /^\/(explore|markets|channels)(?=\/|$)/i,
    (segment) => segment.toLowerCase(),
  );
  return `/${locale}${normalizedPathname === '/' ? '' : normalizedPathname.replace(/\/$/, '')}${suffix}`;
}
