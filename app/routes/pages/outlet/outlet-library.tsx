import type { HeadersFunction } from 'react-router';

import { outletLibraryLoader } from '~/.server/controllers/outlet/outlet.controller';
import { pageSeoRouteHandle } from '~/components/page-seo';

import type { Route } from './+types/outlet-library';
import { OutletPage } from './outlet-page';

export const handle = { ...pageSeoRouteHandle, outletView: 'library' as const };
export const loader = outletLibraryLoader;
export const meta: Route.MetaFunction = () => [];
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
  'X-Robots-Tag': 'noindex, nofollow',
});

export default function OutletLibraryRoute({ loaderData }: Route.ComponentProps) {
  return <OutletPage data={loaderData} library />;
}

export { OutletErrorBoundary as ErrorBoundary } from './outlet-page';
