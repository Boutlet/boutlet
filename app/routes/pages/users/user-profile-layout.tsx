import { useState } from 'react';
import { type HeadersFunction, isRouteErrorResponse, Link, Outlet } from 'react-router';

import { userProfileLoader } from '~/.server/controllers/users/user-profile.controller';
import { EditProfileDialog } from '~/components/domain/user/edit-profile-dialog';
import { UserProfileHeader } from '~/components/domain/user/user-profile-header';
import { UserProfileMoreMenu } from '~/components/domain/user/user-profile-more-menu';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uiLanguage, useUiTranslation } from '~/lib/i18n';

import type { Route } from './+types/user-profile-layout';

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => userProfileLoader(args);
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });

export default function UserProfileLayout({ loaderData }: Route.ComponentProps) {
  const ui = useUiTranslation();
  const { author } = loaderData;
  const root = useRootLoaderData();
  const [editOpen, setEditOpen] = useState(false);
  const own = root?.user?.id === author.id;
  const seoProfile =
    uiLanguage(root.lang) === 'en'
      ? `${author.displayName} (@${author.handle})`
      : author.displayName;
  return (
    <div className="mx-auto w-full space-y-6">
      <PageSeo
        title={`${author.displayName} (@${author.handle}) | Boutlet`}
        description={
          author.bio || ui('profile.profileDescription', { profile: seoProfile })
        }
        locale={root.lang}
        canonicalUrl={`https://www.boutlet.io/${encodeURIComponent(author.handle)}`}
      />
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
  const ui = useUiTranslation();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section className="mx-auto space-y-4 py-16 text-center">
      <h1 className="text-xl font-semibold">
        {missing
          ? ui('profile.weCouldnTFindThisUser_48510')
          : ui('profile.weCouldnTLoadThisProfile_27b5c')}
      </h1>
      <p className="text-sm text-muted-foreground">
        {missing
          ? ui('profile.pleaseCheckTheAddress_9a7a9')
          : ui('profile.pleaseTryAgainShortly_64726')}
      </p>
      <Link to="/" className="inline-block text-sm font-medium text-brand">
        {ui('profile.goHome_189b8')}
      </Link>
    </section>
  );
}
