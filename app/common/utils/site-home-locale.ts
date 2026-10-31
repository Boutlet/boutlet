/** Shared by Server and WebApp; home routes do not change other page policies. */
export const HOME_LOCALES = ['en', 'ja', 'ko'] as const;
export const HOME_DEFAULT_LOCALE = 'en';
export type HomeLocale = (typeof HOME_LOCALES)[number];

export function getHomeCanonicalVariants(): { locale: HomeLocale; path: string }[] {
  return HOME_LOCALES.map((locale) => ({ locale, path: `/${locale}` }));
}

function preferredHomeLocale(locale?: string | null): HomeLocale {
  const match = /^(en|ja|ko)(?:-[a-z\d]{2,8})*$/i.exec(locale ?? '');
  return match ? (match[1].toLowerCase() as HomeLocale) : HOME_DEFAULT_LOCALE;
}

/** Input is a pathname only; callers preserve query/hash and own response headers. */
export function resolveHomeLocaleRoute(
  pathname: string,
  preferredLocale?: string | null,
): {
  locale: HomeLocale;
  canonicalPath: string;
  redirect?: { status: 302 | 308; path: string };
} | null {
  if (pathname === '/') {
    const locale = preferredHomeLocale(preferredLocale);
    const canonicalPath = `/${locale}`;
    return { locale, canonicalPath, redirect: { status: 302, path: canonicalPath } };
  }
  const match = /^\/(en|ja|ko)\/?$/i.exec(pathname);
  if (!match) return null;
  const locale = match[1].toLowerCase() as HomeLocale;
  const canonicalPath = `/${locale}`;
  return {
    locale,
    canonicalPath,
    ...(pathname !== canonicalPath && {
      redirect: { status: 308 as const, path: canonicalPath },
    }),
  };
}
