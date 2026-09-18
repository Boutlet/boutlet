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
          '로그인 정보가 변경되었어요. 다시 로그인해주세요.',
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
      setError('로그인 정보가 변경되었어요. 페이지를 새로고침해주세요.');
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
      setNotice(`@${selected.handle}님의 차단을 해제했어요.`);
    } catch (cause) {
      if (current())
        setError(
          cause instanceof Error
            ? cause.message
            : '차단을 해제하지 못했어요. 다시 시도해주세요.',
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
          차단 사용자 관리
        </h2>
        <p className="text-sm text-muted-foreground">
          차단한 사용자를 확인하고 차단을 해제할 수 있어요. 해제하면 해당 사용자의
          포스트가 피드에 다시 표시될 수 있어요.
        </p>
      </div>
      <p role="status" className={notice ? 'text-sm text-brand' : 'sr-only'}>
        {notice}
      </p>
      {query.isPending && (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">
          차단한 사용자를 불러오는 중…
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
              로그인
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
              다시 시도
            </Button>
          )}
        </div>
      )}
      {!sessionError && (
        <>
          {query.isSuccess && users.length === 0 && !query.hasNextPage && (
            <p className="rounded-xl border border-border-subtle py-12 text-center text-sm text-muted-foreground">
              차단한 사용자가 없어요.
            </p>
          )}
          {users.length > 0 && (
            <ul
              aria-label="차단한 사용자 목록"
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
                      aria-label={`@${user.handle} 차단 해제`}
                      onClick={(event) => {
                        trigger.current = event.currentTarget;
                        setSelected(user);
                        setError(null);
                        setNotice('');
                        setOpen(true);
                      }}
                    >
                      차단 해제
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
                더 보기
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
                @{selected?.handle}님의 차단을 해제할까요?
              </AlertDialogTitle>
              <AlertDialogDescription>
                해제하면 이 사용자의 포스트가 피드에 다시 표시될 수 있어요.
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
              취소
            </Button>
            <Button loading={busy} disabled={busy} onClick={() => void confirm()}>
              차단 해제
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
