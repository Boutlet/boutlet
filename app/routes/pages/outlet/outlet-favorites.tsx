import type { HeadersFunction } from 'react-router';

import { outletFavoritesLoader } from '~/.server/controllers/outlet/outlet.controller';
import { pageSeoRouteHandle } from '~/components/page-seo';

import type { Route } from './+types/outlet-favorites';
import { OutletPage } from './outlet-page';

export const handle = { ...pageSeoRouteHandle, outletView: 'favorites' as const };
export const loader = outletFavoritesLoader;
export const meta: Route.MetaFunction = () => [];
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
  'X-Robots-Tag': 'noindex, nofollow',
});

export default function OutletFavoritesRoute({ loaderData }: Route.ComponentProps) {
  return <OutletPage data={loaderData} favorites />;
}

export { OutletErrorBoundary as ErrorBoundary } from './outlet-page';
