import { useEffect, useState } from 'react';
import {
  type HeadersFunction,
  isRouteErrorResponse,
  Link,
  Outlet,
  useMatches,
} from 'react-router';

import { userProfileLoader } from '~/.server/controllers/users/user-profile.controller';
import { useNativeShell } from '~/components/domain/native-shell-provider';
import { DeleteAccountDialog } from '~/components/domain/user/delete-account-dialog';
import { EditProfileDialog } from '~/components/domain/user/edit-profile-dialog';
import { UserProfileHeader } from '~/components/domain/user/user-profile-header';
import { UserProfileMoreMenu } from '~/components/domain/user/user-profile-more-menu';
import { PageSeo, pageSeoRouteHandle } from '~/components/page-seo';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { NATIVE_PROFILE_ACTION } from '~/lib/native/native-shell';
import { buildProfileSeoData } from '~/lib/seo/profile-seo';
import { userProfilePath } from '~/lib/users/user-profile.types';

import type { Route } from './+types/user-profile-layout';

export const meta: Route.MetaFunction = () => [];

export const handle = pageSeoRouteHandle;
export const loader = (args: Route.LoaderArgs) => userProfileLoader(args);
export const headers: HeadersFunction = () => ({ 'Cache-Control': 'private, no-store' });

export default function UserProfileLayout({ loaderData }: Route.ComponentProps) {
  const isProfilePage = useMatches().at(-1)?.id === 'routes/pages/users/user-posts';
  const { author } = loaderData;
  const root = useRootLoaderData();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const shell = useNativeShell();
  const own = root?.user?.id === author.id;
  const scope = `${author.id}:${author.handle}:${root?.user?.id ?? ''}:${shell.available}`;
  const [dialogScope, setDialogScope] = useState(scope);
  // Discard dialogs before a different account/profile can render them.
  if (dialogScope !== scope) {
    setDialogScope(scope);
    setEditOpen(false);
    setDeleteOpen(false);
  }
  useEffect(() => {
    if (!own || !shell.available) return;
    const action = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail?.handle !== author.handle)
        return;
      if (event.detail.id === 'profile-edit') setEditOpen(true);
      if (event.detail.id === 'account-delete') setDeleteOpen(true);
    };
    window.addEventListener(NATIVE_PROFILE_ACTION, action);
    return () => window.removeEventListener(NATIVE_PROFILE_ACTION, action);
  }, [own, author.id, author.handle, root?.user?.id, shell.available]);
  const seo = buildProfileSeoData(author, root.lang);
  return (
    <div className="mx-auto w-full space-y-6">
      {isProfilePage && (
        <PageSeo
          title={seo.title}
          description={seo.description}
          locale={seo.locale}
          canonicalUrl={seo.canonicalUrl}
        />
      )}
      <div className="-mx-4 border-b border-border-subtle px-4 pb-6 t:-mx-6 t:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <UserProfileHeader
            profile={author}
            onEdit={own ? () => setEditOpen(true) : undefined}
            walletManagementHref={
              own && !shell.available
                ? `${userProfilePath(author.handle)}/accounts`
                : undefined
            }
            moreMenu={
              own && root?.user && !shell.available ? (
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
      {own && root?.user && shell.available && (
        <DeleteAccountDialog
          key={`${root.user.id}:${root.user.handle}`}
          user={root.user}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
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
