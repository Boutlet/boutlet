import * as cookie from 'cookie';

import { normalizePostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import {
  normalizePostLocale,
  type PostLocalization,
} from '~/common/utils/post-localization';
import type {
  OutletFilters,
  OutletListing,
  OutletProduct,
  OutletSection,
} from '~/lib/outlet/outlet.types';
import { outletQueryParams } from '~/lib/outlet/outlet-query';

export const OUTLET_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
};

/** Server remains the authority for sale eligibility and access. Never use request.host. */
export function outletApiEndpoint(environment: NodeJS.ProcessEnv, library: boolean) {
  const production = ['production', 'staging'].includes(environment.NODE_ENV ?? '');
  let origin: URL;
  try {
    origin = new URL(
      environment.BOUTLET_PUBLIC_API_ORIGIN ??
        (production ? 'https://www.boutlet.io' : 'http://localhost:3000'),
    );
  } catch {
    throw new Response('Outlet unavailable', { status: 503, headers: OUTLET_HEADERS });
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
    throw new Response('Outlet unavailable', { status: 503, headers: OUTLET_HEADERS });
  return new URL(library ? '/api/outlet/library' : '/api/outlet/items', origin);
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
    if (!record(item) || !record(item.section)) throw new Error('Invalid product');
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
        description: unavailable ? null : text(section.description, 4000),
        thumbnailUrl: unavailable ? null : imageUrl(section.thumbnailUrl),
        preview: unavailable ? null : normalizePostPaywallPreview(section.preview),
        priceDisplay: amount,
        priceAtomic: atomic,
        tokenSymbol: text(section.tokenSymbol, 32),
        network: text(section.network, 64),
        saleEndsAt: date(section.saleEndsAt),
        isPurchased: section.isPurchased,
        canRead: !unavailable && section.canRead,
        purchasedAt: date(section.purchasedAt),
        status: unavailable ? 'unavailable' : (section.status as OutletSection['status']),
      };
    })();
    if (id(item.id) !== section.id) throw new Error('Invalid product identity');
    return {
      id: id(item.id),
      post,
      author: post ? author : null,
      publishedAt: post ? date(item.publishedAt) : null,
      section,
      salesCount: item.salesCount as number,
      rankingCount: item.rankingCount as number,
    };
  });
  return { items, cursor: text(value.cursor, 4096) };
}

export async function loadOutletListing(args: {
  request: Request;
  viewerId: string | null;
  library: boolean;
  filters: OutletFilters;
  cursor?: string | null;
}): Promise<OutletListing> {
  if (args.library && !args.viewerId) return { items: [], cursor: null };
  const endpoint = outletApiEndpoint(process.env, args.library);
  endpoint.search = outletQueryParams(args.filters, args.cursor).toString();
  const cookies = cookie.parse(args.request.headers.get('Cookie') ?? '');
  if (args.viewerId && !cookies.user)
    throw new Response('Unauthorized', { status: 401, headers: OUTLET_HEADERS });
  const headers = new Headers({ Accept: 'application/json' });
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
    throw new Response('Outlet unavailable', { status: 503, headers: OUTLET_HEADERS });
  }
  if (!response.ok)
    throw new Response('Outlet unavailable', {
      status: [400, 401, 403, 409, 410].includes(response.status) ? response.status : 503,
      headers: OUTLET_HEADERS,
    });
  try {
    return parseOutletListing(await response.json(), args.viewerId);
  } catch {
    throw new Response('Invalid Outlet response', {
      status: 502,
      headers: OUTLET_HEADERS,
    });
  }
}
