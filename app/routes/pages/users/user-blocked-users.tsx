import { ArrowLeft } from 'lucide-react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  useOutletContext,
  useRevalidator,
} from 'react-router';

import { userBlockedUsersLoader } from '~/.server/controllers/users/user-profile.controller';
import { BlockedUsersList } from '~/components/domain/user/blocked-users-list';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { type PublicUserProfile, userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/user-blocked-users';

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => userBlockedUsersLoader(args);
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });

export default function UserBlockedUsersPage({ loaderData }: Route.ComponentProps) {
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
      aria-label={ui('profile.blockedUsers_ecf44')}
    >
      <PageSeo
        title={ui('profile.blockedUsersBoutlet_f2fee')}
        description={ui('profile.blockedUsers_ecf44')}
        locale={root.lang}
        robots="noindex,nofollow"
      />
      <Link to={userProfilePath(author.handle)} className="block">
        <Button
          type="button"
          size="sm"
          tone="neutral"
          appearance="ghost"
          className="text-sm font-normal text-muted-foreground"
        >
          <ArrowLeft aria-hidden="true" />
          {ui('profile.myPage_f5c32')}
        </Button>
      </Link>
      {allowed ? (
        <BlockedUsersList key={viewer.id} viewerId={viewer.id} />
      ) : (
        <div className="space-y-4 rounded-xl border border-border-subtle p-6 text-center">
          <h2 className="text-lg font-semibold">{ui('profile.blockedUsers_ecf44')}</h2>
          <p className="text-sm text-muted-foreground">
            {viewer
              ? ui('profile.manageBlockedUsersFromYourOwnProfile_25443')
              : ui('profile.logInToManageBlockedUsers_82226')}
          </p>
          {viewer ? (
            <Button appearance="outline" onClick={() => void revalidator.revalidate()}>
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
  const revalidator = useRevalidator();
  return (
    <section className="mx-auto max-w-3xl space-y-4 py-10 text-center">
      <h2 className="text-lg font-semibold">
        {denied
          ? ui('profile.youCanOnlyViewYourOwnBlockedUsers_d6569')
          : ui('profile.weCouldnTOpenYourBlockedUsers_0f4dd')}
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
        {ui('profile.backToPost_c719c')}
      </Link>
    </section>
  );
}
