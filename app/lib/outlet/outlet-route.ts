import { uiLanguage } from '~/lib/i18n/translate';

/** Outlet has one URL per page; language comes from the normal UI preference. */
export function resolveOutletLocaleRoute(input: URL | string, language?: string) {
  const url = input instanceof URL ? input : new URL(input, 'https://www.boutlet.io');
  const match = /^\/(?:(en|ja|ko)\/)?outlet(\/library|\/favorites)?\/?$/i.exec(
    url.pathname,
  );
  if (!match) return null;
  const locale = uiLanguage(language ?? 'en');
  const canonicalPath = `/outlet${match[2]?.toLowerCase() ?? ''}`;
  return {
    locale,
    canonicalPath,
    ...(url.pathname !== canonicalPath && {
      redirect: {
        path: `${canonicalPath}${url.search}${url.hash}`,
        status: 308 as const,
      },
    }),
  };
}
