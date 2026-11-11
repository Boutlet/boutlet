import { useEffect } from 'react';
import {
  isRouteErrorResponse,
  Link,
  useLocation,
  useNavigation,
  useRevalidator,
  useRouteError,
} from 'react-router';

import { PageSeo } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getLocalizedSitePath } from '~/lib/i18n/site-path';
import type { OutletLoaderData } from '~/lib/outlet/outlet.types';
import { getSitePageSeoUrl } from '~/lib/seo/site-seo';

import { OutletResults } from './outlet-content';
import { outletCopy } from './outlet-copy';

export function OutletPage({
  data,
  library = false,
  favorites = false,
}: {
  data: OutletLoaderData;
  library?: boolean;
  favorites?: boolean;
}) {
  const root = useRootLoaderData();
  const location = useLocation();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const copy = outletCopy(data.scope.language);
  const matches =
    data.scope.viewerId === (root?.user?.id ?? null) &&
    data.scope.language === root?.lang;
  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);
  // Returning after checkout or a restored tab must refresh the viewer's access.
  useEffect(() => {
    const refresh = () => {
      if (revalidator.state === 'idle') void revalidator.revalidate();
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [revalidator]);
  return (
    <>
      <PageSeo
        title={
          favorites ? copy.favoritesTitle : library ? copy.libraryTitle : copy.metaTitle
        }
        description={
          favorites
            ? copy.favoritesDescription
            : library
              ? copy.libraryDescription
              : copy.description
        }
        locale={data.scope.language}
        canonicalUrl={
          library || favorites
            ? undefined
            : getSitePageSeoUrl('/outlet', location.pathname)
        }
        robots={
          library || favorites
            ? 'noindex,nofollow'
            : location.search
              ? 'noindex,follow'
              : 'index,follow'
        }
      />
      {matches ? (
        <OutletResults
          data={data}
          library={library}
          favorites={favorites}
          loading={navigation.state !== 'idle' || revalidator.state !== 'idle'}
        />
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">
          {copy.loading}
        </p>
      )}
    </>
  );
}

export function OutletErrorBoundary() {
  const error = useRouteError();
  const root = useRootLoaderData();
  const language = root?.lang ?? 'en';
  const copy = outletCopy(language);
  const revalidator = useRevalidator();
  const invalid = isRouteErrorResponse(error) && [400, 404, 410].includes(error.status);
  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border-subtle p-8 text-center">
      <PageSeo
        title={copy.metaTitle}
        description={copy.errorDescription}
        locale={language}
        robots="noindex,nofollow"
      />
      <h1 className="text-lg font-semibold">{copy.errorTitle}</h1>
      <p className="text-sm text-muted-foreground">
        {invalid ? copy.invalid : copy.errorDescription}
      </p>
      {invalid ? (
        <Button
          render={<Link to={getLocalizedSitePath('/outlet', language)} />}
          nativeButton={false}
        >
          {copy.first}
        </Button>
      ) : (
        <Button
          onClick={() => void revalidator.revalidate()}
          disabled={revalidator.state !== 'idle'}
        >
          {copy.retry}
        </Button>
      )}
    </section>
  );
}
