import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import type { UserAccountPreview } from '~/common/types/data.types';
import { WalletIcon } from '~/components/icons';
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
import { Button } from '~/components/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '~/components/ui/primitives/dialog';
import { Input } from '~/components/ui/primitives/input';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { toast } from '~/components/ui/primitives/toast';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  accountsKey,
  listUserAccounts,
  normalizeUserAccountLabel,
  removeUserAccount,
  setPrimaryUserAccount,
  updateUserAccountLabel,
  type WalletAccountKind,
  WalletAccountsError,
  type WalletAccountsPage,
} from '~/lib/users/user-accounts.api';
import { refreshUserAccounts } from '~/lib/users/user-accounts-cache';

import { ConnectWalletDialog } from './connect-wallet-dialog';
import {
  type WalletAccountAction,
  WalletAccountItem,
  walletAccountName,
} from './wallet-account-item';

type Selection = { action: WalletAccountAction; account: UserAccountPreview };

const walletKindFilters: readonly (WalletAccountKind | null)[] = [
  null,
  'EOA',
  // 'SMART_ACCOUNT', // Keep the smart account tab hidden for now.
];

export function UserWalletsList({
  viewerId,
  kind,
  initialPage,
}: {
  viewerId: string;
  kind: WalletAccountKind | null;
  initialPage: WalletAccountsPage;
}) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const [, setSearchParams] = useSearchParams();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const pending = useRef<AbortController | null>(null);
  const labelInput = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  const [connectOpen, setConnectOpen] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  const query = useInfiniteQuery({
    queryKey: accountsKey(viewerId, kind ?? undefined),
    initialPageParam: null as string | null,
    initialData: { pages: [initialPage], pageParams: [null] },
    queryFn: async ({ pageParam, signal }) => {
      const generation = getListSession(client).generation;
      const page = await listUserAccounts(kind ?? undefined, pageParam, signal);
      const state = getListSession(client);
      if (state.generation !== generation || state.session?.viewerId !== viewerId)
        throw new WalletAccountsError(ui('profile.walletSessionExpired'), 401);
      return page;
    },
    getNextPageParam: (page) => page.cursor ?? undefined,
    staleTime: 0,
    retry: false,
  });
  const sessionError =
    query.error instanceof WalletAccountsError &&
    [401, 403].includes(query.error.status ?? 0);
  const accounts = [
    ...new Map(
      query.data?.pages
        .flatMap((page) => page.items)
        .map((account) => [account.id, account]) ?? [],
    ).values(),
  ];
  const disabled = busy || connectOpen || sessionError;
  const action = selection?.action;
  const selected = selection?.account;
  const name = selected ? walletAccountName(selected) : '';
  const close = () => {
    if (!pending.current) {
      setSelection(null);
      setError(null);
    }
  };
  const finalFocus = () =>
    trigger.current?.isConnected ? trigger.current : heading.current;
  const requestAction = (
    action: WalletAccountAction,
    account: UserAccountPreview,
    target: HTMLButtonElement | null,
  ) => {
    if (disabled || pending.current) return;
    trigger.current = target;
    setLabel(account.label ?? '');
    setError(null);
    setSelection({ action, account });
  };
  const confirm = async () => {
    if (!selected || !action || pending.current || sessionError) return;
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
      setError(ui('profile.walletSessionExpired'));
      return;
    }
    pending.current = controller;
    setBusy(true);
    setError(null);
    try {
      const account =
        action === 'label'
          ? await updateUserAccountLabel(
              selected.id,
              normalizeUserAccountLabel(label),
              controller.signal,
            )
          : action === 'primary'
            ? await setPrimaryUserAccount(selected.id, controller.signal)
            : await removeUserAccount(selected.id, controller.signal);
      if (!current()) return;
      await refreshUserAccounts(client, viewerId, generation, { type: action, account });
      if (!current()) return;
      setSelection(null);
      toast.add({
        title: ui(
          action === 'label'
            ? 'profile.walletLabelSaved'
            : action === 'primary'
              ? 'profile.walletPrimarySaved'
              : 'profile.walletRemoved',
        ),
        tone: 'success',
      });
    } catch (cause) {
      if (current())
        setError(
          cause instanceof Error ? cause.message : ui('profile.walletRequestFailed'),
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      if (pending.current === controller) pending.current = null;
      if (!current() && !controller.signal.aborted) setSelection(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-xl font-semibold focus-visible:outline-focus"
          >
            {ui('profile.walletManagement')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {ui('profile.walletDescription')}
          </p>
        </div>
        <Button disabled={disabled} onClick={() => setConnectOpen(true)}>
          <WalletIcon className="size-4" />
          {ui('profile.walletConnect')}
        </Button>
      </div>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={ui('profile.walletFilterLabel')}
      >
        {walletKindFilters.map((filter) => (
          <Button
            key={filter ?? 'all'}
            appearance={kind === filter ? 'soft' : 'ghost'}
            tone="neutral"
            size="sm"
            aria-pressed={kind === filter}
            disabled={busy || connectOpen}
            onClick={() =>
              setSearchParams((previous) => {
                const next = new URLSearchParams(previous);
                if (filter) next.set('kind', filter);
                else next.delete('kind');
                next.delete('cursor');
                return next;
              })
            }
          >
            {ui(
              filter === 'EOA'
                ? 'profile.walletConnected'
                : filter === 'SMART_ACCOUNT'
                  ? 'profile.walletSmart'
                  : 'profile.walletAll',
            )}
          </Button>
        ))}
      </div>
      {query.isPending && (
        <div
          aria-label={ui('profile.walletLoading')}
          role="status"
          className="space-y-3 rounded-xl border border-border-subtle p-4"
        >
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}
      {query.isError && (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-border-subtle p-4"
        >
          <p className="text-sm text-danger-text">{query.error.message}</p>
          <Button
            appearance="outline"
            loading={query.isFetching}
            disabled={busy}
            onClick={() =>
              void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
            }
          >
            {ui('profile.tryAgain_0c767')}
          </Button>
        </div>
      )}
      {!sessionError && (
        <>
          {accounts.length === 0 && !query.isError && !query.isPending && (
            <p className="rounded-xl border border-border-subtle px-4 py-12 text-center text-sm text-muted-foreground">
              {ui(
                kind === 'EOA'
                  ? 'profile.walletEmptyExternal'
                  : kind === 'SMART_ACCOUNT'
                    ? 'profile.walletEmptySmart'
                    : 'profile.walletEmpty',
              )}
            </p>
          )}
          {accounts.length > 0 && (
            <ul
              aria-label={ui('profile.walletList')}
              className="divide-y divide-border-subtle rounded-xl border border-border-subtle"
            >
              {accounts.map((account) => (
                <WalletAccountItem
                  key={account.id}
                  account={account}
                  disabled={disabled}
                  onAction={requestAction}
                />
              ))}
            </ul>
          )}
          {query.hasNextPage && (
            <div className="text-center">
              <Button
                appearance="outline"
                tone="neutral"
                loading={query.isFetchingNextPage}
                disabled={query.isFetching || disabled}
                onClick={() => void query.fetchNextPage()}
              >
                {ui('profile.showMore_dcd42')}
              </Button>
            </div>
          )}
        </>
      )}
      <Dialog
        open={action === 'label' && !sessionError}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <DialogContent
          size="sm"
          initialFocus={labelInput}
          finalFocus={finalFocus}
          closeButtonProps={{ label: ui('profile.walletCloseLabel'), disabled: busy }}
        >
          <DialogTitle>{ui('profile.walletEditLabel')}</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">
            {selected?.address}
          </DialogDescription>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void confirm();
            }}
          >
            <div className="space-y-2">
              <label htmlFor={labelId} className="text-sm font-medium">
                {ui('profile.walletLabel')}
              </label>
              <Input
                id={labelId}
                ref={labelInput}
                value={label}
                onValueChange={setLabel}
                maxLength={100}
                disabled={busy}
              />
              <p className="text-xs text-muted-foreground">
                {ui('profile.walletLabelHint')}
              </p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger-text">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                appearance="outline"
                tone="neutral"
                disabled={busy}
                onClick={close}
              >
                {ui('profile.cancel_19b2d')}
              </Button>
              <Button
                type="submit"
                loading={busy}
                disabled={busy || label.trim() === (selected?.label ?? '')}
              >
                {ui('profile.save_1f171')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!selected && action !== 'label' && !sessionError}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <AlertDialogContent
          size="sm"
          tone={action === 'remove' ? 'danger' : 'neutral'}
          initialFocus={cancel}
          finalFocus={finalFocus}
        >
          <AlertDialogHeader>
            <AlertDialogIcon>
              <WalletIcon />
            </AlertDialogIcon>
            <AlertDialogHeading>
              <AlertDialogTitle>
                {ui(
                  action === 'remove'
                    ? 'profile.walletRemoveTitle'
                    : 'profile.walletPrimaryTitle',
                  { name },
                )}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {ui(
                  action === 'remove'
                    ? 'profile.walletRemoveDescription'
                    : 'profile.walletPrimaryDescription',
                )}
              </AlertDialogDescription>
            </AlertDialogHeading>
          </AlertDialogHeader>
          <p className="mt-4 font-mono text-xs break-all text-muted-foreground">
            {selected?.address}
          </p>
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
              onClick={close}
            >
              {ui('profile.cancel_19b2d')}
            </Button>
            <Button
              tone={action === 'remove' ? 'danger' : 'brand'}
              loading={busy}
              disabled={busy}
              onClick={() => void confirm()}
            >
              {ui(
                action === 'remove' ? 'profile.walletRemove' : 'profile.walletSetPrimary',
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ConnectWalletDialog
        userId={viewerId}
        open={connectOpen && !sessionError}
        onOpenChange={setConnectOpen}
        onConnected={async () => {
          const generation = getListSession(client).generation;
          await refreshUserAccounts(client, viewerId, generation);
        }}
      />
    </>
  );
}
