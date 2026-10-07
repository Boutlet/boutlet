import { useEffect, useLayoutEffect } from 'react';
import { type HeadersFunction, useRevalidator } from 'react-router';

import { notificationsLoader } from '~/.server/controllers/notifications/notifications.controller';
import { PushSettings } from '~/components/domain/notifications/push-settings';
import { NotificationIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { scrollToInstantNoRaf } from '~/lib/scroll';
import { openLoginDialog } from '~/stores/use-login-dialog-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';

import type { Route } from './+types/notifications';
import { NotificationList, NotificationSkeleton } from './components/notification-list';

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => notificationsLoader(args);
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie, Accept-Language',
});

export default function NotificationsPage({ loaderData }: Route.ComponentProps) {
  const { t, language, viewerId, initialPage } = loaderData;
  const root = useRootLoaderData();
  const revalidator = useRevalidator();
  const scrollRoot = useRootScrollStore((state) => state.rootEl);
  useLayoutEffect(() => {
    if (scrollRoot) scrollToInstantNoRaf(scrollRoot, 0);
  }, [scrollRoot]);
  const matchesViewer = (root?.user?.id ?? null) === viewerId;
  useEffect(() => {
    if (!matchesViewer && revalidator.state === 'idle') void revalidator.revalidate();
  }, [matchesViewer, revalidator]);
  return (
    <section className="mx-auto w-full max-w-3xl space-y-5" aria-label={t.page.title}>
      <PageSeo
        title={t.meta.title}
        description={t.meta.description}
        locale={language}
        robots="noindex,nofollow"
      />
      {!root?.user ? (
        <>
          <h1 className="text-xl font-semibold tracking-tight">{t.page.title}</h1>
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <NotificationIcon className="size-9 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t.page.needLogin}</p>
            <Button onClick={() => openLoginDialog()}>{t.page.login}</Button>
          </div>
        </>
      ) : matchesViewer && viewerId ? (
        <>
          <PushSettings language={language} viewerId={viewerId} />
          <NotificationList
            key={viewerId}
            viewerId={viewerId}
            initialPage={initialPage}
            language={language}
            t={t}
          />
        </>
      ) : (
        <NotificationSkeleton label={t.page.loading} />
      )}
    </section>
  );
}
