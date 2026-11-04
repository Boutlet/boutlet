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
import { ACTIVITY_NOTIFICATION_REFRESH } from '~/lib/activity/activity-notification-refresh';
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

  const pendingNotificationRefresh = useRef(false);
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
        pendingNotificationRefresh.current = false;
        refreshActivity();
      }, 0);
    };
    const onNotification = (event: Event) => {
      if (
        event instanceof CustomEvent &&
        event.detail?.viewerId === viewerId &&
        event.detail?.generation === generation
      ) {
        pendingNotificationRefresh.current = true;
        refresh();
      }
    };
    window.addEventListener(ACTIVITY_NOTIFICATION_REFRESH, onNotification);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    if (pendingNotificationRefresh.current) refresh();
    return () => {
      if (queued !== null) clearTimeout(queued);
      window.removeEventListener(ACTIVITY_NOTIFICATION_REFRESH, onNotification);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [matches, refreshActivity, revalidator.state, viewerId, generation]);

  const focusedTarget = useRef('');
  useEffect(() => {
    if (!matches || !data.focus || typeof document === 'undefined') return;
    const id = data.focus.rewardId
      ? `activity-reward-${data.focus.rewardId}`
      : data.focus.entryId
        ? `activity-entry-${data.focus.entryId}`
        : '';
    const key = `${viewerId}:${id}:${params.toString()}`;
    if (!id || focusedTarget.current === key) return;
    const element = document.getElementById(id);
    if (!element) return;
    focusedTarget.current = key;
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
    element.focus({ preventScroll: true });
  }, [data, matches, params, viewerId]);

  const onQueryChange = (changes: Partial<ActivityQuery>) => {
    const next = new URLSearchParams(navigation.location?.search ?? params);
    next.delete('submissionId');
    next.delete('rewardId');
    // Focus links may have no explicit tab/season; retain the server-resolved view.
    if (data.focus && !navigation.location) {
      if (data.query.season) next.set('season', data.query.season);
      next.set('tab', data.query.tab);
      next.set('status', data.query.status);
      next.set('page', String(data.query.page));
    }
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
