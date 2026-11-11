import type { HeadersFunction } from 'react-router';

import { outletLoader } from '~/.server/controllers/outlet/outlet.controller';
import { pageSeoRouteHandle } from '~/components/page-seo';
import { buildPageJsonLd, jsonLdMeta } from '~/lib/seo/json-ld';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';

import type { Route } from './+types/outlet';
import { outletCopy } from './outlet-copy';
import { OutletPage } from './outlet-page';

export const handle = { ...pageSeoRouteHandle, outletView: 'all' as const };
export const loader = outletLoader;
export const headers: HeadersFunction = ({ loaderHeaders, errorHeaders }) => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
  ...(errorHeaders?.get('X-Robots-Tag') || loaderHeaders.get('X-Robots-Tag')
    ? {
        'X-Robots-Tag':
          errorHeaders?.get('X-Robots-Tag') || loaderHeaders.get('X-Robots-Tag')!,
      }
    : {}),
});
export const meta: Route.MetaFunction = ({ loaderData, location, error }) => {
  if (error || !loaderData || location.search) return [];
  const copy = outletCopy(loaderData.scope.language);
  return jsonLdMeta(
    buildPageJsonLd({
      url: getSitePageSeoUrl('/outlet', location.pathname),
      name: copy.metaTitle,
      description: copy.description,
      language: loaderData.scope.language,
      type: 'CollectionPage',
    }),
  );
};

export default function OutletRoute({ loaderData }: Route.ComponentProps) {
  return <OutletPage data={loaderData} />;
}

export { OutletErrorBoundary as ErrorBoundary } from './outlet-page';
