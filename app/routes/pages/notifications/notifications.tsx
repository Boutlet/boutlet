import { useEffect, useLayoutEffect } from 'react';
import { type HeadersFunction, useRevalidator } from 'react-router';

import { notificationsLoader } from '~/.server/controllers/notifications/notifications.controller';
import { useNativeShell } from '~/components/domain/native-shell-provider';
import { NativePushSetupPrompt } from '~/components/domain/notifications/native-push-setup-prompt';
import { PushSettings } from '~/components/domain/notifications/push-settings';
import { NotificationIcon, SettingsIcon } from '~/components/icons';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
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
  const shell = useNativeShell();
  const ui = useUiTranslation();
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
    <section
      className={
        shell.available
          ? 'mx-auto -mt-4 w-full space-y-4 t:-mt-6'
          : 'mx-auto w-full space-y-4 d:max-w-3xl'
      }
      aria-label={t.page.title}
    >
      <PageSeo
        title={t.meta.title}
        description={t.meta.description}
        locale={language}
        robots="noindex,nofollow"
      />
      {!root?.user ? (
        <>
          {shell.available ? (
            <header className="-mx-4 flex min-h-15 items-center px-3 py-2 t:-mx-6">
              <h1 className="text-xl font-semibold tracking-tight">{t.page.title}</h1>
            </header>
          ) : (
            <h1 className="text-xl font-semibold tracking-tight">{t.page.title}</h1>
          )}
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <NotificationIcon className="size-9 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t.page.needLogin}</p>
            <Button onClick={() => openLoginDialog()}>{t.page.login}</Button>
          </div>
        </>
      ) : matchesViewer && viewerId ? (
        <NotificationList
          key={viewerId}
          viewerId={viewerId}
          initialPage={initialPage}
          language={language}
          t={t}
          settings={
            shell.available ? (
              <NativePushSetupPrompt language={language} viewerId={viewerId} />
            ) : (
              <PushSettings language={language} viewerId={viewerId} />
            )
          }
          settingsButton={
            shell.available && (
              <Button
                appearance="ghost"
                tone="neutral"
                iconOnly
                className="size-11 [&_svg]:size-7"
                aria-label={ui('shell.settings_c14a5')}
                onClick={() => shell.open('push-settings')}
              >
                <SettingsIcon aria-hidden="true" />
              </Button>
            )
          }
        />
      ) : (
        <NotificationSkeleton label={t.page.loading} />
      )}
    </section>
  );
}
