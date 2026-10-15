import { useEffect } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  useNavigation,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from 'react-router';

import { activityLoader } from '~/.server/controllers/activity/activity.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { ActivityQuery } from '~/lib/activity/types';
import { useUiTranslation } from '~/lib/i18n';

import type { Route } from './+types/activity';
import {
  ActivityContent,
  ActivityError,
  ActivityLogin,
  ActivitySkeleton,
} from './activity-content';

export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = activityLoader;
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
});

export default function ActivityPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const [params, setParams] = useSearchParams();
  const viewerId = root?.user?.id ?? null;
  const matches = data.scope.viewerId === viewerId && data.scope.language === root?.lang;

  useEffect(() => {
    if (!matches && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matches, revalidator]);

  const onQueryChange = (changes: Partial<ActivityQuery>) => {
    const next = new URLSearchParams(navigation.location?.search ?? params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || (key === 'page' && value === 1)) next.delete(key);
      else next.set(key, String(value));
    }
    if ('season' in changes || 'tab' in changes || 'status' in changes) {
      next.delete('page');
    }
    setParams(next, { preventScrollReset: true });
  };

  return (
    <section className="@container mx-auto min-w-0" aria-label={ui('activity.title')}>
      <PageSeo
        title={ui('activity.metaTitle')}
        description={ui('activity.metaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {!viewerId ? (
        <ActivityLogin />
      ) : !matches ? (
        <ActivitySkeleton />
      ) : (
        <ActivityContent
          data={data}
          loading={navigation.state !== 'idle' || revalidator.state !== 'idle'}
          onQueryChange={onQueryChange}
        />
      )}
    </section>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const revalidator = useRevalidator();
  const root = useRootLoaderData();
  const ui = useUiTranslation();
  const unauthorized = isRouteErrorResponse(error) && error.status === 401;
  const unavailable = isRouteErrorResponse(error) && [400, 404].includes(error.status);
  return (
    <section aria-label={ui('activity.title')}>
      <PageSeo
        title={ui('activity.metaTitle')}
        description={ui('activity.metaDescription')}
        locale={root?.lang ?? 'en'}
        robots="noindex,nofollow"
      />
      {unauthorized ? (
        <ActivityLogin />
      ) : (
        <ActivityError
          unavailable={unavailable}
          retry={() => void revalidator.revalidate()}
          loading={revalidator.state !== 'idle'}
        />
      )}
    </section>
  );
}
