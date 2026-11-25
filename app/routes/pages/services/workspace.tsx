import { useCallback, useEffect } from 'react';
import { Link, useLoaderData, useRevalidator } from 'react-router';

import { SERVICE_PRIVATE_HEADERS } from '~/.server/services/paid-services/service-api.server';
import { workspacePageLoader } from '~/.server/services/paid-services/workspace-page.server';
import { BuyerTime } from '~/components/domain/paid-services/buyer-history';
import { ServiceResultDocument } from '~/components/domain/paid-services/service-result';
import {
  privateServiceMeta,
  ServiceError,
  ServiceShell,
} from '~/components/domain/paid-services/service-ui';
import { serviceText } from '~/components/domain/paid-services/service-widget';
import { WorkspaceComposeButton } from '~/components/domain/paid-services/workspace-compose-button';
import { WorkspaceHistoryDrawer } from '~/components/domain/paid-services/workspace-history-drawer';
import { WorkspaceStatusBadge } from '~/components/domain/paid-services/workspace-status-badge';
import { WorkspaceThumbnail } from '~/components/domain/paid-services/workspace-thumbnail';
import { MoreIcon, OrderReceiptIcon, ServiceProductIcon } from '~/components/icons';
import { Button } from '~/components/ui/primitives/button';
import {
  Menu,
  MenuLinkItem,
  MenuPopup,
  MenuPortal,
  MenuPositioner,
  MenuTrigger,
} from '~/components/ui/primitives/menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useServiceDeliveryEvents } from '~/hooks/use-service-delivery-events';
import { getTimeAgo } from '~/lib/date';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { purchaseCopy } from '~/lib/outlet/purchases';
import { serviceCopy } from '~/lib/paid-services/copy';
import { deliveryText } from '~/lib/paid-services/delivery';
import { observeWorkspace } from '~/lib/paid-services/workspace';

export const loader = workspacePageLoader;
export const headers = () => SERVICE_PRIVATE_HEADERS;
export const meta = privateServiceMeta;
export const handle = { suppressAnalytics: true };

export default function ServiceWorkspacePage() {
  const { work, viewerId, language, result, resultError, codeHtmlsById } =
    useLoaderData<typeof loader>();
  const viewer = useRootLoaderData()?.user;
  const dates = useClientDateTime(language);
  const { state, revalidate } = useRevalidator();
  const refresh = useCallback(() => {
    if (state === 'idle') void revalidate();
  }, [state, revalidate]);
  const observing = viewer?.id === viewerId && observeWorkspace(work);
  useServiceDeliveryEvents(
    observing ? 'service-workspaces/' + work.runId + '/events' : null,
    refresh,
  );
  useEffect(() => {
    if (!observing) return;
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [observing, refresh]);

  const copy = serviceCopy(language);
  const t = deliveryText(language);
  const purchases = purchaseCopy(language);
  if (!viewer || viewer.id !== viewerId)
    return (
      <ServiceShell>
        <ServiceError message={copy.signIn} />
      </ServiceShell>
    );
  const { run } = work;
  const name = serviceText(run.serviceTitle ?? {}, language) || copy.service;
  const title = result?.title || run.resultTitle || name;
  const buyer = work.viewerRole === 'BUYER';
  const stamp =
    work.publishedAt ?? work.progressUpdatedAt ?? work.firstDispatchedAt ?? run.createdAt;
  return (
    <ServiceShell>
      <article
        key={viewer.id + ':' + work.runId}
        className="mx-auto w-full max-w-3xl min-w-0"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <WorkspaceThumbnail
              thumbnail={work.thumbnail}
              className="size-11 shrink-0 rounded-xl"
            />
            <div className="min-w-0">
              <p className="font-semibold wrap-anywhere">{name}</p>
              <p className="text-xs text-muted-foreground">
                {work.sellerName && work.sellerName + ' · '}
                <time
                  dateTime={stamp}
                  title={dates.format(stamp)}
                  suppressHydrationWarning
                >
                  {t(work.publishedAt ? 'completedAgo' : 'updatedAgo').replace(
                    '{time}',
                    getTimeAgo(stamp, language),
                  )}
                </time>
              </p>
            </div>
          </div>
          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
            <WorkspaceHistoryDrawer
              work={work}
              viewerId={viewer.id}
              title={title}
              language={language}
            />
            {buyer && result && (
              <WorkspaceComposeButton workspaceId={work.runId} language={language} />
            )}
            <Menu>
              <MenuTrigger
                appearance="unstyled"
                aria-label={t('moreActions')}
                render={<Button appearance="outline" tone="neutral" size="sm" iconOnly />}
              >
                <MoreIcon aria-hidden className="size-4" />
              </MenuTrigger>
              <MenuPortal>
                <MenuPositioner align="end" sideOffset={5}>
                  <MenuPopup>
                    {buyer && run.source === 'PAID' && run.orderId && (
                      <MenuLinkItem
                        render={<Link to={'/outlet/purchases/services/' + run.orderId} />}
                      >
                        <OrderReceiptIcon aria-hidden />
                        {t('orderHistory')}
                      </MenuLinkItem>
                    )}
                    <MenuLinkItem render={<Link to={'/services/' + run.serviceId} />}>
                      <ServiceProductIcon aria-hidden />
                      {purchases.openService}
                    </MenuLinkItem>
                  </MenuPopup>
                </MenuPositioner>
              </MenuPortal>
            </Menu>
          </div>
        </header>
        <h1 className="mt-6 mb-5 text-2xl leading-tight font-bold tracking-tight wrap-anywhere t:mt-8 t:text-3xl">
          {title}
        </h1>
        {result ? (
          <ServiceResultDocument
            result={result}
            displayedTitle={title}
            codeHtmlsById={codeHtmlsById}
            onRefresh={refresh}
          />
        ) : resultError ? (
          <div className="space-y-3">
            <ServiceError message={copy.failed} />
            <Button appearance="outline" onClick={refresh}>
              {copy.retry}
            </Button>
          </div>
        ) : work.status === 'PUBLISHED' ? (
          <p role="status" className="text-muted-foreground">
            {observing ? purchases.delivery.finalizingDetail : copy.resultUnavailable}
          </p>
        ) : (
          <section
            aria-live="polite"
            className="space-y-3 rounded-xl border border-border-subtle bg-surface p-5"
          >
            <WorkspaceStatusBadge run={run} status={work.status} language={language} />
            <h2 className="font-semibold">{t(work.status)}</h2>
            {work.progressMessage && (
              <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">
                {work.progressMessage}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {t('deadline')} ·{' '}
              <BuyerTime value={work.deadlineAt} language={language} precise />
            </p>
            {buyer &&
              work.usageMode === 'DIRECT' &&
              (work.refundStatus || work.status === 'EXPIRED') && (
                <p className="text-sm">
                  {t(work.refundStatus === 'refunded' ? 'refunded' : 'refundPending')}
                </p>
              )}
          </section>
        )}
      </article>
    </ServiceShell>
  );
}
export { ServiceErrorBoundary as ErrorBoundary } from '~/components/domain/paid-services/service-ui';
