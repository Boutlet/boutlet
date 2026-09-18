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
import { Button } from '~/components/ui/primitives/button';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { type PublicUserProfile, userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { Route } from './+types/user-blocked-users';

export const loader = (args: Route.LoaderArgs) => userBlockedUsersLoader(args);
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });
export const meta: Route.MetaFunction = () => [{ title: '차단 사용자 관리 | Boutlet' }];

export default function UserBlockedUsersPage({ loaderData }: Route.ComponentProps) {
  const viewer = useRootLoaderData()?.user;
  const { author } = useOutletContext<{ author: PublicUserProfile }>();
  const revalidator = useRevalidator();
  const allowed =
    !!viewer && loaderData.viewerId === viewer.id && author.id === viewer.id;
  return (
    <section className="mx-auto max-w-3xl space-y-5" aria-label="차단 사용자 관리">
      <Link to={userProfilePath(author.handle)} className="block">
        <Button
          type="button"
          size="sm"
          tone="neutral"
          appearance="ghost"
          className="text-sm font-normal text-muted-foreground"
        >
          <ArrowLeft aria-hidden="true" />
          마이페이지
        </Button>
      </Link>
      {allowed ? (
        <BlockedUsersList key={viewer.id} viewerId={viewer.id} />
      ) : (
        <div className="space-y-4 rounded-xl border border-border-subtle p-6 text-center">
          <h2 className="text-lg font-semibold">차단 사용자 관리</h2>
          <p className="text-sm text-muted-foreground">
            {viewer
              ? '본인 마이페이지에서 차단 사용자를 관리할 수 있어요.'
              : '로그인 후 차단 사용자를 관리할 수 있어요.'}
          </p>
          {viewer ? (
            <Button appearance="outline" onClick={() => void revalidator.revalidate()}>
              접근 권한 다시 확인
            </Button>
          ) : (
            <Button onClick={() => openLoginDialog()}>로그인</Button>
          )}
        </div>
      )}
    </section>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const denied = isRouteErrorResponse(error) && error.status === 403;
  const revalidator = useRevalidator();
  return (
    <section className="mx-auto max-w-3xl space-y-4 py-10 text-center">
      <h2 className="text-lg font-semibold">
        {denied
          ? '본인의 차단 목록만 확인할 수 있어요.'
          : '차단 사용자 관리를 열지 못했어요.'}
      </h2>
      {!denied && (
        <Button
          appearance="outline"
          loading={revalidator.state !== 'idle'}
          onClick={() => void revalidator.revalidate()}
        >
          다시 시도
        </Button>
      )}
      <Link to=".." relative="route" className="block text-sm font-medium text-brand">
        포스트로 돌아가기
      </Link>
    </section>
  );
}
