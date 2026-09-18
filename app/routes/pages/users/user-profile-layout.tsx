import { useState } from 'react';
import { type HeadersFunction, isRouteErrorResponse, Link, Outlet } from 'react-router';

import { userProfileLoader } from '~/.server/controllers/users/user-profile.controller';
import { EditProfileDialog } from '~/components/domain/user/edit-profile-dialog';
import { UserProfileHeader } from '~/components/domain/user/user-profile-header';
import { UserProfileMoreMenu } from '~/components/domain/user/user-profile-more-menu';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import type { Route } from './+types/user-profile-layout';

export const loader = (args: Route.LoaderArgs) => userProfileLoader(args);
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });
export const meta: Route.MetaFunction = ({ loaderData }) => [
  {
    title: loaderData?.author
      ? `${loaderData.author.displayName} (@${loaderData.author.handle}) | Boutlet`
      : '사용자를 찾을 수 없어요 | Boutlet',
  },
];

export default function UserProfileLayout({ loaderData }: Route.ComponentProps) {
  const { author } = loaderData;
  const root = useRootLoaderData();
  const [editOpen, setEditOpen] = useState(false);
  const own = root?.user?.id === author.id;
  return (
    <div className="mx-auto w-full space-y-6">
      <div className="-mx-4 border-b border-border-subtle px-4 pb-6 t:-mx-6 t:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <UserProfileHeader
            profile={author}
            onEdit={own ? () => setEditOpen(true) : undefined}
            moreMenu={
              own && root?.user ? (
                <UserProfileMoreMenu
                  key={`${root.user.id}:${root.user.handle}`}
                  user={root.user}
                />
              ) : undefined
            }
          />
        </div>
      </div>
      <Outlet context={{ author }} />
      {own && (
        <EditProfileDialog
          key={`${author.id}:${editOpen}`}
          profile={author}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing ? '사용자를 찾을 수 없어요.' : '프로필을 불러오지 못했어요.'}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing ? '주소를 확인해주세요.' : '잠시 후 다시 시도해주세요.'}
      </p>
      <Link to="/" className="inline-block text-sm font-medium text-brand">
        홈으로 이동
      </Link>
    </section>
  );
}
