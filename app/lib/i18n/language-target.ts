import {
  getPostLocalization,
  normalizePostLocale,
  type PostLocalizationInput,
} from '~/common/utils/post-localization';
import { getPostPath } from '~/lib/utils';

import { getLocalizedSitePath } from './site-path';

/** Resolve the visible language choice to a real page, falling back to a neutral post entry. */
export function getLanguageTargetPath(
  path: string,
  language: string,
  post?: PostLocalizationInput & { id: string },
  options?: Parameters<typeof getPostLocalization>[1],
): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const pathname = path.split(/[?#]/, 1)[0];
  const suffix = path.slice(pathname.length);
  const legal = /^\/(terms|privacy)(?:\/[^/]+)?\/?$/i.exec(pathname);
  if (legal) return `/${legal[1].toLowerCase()}/${language}${suffix}`;
  const detail = /^\/posts\/([^/]+)(?:\/([^/]+))?\/?$/i.exec(pathname);
  if (detail && detail[2]?.toLowerCase() !== 'edit' && post) {
    const locale = normalizePostLocale(language);
    const { availableLocales } = getPostLocalization(post, options);
    return `${getPostPath(post, locale && availableLocales.includes(locale) ? locale : undefined)}${suffix}`;
  }
  return getLocalizedSitePath(path, language);
}

/** Read the post detail loader envelope used by SSR and cached client navigations. */
export function getPostLanguageTarget(loaderData: unknown) {
  if (!loaderData || typeof loaderData !== 'object' || !('page' in loaderData))
    return undefined;
  const page = loaderData.page;
  if (
    !page ||
    typeof page !== 'object' ||
    !('items' in page) ||
    !Array.isArray(page.items)
  )
    return undefined;
  const post = page.items[0] as (PostLocalizationInput & { id: string }) | undefined;
  if (!post || typeof post.id !== 'string') return undefined;
  const resources = ('resources' in page ? page.resources : undefined) as
    | {
        paywallsByPostId?: Record<
          string,
          NonNullable<Parameters<typeof getPostLocalization>[1]>['paywallsByKey']
        >;
        lockedPaywallsByPostId?: Record<
          string,
          NonNullable<Parameters<typeof getPostLocalization>[1]>['paywallsByKey']
        >;
      }
    | undefined;
  return {
    post,
    options: {
      paywallsByKey: {
        ...resources?.lockedPaywallsByPostId?.[post.id],
        ...resources?.paywallsByPostId?.[post.id],
      },
      now:
        'fetchedAt' in page && typeof page.fetchedAt === 'number'
          ? page.fetchedAt
          : undefined,
    },
  };
}
