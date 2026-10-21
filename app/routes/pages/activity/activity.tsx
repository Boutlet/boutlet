import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  type ShouldRevalidateFunction,
  useNavigation,
  useRevalidator,
  useRouteError,
  useSearchParams,
} from 'react-router';

import { activityLoader } from '~/.server/controllers/activity/activity.controller';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import {
  consumeActivityReload,
  forceActivityReload,
  loadCachedActivity,
  seedActivityCache,
} from '~/lib/activity/activity-cache';
import {
  activityTransitionAt,
  scheduleActivityTransition,
} from '~/lib/activity/activity-transition';
import { parseActivityQuery } from '~/lib/activity/queries';
import type { ActivityPageData, ActivityQuery } from '~/lib/activity/types';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { getQueryClient } from '~/lib/query-client';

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

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (
    defaultShouldRevalidate &&
    ((formMethod && formMethod.toUpperCase() !== 'GET') ||
      (currentUrl.pathname === nextUrl.pathname && currentUrl.search === nextUrl.search))
  ) {
    forceActivityReload(getQueryClient());
  }
  return defaultShouldRevalidate;
};

// Initial documents use the server loader; hydration does not run this loader again.
export async function clientLoader({ request, serverLoader }: Route.ClientLoaderArgs) {
  const client = getQueryClient();
  return loadCachedActivity({
    client,
    request,
    serverLoader,
    force: consumeActivityReload(client),
  });
}

export default function ActivityPage({ loaderData: data }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const navigation = useNavigation();
  const revalidator = useRevalidator();
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const [initialGeneration] = useState(() => getListSession(client).generation);
  const refreshedSnapshot = useRef<ActivityPageData | null>(null);
  const generation = 'generation' in data ? data.generation : initialGeneration;
  const viewerId = root?.user?.id ?? null;
  const matches =
    data.scope.viewerId === viewerId &&
    data.scope.language === root?.lang &&
    isListGenerationCurrent(client, generation);

  useEffect(() => {
    if (!matches && revalidator.state === 'idle') {
      forceActivityReload(client);
      void revalidator.revalidate();
    }
  }, [client, matches, revalidator]);

  useEffect(() => {
    if (matches && !('generation' in data)) {
      seedActivityCache({ client, data, query: parseActivityQuery(params) ?? undefined });
    }
  }, [client, data, matches, params]);

  const refreshActivity = useCallback(() => {
    const current = getListSession(client).session;
    if (
      !matches ||
      !isListGenerationCurrent(client, generation) ||
      (current &&
        (current.viewerId !== data.scope.viewerId ||
          current.language !== data.scope.language))
    )
      return;
    forceActivityReload(client);
    void revalidator.revalidate();
  }, [client, data.scope, generation, matches, revalidator]);

  useEffect(() => {
    if (!matches || revalidator.state !== 'idle' || refreshedSnapshot.current === data)
      return;
    const at = activityTransitionAt(data);
    if (at === null) return;
    return scheduleActivityTransition(at, () => {
      refreshedSnapshot.current = data;
      refreshActivity();
    });
  }, [data, matches, refreshActivity, revalidator.state]);

  useEffect(() => {
    if (!matches || typeof window === 'undefined') return;
    let queued: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (
        document.visibilityState !== 'visible' ||
        revalidator.state !== 'idle' ||
        queued !== null
      )
        return;
      // A browser tab may dispatch visibilitychange and focus together.
      queued = setTimeout(() => {
        queued = null;
        refreshActivity();
      }, 0);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      if (queued !== null) clearTimeout(queued);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [matches, refreshActivity, revalidator.state]);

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
          onAppealSubmitted={refreshActivity}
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
