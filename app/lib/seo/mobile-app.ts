import { isLocalizedSitePath } from '~/lib/i18n/site-path';

import { BOUTLET_SITE_ORIGIN } from './constants';

/** Public app identity shared by metadata, structured data and download links. */
export const BOUTLET_APPLICATION = {
  name: 'Boutlet',
  iosAppStoreId: '6809626044',
  iosStoreUrl: 'https://apps.apple.com/us/app/boutlet/id6809626044',
  androidPackage: 'io.boutlet.app',
  androidStoreUrl: 'https://play.google.com/store/apps/details?id=io.boutlet.app',
  launchUrl: 'boutlet://',
  landingOrigin: 'https://www.boutlet.app',
  mobileApplicationId: 'https://www.boutlet.app/#mobile-application',
  webApplicationId: `${BOUTLET_SITE_ORIGIN}/#web-application`,
  iconUrl: `${BOUTLET_SITE_ORIGIN}/boutlet-app-icon.png`,
  organizationLogoUrl: `${BOUTLET_SITE_ORIGIN}/android-chrome-512x512.png`,
  touchIconPath: '/apple-touch-icon.png',
} as const;

type ApplicationMeta =
  | { name: string; content: string }
  | { property: string; content: string };

function siteUrl(url: string | undefined): URL | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, BOUTLET_SITE_ORIGIN);
    if (parsed.origin !== BOUTLET_SITE_ORIGIN || parsed.username || parsed.password)
      return null;
    parsed.search = '';
    parsed.hash = '';
    return parsed;
  } catch {
    return null;
  }
}

/** App Links advertise only the native home until content deep links are supported. */
export function isApplicationHomeUrl(url: string | undefined): boolean {
  const parsed = siteUrl(url);
  return Boolean(parsed && /^(?:\/|\/(?:en|ja|ko)\/?)$/i.test(parsed.pathname));
}

function isPublicApplicationPage(pathname: string): boolean {
  return (
    isLocalizedSitePath(pathname) ||
    /^\/posts\/[^/]+(?:\/(?:en|ja|ko|es|fr|de|ru|zh))?\/?$/i.test(pathname) ||
    /^\/@[^/]+\/?$/.test(pathname) ||
    /^\/(?:terms|privacy)(?:\/(?:en|ja|ko))?\/?$/i.test(pathname)
  );
}

/** No app promotion on noindex, private, unknown or external pages. */
export function createMobileAppMeta({
  url,
  indexable,
}: {
  url: string | undefined;
  indexable: boolean;
}): ApplicationMeta[] {
  const parsed = siteUrl(url);
  if (!indexable || !parsed || !isPublicApplicationPage(parsed.pathname)) return [];

  const meta: ApplicationMeta[] = [
    { name: 'application-name', content: BOUTLET_APPLICATION.name },
    // The app does not yet route public content URLs; intentionally omit app-argument.
    {
      name: 'apple-itunes-app',
      content: `app-id=${BOUTLET_APPLICATION.iosAppStoreId}`,
    },
  ];
  if (isApplicationHomeUrl(parsed.href)) {
    meta.push(
      { property: 'al:ios:url', content: BOUTLET_APPLICATION.launchUrl },
      { property: 'al:ios:app_store_id', content: BOUTLET_APPLICATION.iosAppStoreId },
      { property: 'al:ios:app_name', content: BOUTLET_APPLICATION.name },
      { property: 'al:android:url', content: BOUTLET_APPLICATION.launchUrl },
      { property: 'al:android:package', content: BOUTLET_APPLICATION.androidPackage },
      { property: 'al:android:app_name', content: BOUTLET_APPLICATION.name },
      { property: 'al:web:url', content: parsed.href },
      { property: 'al:web:should_fallback', content: 'true' },
    );
  }
  return meta;
}
