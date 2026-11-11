import { data, type LoaderFunctionArgs, redirect } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import {
  loadOutletListing,
  OUTLET_HEADERS,
} from '~/.server/services/outlet/outlet-api.service';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';
import { readOutletFilters } from '~/lib/outlet/outlet-query';
import { resolveOutletLocaleRoute } from '~/lib/outlet/outlet-route';

export { OUTLET_HEADERS };
export const OUTLET_LIBRARY_HEADERS = {
  ...OUTLET_HEADERS,
  'X-Robots-Tag': 'noindex, nofollow',
};

async function loadOutlet(args: LoaderFunctionArgs, library: boolean, resource = false) {
  const { request, context } = args;
  const ctx = getRequestContext(context);
  const url = args.url ?? new URL(request.url);
  const route = resource
    ? { locale: ctx.getLanguage(), redirect: null }
    : resolveOutletLocaleRoute(url, ctx.getLanguage());
  if (!route) throw new Response('Not found', { status: 404, headers: OUTLET_HEADERS });
  const headers =
    resource || library || url.search
      ? {
          ...OUTLET_HEADERS,
          'X-Robots-Tag': resource || library ? 'noindex, nofollow' : 'noindex, follow',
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
    filters = readOutletFilters(url.searchParams, library);
  } catch {
    throw new Response('Invalid Outlet filters', { status: 400, headers });
  }
  request.signal.throwIfAborted();
  const viewer = await ctx.getUser();
  const viewerId = viewer?.id ?? null;
  const listing = await loadOutletListing({
    request,
    viewerId,
    library,
    filters,
    cursor: url.searchParams.get('cursor'),
  });
  request.signal.throwIfAborted();
  const payload = {
    listing,
    filters,
    scope: { viewerId, language: route.locale },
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

export const outletItemsResourceLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletItemsResourceLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, false, true),
);
export const outletLibraryResourceLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'outletLibraryResourceLoader' },
  (args: LoaderFunctionArgs) => loadOutlet(args, true, true),
);
