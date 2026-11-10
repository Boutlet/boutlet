import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useOutletContext,
  useRevalidator,
  useSearchParams,
} from 'react-router';

import {
  PURCHASE_HISTORY_HEADERS,
  userPurchasesLoader,
} from '~/.server/controllers/users/user-purchases.controller';
import {
  formatPaywallAmount,
  paywallNetworkLabel,
} from '~/components/domain/post/paywall/paywall-reader-copy';
import { paywallTransactionHref } from '~/components/domain/post/renderer/components/paywall-access-model';
import { LockIcon } from '~/components/icons/lock-icon';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useClientDateTime } from '~/lib/date-time/client-date-time';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { type PublicUserProfile, userProfilePath } from '~/lib/users/user-profile.types';
import { getPostPath } from '~/lib/utils';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/user-purchases';

export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => userPurchasesLoader(args);
export const headers: HeadersFunction = () => PURCHASE_HISTORY_HEADERS;

function PurchasesSeo() {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  return (
    <PageSeo
      title={ui('profile.purchaseHistoryPageTitle')}
      description={ui('profile.purchaseHistoryDescription')}
      locale={language}
      robots="noindex,nofollow"
    />
  );
}

type Purchase = Route.ComponentProps['loaderData']['purchases']['items'][number];

function PurchaseItem({ purchase }: { purchase: Purchase }) {
  const ui = useUiTranslation();
  const date = useClientDateTime(useUiLanguage());
  const scope = ui(
    purchase.scope === 'POST'
      ? 'profile.purchasePaidPost'
      : 'profile.purchasePaidSection',
  );
  const title = purchase.paywallTitle || purchase.postTitle;
  const txHash = purchase.txHash;
  const transactionHref = paywallTransactionHref(purchase.network, txHash);
  const shortHash =
    txHash &&
    (txHash.length > 20 ? `${txHash.slice(0, 10)}…${txHash.slice(-8)}` : txHash);

  return (
    <li className="flex items-start gap-3 rounded-xl border border-border-subtle p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-soft text-muted-foreground">
        <LockIcon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {title && <p className="text-xs text-muted-foreground">{scope}</p>}
            <h2 className="font-semibold wrap-anywhere">{title || scope}</h2>
            {purchase.paywallTitle &&
              purchase.postTitle &&
              title !== purchase.postTitle && (
                <p className="text-sm wrap-anywhere text-muted-foreground">
                  {purchase.postTitle}
                </p>
              )}
          </div>
          <p className="max-w-full font-semibold wrap-anywhere tabular-nums">
            {formatPaywallAmount(purchase.priceDisplay)} {purchase.tokenSymbol}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <time dateTime={purchase.purchasedAt}>{date.format(purchase.purchasedAt)}</time>
          <span>{paywallNetworkLabel(purchase.network, ui)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {purchase.postId ? (
            <Link
              to={getPostPath({ id: purchase.postId })}
              className="inline-flex items-center gap-1.5 font-medium text-brand-text hover:underline"
            >
              {ui('profile.purchaseViewPost')}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <span className="text-muted-foreground">
              {ui('profile.purchasePostUnavailable')}
            </span>
          )}
          {shortHash && (
            <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
              <span>{ui('profile.purchaseTransaction')}</span>
              {transactionHref ? (
                <a
                  href={transactionHref}
                  aria-label={ui('profile.purchaseOpenExplorer', { hash: txHash })}
                  title={txHash ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-sm font-mono text-xs text-brand-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-ring"
                >
                  {shortHash}
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-mono text-xs" title={txHash ?? undefined}>
                  {shortHash}
                </span>
              )}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export default function UserPurchasesPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const viewer = useRootLoaderData()?.user;
  const { author } = useOutletContext<{ author: PublicUserProfile }>();
  const [params] = useSearchParams();
  const { purchases } = loaderData;
  const allowed =
    !!viewer && viewer.id === loaderData.viewerId && viewer.id === author.id;
  const onOlderPage = Boolean(params.get('cursor'));

  return (
    <section
      className="mx-auto max-w-3xl space-y-5"
      aria-label={ui('profile.purchaseHistory')}
    >
      <PurchasesSeo />
      <Button
        render={<Link to={userProfilePath(author.handle)} />}
        nativeButton={false}
        size="sm"
        tone="neutral"
        appearance="ghost"
        className="text-sm font-normal text-muted-foreground"
      >
        <ArrowLeft aria-hidden="true" />
        {ui('profile.myPage_f5c32')}
      </Button>
      <header className="space-y-2">
        <h1 className="text-xl font-semibold">{ui('profile.purchaseHistory')}</h1>
        <p className="text-sm text-muted-foreground">
          {ui('profile.purchaseHistoryDescription')}
        </p>
      </header>
      {allowed ? (
        <>
          {purchases.items.length ? (
            <ul className="space-y-3">
              {purchases.items.map((purchase) => (
                <PurchaseItem key={purchase.id} purchase={purchase} />
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-border-subtle p-8 text-center text-sm text-muted-foreground">
              {ui(
                onOlderPage ? 'profile.purchaseNoMore' : 'profile.purchaseHistoryEmpty',
              )}
            </p>
          )}
          {(onOlderPage || purchases.cursor) && (
            <nav
              className="flex flex-wrap gap-3"
              aria-label={ui('profile.purchaseHistory')}
            >
              {onOlderPage && (
                <Button
                  render={<Link to="." />}
                  nativeButton={false}
                  size="sm"
                  appearance="outline"
                >
                  {ui('profile.purchaseNewest')}
                </Button>
              )}
              {purchases.cursor && (
                <Button
                  render={<Link to={`?cursor=${encodeURIComponent(purchases.cursor)}`} />}
                  nativeButton={false}
                  size="sm"
                  appearance="outline"
                >
                  {ui('profile.purchaseOlder')}
                  <ArrowRight aria-hidden="true" />
                </Button>
              )}
            </nav>
          )}
        </>
      ) : (
        <div className="space-y-4 rounded-xl border border-border-subtle p-6 text-center">
          <p className="text-sm text-muted-foreground">
            {ui(
              viewer ? 'profile.purchaseHistoryOwnOnly' : 'profile.purchaseHistorySignIn',
            )}
          </p>
          {!viewer && (
            <Button onClick={() => openLoginDialog()}>{ui('profile.logIn_e225a')}</Button>
          )}
        </div>
      )}
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const ui = useUiTranslation();
  const status = isRouteErrorResponse(error) ? error.status : null;
  const viewer = useRootLoaderData()?.user;
  const revalidator = useRevalidator();
  const message =
    status === 403
      ? 'profile.purchaseHistoryOwnOnly'
      : status === 400
        ? 'profile.purchaseHistoryInvalidPage'
        : 'profile.purchaseHistoryOpenFailed';

  return (
    <section className="mx-auto max-w-3xl space-y-4 py-10 text-center">
      <PurchasesSeo />
      <h1 className="text-lg font-semibold">{ui(message)}</h1>
      {status === 400 ? (
        <Button render={<Link to="." />} nativeButton={false} appearance="outline">
          {ui('profile.purchaseNewest')}
        </Button>
      ) : (
        status !== 403 && (
          <Button
            appearance="outline"
            loading={revalidator.state !== 'idle'}
            onClick={() => void revalidator.revalidate()}
          >
            {ui('profile.tryAgain_0c767')}
          </Button>
        )
      )}
      <Link
        to={viewer ? userProfilePath(viewer.handle) : '..'}
        relative="route"
        className="block text-sm font-medium text-brand"
      >
        {ui('profile.myPage_f5c32')}
      </Link>
    </section>
  );
}
