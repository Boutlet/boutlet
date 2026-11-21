import { ArrowLeft } from 'lucide-react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useOutletContext,
  useRevalidator,
} from 'react-router';

import { userAccountsLoader } from '~/.server/controllers/users/user-accounts.controller';
import { UserCurationPositions } from '~/components/domain/user/wallets/user-curation-positions';
import { UserWalletsList } from '~/components/domain/user/wallets/user-wallets-list';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';
import { type PublicUserProfile, userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/user-accounts';

export const meta: Route.MetaFunction = () => [];
export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => userAccountsLoader(args);
export const headers: HeadersFunction = () => ({
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
});

export default function UserAccountsPage({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const root = useRootLoaderData();
  const viewer = root?.user;
  const { author } = useOutletContext<{ author: PublicUserProfile }>();
  const revalidator = useRevalidator();
  const allowed =
    !!viewer && loaderData.viewerId === viewer.id && author.id === viewer.id;
  return (
    <section
      className="mx-auto max-w-3xl space-y-5"
      aria-label={ui('profile.walletManagement')}
    >
      <PageSeo
        title={ui('profile.walletPageTitle')}
        description={ui('profile.walletDescription')}
        locale={root.lang}
        robots="noindex,nofollow"
      />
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
      {allowed ? (
        <>
          <UserWalletsList
            key={`${viewer.id}:${loaderData.kind ?? 'all'}`}
            viewerId={viewer.id}
            kind={loaderData.kind}
            initialPage={loaderData.accounts}
          />
          <UserCurationPositions key={viewer.id} viewerId={viewer.id} />
        </>
      ) : (
        <div className="space-y-4 rounded-xl border border-border-subtle p-6 text-center">
          <h2 className="text-lg font-semibold">{ui('profile.walletManagement')}</h2>
          <p className="text-sm text-muted-foreground">
            {ui(viewer ? 'profile.walletOwnOnly' : 'profile.walletSignIn')}
          </p>
          {viewer ? (
            <Button
              appearance="outline"
              loading={revalidator.state !== 'idle'}
              onClick={() => void revalidator.revalidate()}
            >
              {ui('profile.checkAccessAgain_61e33')}
            </Button>
          ) : (
            <Button onClick={() => openLoginDialog()}>{ui('profile.logIn_e225a')}</Button>
          )}
        </div>
      )}
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const ui = useUiTranslation();
  const denied = isRouteErrorResponse(error) && error.status === 403;
  const language = useUiLanguage();
  const revalidator = useRevalidator();
  return (
    <section className="mx-auto max-w-3xl space-y-4 py-10 text-center">
      <PageSeo
        title={ui('profile.walletPageTitle')}
        description={ui('profile.walletDescription')}
        locale={language}
        robots="noindex,nofollow"
      />
      <h2 className="text-lg font-semibold">
        {ui(denied ? 'profile.walletAccessDenied' : 'profile.walletOpenFailed')}
      </h2>
      {!denied && (
        <Button
          appearance="outline"
          loading={revalidator.state !== 'idle'}
          onClick={() => void revalidator.revalidate()}
        >
          {ui('profile.tryAgain_0c767')}
        </Button>
      )}
      <Link to=".." relative="route" className="block text-sm font-medium text-brand">
        {ui('profile.myPage_f5c32')}
      </Link>
    </section>
  );
}
