import { Outlet, useMatches, useNavigation, useRevalidator } from 'react-router';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';

import { OutletContent } from './outlet-content';

/** Keep the storefront header mounted while its active child changes. */
export default function OutletLayout() {
  const root = useRootLoaderData();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const page = useMatches().find(
    (match) => (match.handle as { outletView?: string } | undefined)?.outletView,
  );
  const view = (page?.handle as { outletView?: string } | undefined)?.outletView;
  const library = view === 'library';
  const favorites = view === 'favorites';
  const loaded = page?.loaderData as OutletLoaderData | undefined;
  // Loader errors still render inside the shared shell; private results and SEO
  // remain the responsibility of each child route, including viewer changes.
  const data: OutletLoaderData = {
    listing: loaded?.listing ?? { items: [], cursor: null },
    filters: loaded?.filters ?? {
      q: '',
      category: 'all',
      type: 'all',
      sort: library || favorites ? 'latest' : 'rank',
      maxPrice: '',
      hideOwned: false,
    },
    scope: {
      ...loaded?.scope,
      viewerId: root?.user?.id ?? null,
      language: root?.lang ?? 'en',
    },
  };

  return (
    <section className="@container mx-auto w-full max-w-[1440px] min-w-0">
      <OutletContent
        data={data}
        library={library}
        favorites={favorites}
        loading={navigation.state !== 'idle' || revalidator.state !== 'idle'}
      >
        <Outlet />
      </OutletContent>
    </section>
  );
}
