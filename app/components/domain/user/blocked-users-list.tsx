import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { UserBlockIcon } from '~/components/icons';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  AlertDialogTitle,
} from '~/components/ui/primitives/alert-dialog';
import { Avatar, AvatarBlurhash } from '~/components/ui/primitives/avatar';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  type BlockedUser,
  BlockedUsersError,
  blockedUsersKey,
  listBlockedUsers,
  unblockUser,
} from '~/lib/users/blocked-users.api';
import { updateBlockedUsersCache } from '~/lib/users/blocked-users-cache';
import { userProfilePath } from '~/lib/users/user-profile.types';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

export function BlockedUsersList({ viewerId }: { viewerId: string }) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<BlockedUser | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => () => pending.current?.abort(), []);

  const query = useInfiniteQuery({
    queryKey: blockedUsersKey(viewerId),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const generation = getListSession(client).generation;
      const page = await listBlockedUsers(viewerId, pageParam, signal);
      const state = getListSession(client);
      if (state.generation !== generation || state.session?.viewerId !== viewerId)
        throw new BlockedUsersError(
          ui('profile.yourLoginHasChangedPleaseLogInAgain_3a45d'),
          401,
        );
      return page;
    },
    getNextPageParam: (last) => last.cursor ?? undefined,
    retry: false,
    staleTime: 0,
  });
  const sessionError =
    query.error instanceof BlockedUsersError &&
    [401, 403].includes(query.error.status ?? 0);
  const users = [
    ...new Map(
      query.data?.pages.flatMap((page) => page.items).map((user) => [user.id, user]) ??
        [],
    ).values(),
  ];

  const changeOpen = (next: boolean) => {
    if (pending.current) return;
    setOpen(next);
    setError(null);
  };
  const confirm = async () => {
    if (!open || !selected || pending.current || sessionError) return;
    const generation = getListSession(client).generation;
    const controller = new AbortController();
    const current = () => {
      const state = getListSession(client);
      return (
        !controller.signal.aborted &&
        state.generation === generation &&
        state.session?.viewerId === viewerId
      );
    };
    if (!current()) {
      setError(ui('profile.yourLoginHasChangedPleaseRefreshThePage_415e2'));
      return;
    }
    pending.current = controller;
    setBusy(true);
    setError(null);
    try {
      await unblockUser(selected.id, controller.signal);
      if (!current()) return;
      await updateBlockedUsersCache(client, viewerId, generation, selected.id);
      if (!current()) return;
      setOpen(false);
      setNotice(ui('profile.valueUnblocked_69457', { p0: selected.handle }));
    } catch (cause) {
      if (current())
        setError(
          cause instanceof Error
            ? cause.message
            : ui('profile.weCouldnTUnblockThisUserPleaseTryAgain_267df'),
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (pending.current === controller) pending.current = null;
      if (!current() && !controller.signal.aborted) {
        setOpen(false);
        void client.invalidateQueries({ queryKey: blockedUsersKey(viewerId) });
      }
    }
  };

  return (
    <>
      <div className="space-y-2">
        <h2
          ref={heading}
          tabIndex={-1}
          className="text-xl font-semibold focus-visible:outline-focus"
        >
          {ui('profile.blockedUsers_ecf44')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {ui('profile.manageThePeopleYouVeBlockedTheirPostsMayAppear_dc663')}
        </p>
      </div>
      <p role="status" className={notice ? 'text-sm text-brand' : 'sr-only'}>
        {notice}
      </p>
      {query.isPending && (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">
          {ui('profile.loadingBlockedUsers_319cd')}
        </p>
      )}
      {query.isError && (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-border-subtle p-5"
        >
          <p className="text-sm">{query.error.message}</p>
          {sessionError ? (
            <Button appearance="outline" onClick={() => openLoginDialog()}>
              {ui('profile.logIn_e225a')}
            </Button>
          ) : (
            <Button
              appearance="outline"
              disabled={query.isFetching || busy}
              onClick={() =>
                void (query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch())
              }
            >
              {ui('profile.tryAgain_0c767')}
            </Button>
          )}
        </div>
      )}
      {!sessionError && (
        <>
          {query.isSuccess && users.length === 0 && !query.hasNextPage && (
            <p className="rounded-xl border border-border-subtle py-12 text-center text-sm text-muted-foreground">
              {ui('profile.youHavenTBlockedAnyone_33882')}
            </p>
          )}
          {users.length > 0 && (
            <ul
              aria-label={ui('profile.blockedUsersList_adfaf')}
              className="divide-y divide-border-subtle rounded-xl border border-border-subtle"
            >
              {users.map((user) => {
                const avatar = user.currentAvatar?.renderCache;
                return (
                  <li key={user.id} className="flex items-center gap-3 p-4">
                    <Link
                      to={userProfilePath(user.handle)}
                      className="flex min-w-0 flex-1 items-center gap-3"
                    >
                      <Avatar
                        size="lg"
                        src={
                          avatar?.derivatives?.md?.url ||
                          avatar?.original?.url ||
                          undefined
                        }
                        alt=""
                        aria-hidden="true"
                        fallback={
                          avatar?.original?.blurhash ? (
                            <AvatarBlurhash hash={avatar.original.blurhash} />
                          ) : (
                            user.displayName.slice(0, 1)
                          )
                        }
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {user.displayName}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          @{user.handle}
                        </span>
                      </span>
                    </Link>
                    <Button
                      appearance="outline"
                      tone="neutral"
                      size="sm"
                      className="shrink-0"
                      disabled={busy}
                      aria-label={ui('profile.unblockValue_2342a', { p0: user.handle })}
                      onClick={(event) => {
                        trigger.current = event.currentTarget;
                        setSelected(user);
                        setError(null);
                        setNotice('');
                        setOpen(true);
                      }}
                    >
                      {ui('profile.unblock_b80f6')}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {query.hasNextPage && (
            <div className="text-center">
              <Button
                appearance="outline"
                tone="neutral"
                disabled={query.isFetching || busy}
                loading={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {ui('profile.showMore_dcd42')}
              </Button>
            </div>
          )}
        </>
      )}
      <AlertDialog open={open && !sessionError} onOpenChange={changeOpen}>
        <AlertDialogContent
          tone="neutral"
          size="sm"
          initialFocus={cancel}
          finalFocus={() =>
            trigger.current?.isConnected ? trigger.current : heading.current
          }
        >
          <AlertDialogHeader>
            <AlertDialogIcon>
              <UserBlockIcon />
            </AlertDialogIcon>
            <AlertDialogHeading>
              <AlertDialogTitle>
                {ui('profile.unblockUser', { handle: selected?.handle })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {ui('profile.theirPostsMayAppearInYourFeedAgain_e4ce1')}
              </AlertDialogDescription>
            </AlertDialogHeading>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="mt-4 text-sm text-danger-text">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              ref={cancel}
              appearance="outline"
              tone="neutral"
              disabled={busy}
              onClick={() => changeOpen(false)}
            >
              {ui('profile.cancel_19b2d')}
            </Button>
            <Button loading={busy} disabled={busy} onClick={() => void confirm()}>
              {ui('profile.unblock_b80f6')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
