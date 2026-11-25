import * as cookie from 'cookie';

import { normalizePostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import {
  normalizePostLocale,
  type PostLocalization,
} from '~/common/utils/post-localization';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import type { UiLanguage } from '~/lib/i18n/translate';
import type {
  OutletFilters,
  OutletListing,
  OutletProduct,
  OutletSection,
} from '~/lib/outlet/outlet.types';
import { outletQueryParams } from '~/lib/outlet/outlet-query';
import { parseServiceThumbnail } from '~/lib/paid-services/thumbnail';
import { parsePaywallInventory } from '~/lib/posts/paywall-inventory';

export const OUTLET_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: `Cookie, Accept-Language, ${UI_LANGUAGE_HEADER}`,
};
export const OUTLET_FAVORITES_HEADERS = {
  ...OUTLET_HEADERS,
  'X-Robots-Tag': 'noindex, nofollow',
};

/** Server remains the authority for sale eligibility and access. Never use request.host. */
export function outletApiEndpoint(
  environment: NodeJS.ProcessEnv,
  library: boolean,
  favorites = false,
) {
  const headers = favorites ? OUTLET_FAVORITES_HEADERS : OUTLET_HEADERS;
  const production = ['production', 'staging'].includes(environment.NODE_ENV ?? '');
  let origin: URL;
  try {
    origin = new URL(
      environment.BOUTLET_PUBLIC_API_ORIGIN ??
        (production ? 'https://www.boutlet.io' : 'http://localhost:3000'),
    );
  } catch {
    throw new Response('Outlet unavailable', { status: 503, headers });
  }
  if (
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/' ||
    (origin.protocol !== 'https:' &&
      !(
        origin.protocol === 'http:' &&
        !production &&
        ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
      ))
  )
    throw new Response('Outlet unavailable', { status: 503, headers });
  return new URL(
    favorites
      ? '/api/outlet/favorites'
      : library
        ? '/api/outlet/library'
        : '/api/outlet/items',
    origin,
  );
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
function text(value: unknown, max = 1024): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid text');
  return value;
}
function id(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value))
    throw new Error('Invalid id');
  return value;
}
function date(value: unknown) {
  const result = text(value, 40);
  if (result !== null && !Number.isFinite(Date.parse(result)))
    throw new Error('Invalid date');
  return result;
}
function imageUrl(value: unknown) {
  const result = text(value, 8192);
  if (!result) return null;
  const url = new URL(result);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new Error('Invalid image');
  return result;
}

function localization(value: unknown, sourceLanguage: unknown): PostLocalization {
  const sourceLocale = normalizePostLocale(
    typeof sourceLanguage === 'string' ? sourceLanguage : null,
  );
  // A rolling deployment without the new summary safely retains the original URL.
  if (value == null)
    return { sourceLocale, availableLocales: sourceLocale ? [sourceLocale] : [] };
  if (
    !record(value) ||
    !Array.isArray(value.availableLocales) ||
    value.availableLocales.length > 8 ||
    !(
      value.sourceLocale === null ||
      (typeof value.sourceLocale === 'string' &&
        normalizePostLocale(value.sourceLocale) === value.sourceLocale)
    ) ||
    value.availableLocales.some(
      (locale) => typeof locale !== 'string' || normalizePostLocale(locale) !== locale,
    ) ||
    (value.languageNeutral !== undefined && typeof value.languageNeutral !== 'boolean')
  )
    throw new Error('Invalid post localization');
  return {
    sourceLocale: value.sourceLocale as string | null,
    availableLocales: [...new Set(value.availableLocales as string[])],
    ...(value.languageNeutral === true ? { languageNeutral: true } : {}),
  };
}

/** Explicitly project the response so extra fields cannot enter SSR hydration data. */
export function parseOutletListing(
  value: unknown,
  viewerId: string | null,
): OutletListing {
  if (
    !record(value) ||
    value.viewerId !== viewerId ||
    !Array.isArray(value.items) ||
    value.items.length > 20
  )
    throw new Error('Invalid Outlet response');
  const items: OutletProduct[] = value.items.map((item) => {
    if (
      !record(item) ||
      (item.kind !== undefined && item.kind !== 'section' && item.kind !== 'service')
    )
      throw new Error('Invalid product');
    // Older Servers omit this field during rolling deployments.
    if (
      (item.isFavorite !== undefined && typeof item.isFavorite !== 'boolean') ||
      (viewerId === null && item.isFavorite === true)
    )
      throw new Error('Invalid favorite state');
    if (
      ![item.salesCount, item.rankingCount].every(
        (count) => Number.isSafeInteger(count) && (count as number) >= 0,
      )
    )
      throw new Error('Invalid sales count');
    const post = record(item.post)
      ? {
          id: id(item.post.id),
          title: text(item.post.title),
          previewText: text(item.post.previewText, 320),
          lang: text(item.post.lang, 35),
          localization: localization(item.post.localization, item.post.lang),
          categories: Array.isArray(item.post.categories)
            ? item.post.categories
                .map((category) => text(category, 64) ?? '')
                .filter(Boolean)
                .slice(0, 20)
            : [],
        }
      : null;
    const author = record(item.author)
      ? {
          id: id(item.author.id),
          handle: id(item.author.handle),
          name: text(item.author.name),
          avatarUrl: imageUrl(item.author.avatarUrl),
        }
      : null;
    const common = {
      id: id(item.id),
      isFavorite: item.isFavorite === true,
      salesCount: item.salesCount as number,
      rankingCount: item.rankingCount as number,
    };
    if (item.kind === 'service') {
      const service = item.service;
      if (
        !record(service) ||
        id(service.id) !== common.id ||
        typeof service.available !== 'boolean' ||
        typeof service.canUse !== 'boolean' ||
        typeof service.isPurchased !== 'boolean' ||
        (!viewerId && (service.canUse || service.isPurchased || service.orderId != null))
      )
        throw new Error('Invalid service');
      const available = service.available;
      const freeTrialCount = service.freeTrialCount ?? 0;
      const viewerUsageCount = service.viewerUsageCount ?? 0;
      const totalSalesCount = service.totalSalesCount ?? null;
      if (
        typeof freeTrialCount !== 'number' ||
        !Number.isSafeInteger(freeTrialCount) ||
        freeTrialCount < 0 ||
        typeof viewerUsageCount !== 'number' ||
        !Number.isSafeInteger(viewerUsageCount) ||
        viewerUsageCount < 0 ||
        (!viewerId && viewerUsageCount !== 0) ||
        (totalSalesCount !== null &&
          (typeof totalSalesCount !== 'number' ||
            !Number.isSafeInteger(totalSalesCount) ||
            totalSalesCount < 0))
      )
        throw new Error('Invalid service usage counts');
      const showPrice =
        available ||
        (viewerId !== null && service.isPurchased && service.orderId != null);
      const amount = showPrice ? text(service.priceDisplay, 100) : null;
      const atomic = showPrice ? text(service.priceAtomic, 78) : null;
      if (
        (amount !== null && !/^\d+(?:\.\d+)?$/.test(amount)) ||
        (atomic !== null && !/^\d+$/.test(atomic))
      )
        throw new Error('Invalid service price');
      return {
        ...common,
        kind: 'service',
        author: available ? author : null,
        publishedAt: available ? date(item.publishedAt) : null,
        service: {
          id: common.id,
          available,
          title: available ? text(service.title) : null,
          description: available ? text(service.description, 5000) : null,
          thumbnailUrl: available
            ? (parseServiceThumbnail(service.thumbnail)?.url ?? null)
            : null,
          planId: available && service.planId != null ? id(service.planId) : null,
          versionId:
            available && service.versionId != null ? id(service.versionId) : null,
          priceDisplay: amount,
          priceAtomic: atomic,
          tokenSymbol: showPrice ? text(service.tokenSymbol, 32) : null,
          canUse: service.canUse,
          freeTrialCount: available ? freeTrialCount : 0,
          isPurchased: service.isPurchased,
          orderId: service.orderId == null ? null : id(service.orderId),
          viewerUsageCount,
          totalSalesCount: available ? totalSalesCount : null,
        },
      };
    }
    const section: OutletSection = (() => {
      const section = item.section;
      if (
        !record(section) ||
        typeof section.isPurchased !== 'boolean' ||
        typeof section.canRead !== 'boolean' ||
        !['selling', 'ended', 'public', 'unavailable'].includes(String(section.status))
      )
        throw new Error('Invalid section');
      const amount = text(section.priceDisplay, 80);
      const atomic = text(section.priceAtomic, 100);
      if (
        (amount !== null && !/^\d+(?:\.\d+)?$/.test(amount)) ||
        (atomic !== null && !/^\d+$/.test(atomic))
      )
        throw new Error('Invalid price');
      const unavailable = !post || section.status === 'unavailable';
      return {
        id: id(section.id),
        key: unavailable ? '' : (text(section.key, 128) ?? ''),
        title: unavailable ? null : text(section.title),
        description: unavailable ? null : text(section.description, 5000),
        thumbnailUrl: unavailable ? null : imageUrl(section.thumbnailUrl),
        preview: unavailable ? null : normalizePostPaywallPreview(section.preview),
        priceDisplay: amount,
        priceAtomic: atomic,
        tokenSymbol: text(section.tokenSymbol, 32),
        network: text(section.network, 64),
        saleEndsAt: date(section.saleEndsAt),
        ...(section.inventory !== undefined && {
          inventory: unavailable ? null : parsePaywallInventory(section.inventory),
        }),
        isPurchased: section.isPurchased,
        canRead: !unavailable && section.canRead,
        purchasedAt: date(section.purchasedAt),
        status: unavailable ? 'unavailable' : (section.status as OutletSection['status']),
      };
    })();
    if (id(item.id) !== section.id) throw new Error('Invalid product identity');
    return {
      ...common,
      kind: 'section',
      post,
      author: post ? author : null,
      publishedAt: post ? date(item.publishedAt) : null,
      section,
    };
  });
  return { items, cursor: text(value.cursor, 4096) };
}

export async function loadOutletListing(args: {
  request: Request;
  viewerId: string | null;
  language: UiLanguage;
  library: boolean;
  favorites?: boolean;
  filters: OutletFilters;
  servicesEnabled?: boolean;
  cursor?: string | null;
}): Promise<OutletListing> {
  if ((args.library || args.favorites) && !args.viewerId)
    return { items: [], cursor: null };
  if (!args.servicesEnabled && args.filters.type === 'service')
    return { items: [], cursor: null };
  const responseHeaders = args.favorites ? OUTLET_FAVORITES_HEADERS : OUTLET_HEADERS;
  const endpoint = outletApiEndpoint(process.env, args.library, args.favorites);
  endpoint.search = outletQueryParams(args.filters, args.cursor).toString();
  endpoint.searchParams.set(
    'type',
    args.servicesEnabled ? (args.filters.type ?? 'all') : 'section',
  );
  const cookies = cookie.parse(args.request.headers.get('Cookie') ?? '');
  if (args.viewerId && !cookies.user)
    throw new Response('Unauthorized', { status: 401, headers: responseHeaders });
  const headers = new Headers({
    Accept: 'application/json',
    'Accept-Language': args.language,
  });
  // A rejected/expired session is never forwarded as a different viewer.
  if (args.viewerId && cookies.user)
    headers.set('Cookie', cookie.serialize('user', cookies.user));
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      headers,
      signal: AbortSignal.any([args.request.signal, AbortSignal.timeout(15_000)]),
    });
  } catch {
    args.request.signal.throwIfAborted();
    throw new Response('Outlet unavailable', { status: 503, headers: responseHeaders });
  }
  if (!response.ok)
    throw new Response('Outlet unavailable', {
      status: [400, 401, 403, 409, 410].includes(response.status) ? response.status : 503,
      headers: responseHeaders,
    });
  try {
    return parseOutletListing(await response.json(), args.viewerId);
  } catch {
    throw new Response('Invalid Outlet response', {
      status: 502,
      headers: responseHeaders,
    });
  }
}

type FavoriteTarget =
  | { paywallId: string; serviceId?: undefined }
  | { serviceId: string; paywallId?: undefined };

/** Persist an explicit favorite state through the authenticated Server contract. */
export async function setOutletFavorite(
  args: {
    request: Request;
    viewerId: string;
    isFavorite: boolean;
  } & FavoriteTarget,
) {
  const field = args.serviceId !== undefined ? 'serviceId' : 'paywallId';
  const targetId = args[field];
  const cookies = cookie.parse(args.request.headers.get('Cookie') ?? '');
  if (!args.viewerId || !cookies.user)
    throw new Response('Unauthorized', {
      status: 401,
      headers: OUTLET_FAVORITES_HEADERS,
    });
  try {
    id(targetId);
    if (typeof args.isFavorite !== 'boolean') throw new Error('Invalid favorite state');
  } catch {
    throw new Response('Invalid favorite', {
      status: 400,
      headers: OUTLET_FAVORITES_HEADERS,
    });
  }
  const endpoint = outletApiEndpoint(process.env, false, true);
  endpoint.pathname += `${field === 'serviceId' ? '/service' : ''}/${encodeURIComponent(targetId)}`;
  const headers = new Headers({
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Cookie: cookie.serialize('user', cookies.user),
  });
  // The resource controller validates this Origin before the bridge is called.
  const origin = args.request.headers.get('Origin');
  if (origin) headers.set('Origin', origin);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'PUT',
      redirect: 'error',
      cache: 'no-store',
      headers,
      body: JSON.stringify({ isFavorite: args.isFavorite }),
      signal: AbortSignal.any([args.request.signal, AbortSignal.timeout(15_000)]),
    });
  } catch {
    args.request.signal.throwIfAborted();
    throw new Response('Outlet unavailable', {
      status: 503,
      headers: OUTLET_FAVORITES_HEADERS,
    });
  }
  if (!response.ok)
    throw new Response('Outlet unavailable', {
      status: [400, 401, 403, 404, 409, 410, 429].includes(response.status)
        ? response.status
        : 503,
      headers: OUTLET_FAVORITES_HEADERS,
    });
  try {
    const value: unknown = await response.json();
    if (
      !record(value) ||
      value.viewerId !== args.viewerId ||
      value[field] !== targetId ||
      value.isFavorite !== args.isFavorite
    )
      throw new Error('Invalid favorite response');
    return {
      [field]: targetId,
      isFavorite: args.isFavorite,
      viewerId: args.viewerId,
    };
  } catch {
    throw new Response('Invalid Outlet response', {
      status: 502,
      headers: OUTLET_FAVORITES_HEADERS,
    });
  }
}
