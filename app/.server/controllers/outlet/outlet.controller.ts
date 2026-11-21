import {
  type ActionFunctionArgs,
  data,
  type LoaderFunctionArgs,
  redirect,
} from 'react-router';

import { isPublicOriginRequest } from '~/.server/lib/public-origin';
import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import {
  loadOutletListing,
  OUTLET_FAVORITES_HEADERS,
  OUTLET_HEADERS,
  setOutletFavorite,
} from '~/.server/services/outlet/outlet-api.service';
import { serviceFeatures } from '~/.server/services/paid-services/service-features.server';
import { readUiLanguageHeader } from '~/lib/i18n/request-language';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';
import { readOutletFilters } from '~/lib/outlet/outlet-query';
import { resolveOutletLocaleRoute } from '~/lib/outlet/outlet-route';

export { OUTLET_FAVORITES_HEADERS, OUTLET_HEADERS };
export const OUTLET_LIBRARY_HEADERS = {
  ...OUTLET_HEADERS,
  'X-Robots-Tag': 'noindex, nofollow',
};

async function loadOutlet(
  args: LoaderFunctionArgs,
  library: boolean,
  resource = false,
  favorites = false,
) {
  const { request, context } = args;
  const ctx = getRequestContext(context);
  const url = args.url ?? new URL(request.url);
  const route = resource
    ? {
        locale: readUiLanguageHeader(request.headers) ?? ctx.getLanguage(),
        redirect: null,
      }
    : resolveOutletLocaleRoute(url, ctx.getLanguage());
  if (!route)
    throw new Response('Not found', {
      status: 404,
      headers: favorites ? OUTLET_FAVORITES_HEADERS : OUTLET_HEADERS,
    });
  const headers =
    resource || library || favorites || url.search
      ? {
          ...OUTLET_HEADERS,
          'X-Robots-Tag':
            resource || library || favorites ? 'noindex, nofollow' : 'noindex, follow',
        }
      : OUTLET_HEADERS;
  if (route.redirect)
    return redirect(route.redirect.path, { status: route.redirect.status, headers });
  // The storefront no longer offers a price-range filter. Retired links must
  // not silently keep limiting results, and their cursor belongs to that filter.
  if (!resource && url.searchParams.has('maxPrice')) {
    const params = new URLSearchParams(url.searchParams);
    params.delete('maxPrice');
    params.delete('cursor');
    const search = params.toString();
    return redirect(`${url.pathname}${search ? `?${search}` : ''}`, { headers });
  }
  let filters;
  try {
    filters = readOutletFilters(url.searchParams, library || favorites);
  } catch {
    throw new Response('Invalid Outlet filters', { status: 400, headers });
  }
  request.signal.throwIfAborted();
  const viewer = await ctx.getUser();
  const viewerId = viewer?.id ?? null;
  const features = serviceFeatures();
  const listing = await loadOutletListing({
    request,
    viewerId,
    language: route.locale,
    servicesEnabled: features.catalog,
    library,
    ...(favorites && { favorites: true }),
    filters,
    cursor: url.searchParams.get('cursor'),
  });
  request.signal.throwIfAborted();
  const payload = {
    listing,
    filters,
    scope: {
      viewerId,
      language: route.locale,
      servicesEnabled: features.catalog,
    },
  } satisfies OutletLoaderData;
  if (resource) return Response.json(payload, { headers });
  return data(payload, { headers });
}

export const outletLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, false),
);
export const outletLibraryLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletLibraryLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, true),
);
export const outletFavoritesLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletFavoritesLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, false, false, true),
);

export const outletItemsResourceLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletItemsResourceLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, false, true),
);
export const outletLibraryResourceLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletLibraryResourceLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, true, true),
);
export const outletFavoritesResourceLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletFavoritesResourceLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, false, true, true),
);

export const outletFavoritesResourceAction = withControllerErrorLog(
  { kind: 'action', operation: 'outletFavoritesResourceAction' },
  async ({ request, context }: ActionFunctionArgs) => {
    const headers = OUTLET_FAVORITES_HEADERS;
    if (request.method !== 'POST')
      throw new Response('Method not allowed', {
        status: 405,
        headers: { ...headers, Allow: 'GET, POST' },
      });
    // The proxy preserves Host, but the WebApp receives the request over HTTP.
    const fetchSite = request.headers.get('Sec-Fetch-Site');
    if (
      (fetchSite !== null && fetchSite !== 'same-origin') ||
      !isPublicOriginRequest(request, {
        publicOrigin: process.env.OUTLET_PUBLIC_ORIGIN,
        nodeEnv: process.env.NODE_ENV,
      })
    )
      throw new Response('Forbidden', { status: 403, headers });
    request.signal.throwIfAborted();
    const viewer = await getRequestContext(context).getUser();
    if (!viewer) throw new Response('Unauthorized', { status: 401, headers });
    if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json')
      throw new Response('Unsupported media type', { status: 415, headers });
    let value: unknown;
    try {
      if (Number(request.headers.get('Content-Length')) > 1024)
        throw new Error('Invalid favorite body');
      const body = await request.text();
      if (body.length > 1024) throw new Error('Invalid favorite body');
      value = JSON.parse(body);
    } catch {
      request.signal.throwIfAborted();
      throw new Response('Invalid favorite', { status: 400, headers });
    }
    if (
      !value ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).length !== 2 ||
      !('isFavorite' in value) ||
      typeof value.isFavorite !== 'boolean'
    )
      throw new Response('Invalid favorite', { status: 400, headers });
    const target =
      'serviceId' in value && typeof value.serviceId === 'string'
        ? { serviceId: value.serviceId }
        : 'paywallId' in value && typeof value.paywallId === 'string'
          ? { paywallId: value.paywallId }
          : null;
    if (!target || !/^[A-Za-z0-9_-]{1,128}$/.test(target.serviceId ?? target.paywallId))
      throw new Response('Invalid favorite', { status: 400, headers });
    if (target.serviceId && !serviceFeatures().catalog)
      throw new Response('Not found', { status: 404, headers });
    const result = await setOutletFavorite({
      request,
      viewerId: viewer.id,
      ...target,
      isFavorite: value.isFavorite,
    });
    request.signal.throwIfAborted();
    return Response.json(result, { headers });
  },
);
