import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useRevalidator } from 'react-router';
import { useConfig } from 'wagmi';

import { toast } from '~/components/ui/primitives/toast';
import { accountsChallenge, accountsVerify } from '~/lib/api/accounts/accounts.api';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import { createWalletLinkController } from '~/lib/web3/wallet-link-controller';
import { createWalletLinkWagmiAdapter } from '~/lib/web3/wallet-link-wagmi';

import useRootLoaderData from '../use-root-loader-data';
import type { LinkedAccount, WalletLinkErrorCode } from './types/link-wallet.types';
import { WalletLinkError } from './types/link-wallet.types';
import { useExternalWallet } from './use-external-wallet';

export const useLinkWallet = ({
  userId,
  revalidateOnSuccess = true,
}: { userId?: string; revalidateOnSuccess?: boolean } = {}) => {
  const ui = useUiTranslation();
  const config = useConfig();
  const externalWallet = useExternalWallet();
  const client = useQueryClient();
  const viewerId = useRootLoaderData()?.user?.id;
  const revalidator = useRevalidator();
  const pending = useRef<Promise<LinkedAccount> | null>(null);
  const notification = useRef<string | null>(null);
  const controller = useMemo(
    () =>
      createWalletLinkController({
        ...createWalletLinkWagmiAdapter(config, externalWallet),
        expectedUserId: userId,
        getSession: () => {
          const session = getListSession(client);
          return {
            userId: session.session?.viewerId ?? null,
            generation: session.generation,
          };
        },
        challenge: accountsChallenge,
        verify: accountsVerify,
        message: (code: WalletLinkErrorCode) => {
          switch (code) {
            case 'ACCOUNT_MISMATCH':
              return ui('wallet.connectionChanged');
            case 'SESSION_CHANGED':
              return ui('wallet.sessionChanged');
            case 'REQUEST_PENDING':
              return ui('wallet.requestPending');
            case 'REJECTED':
            case 'CANCELLED':
              return ui('wallet.legacyWalletLinkCancelled');
            case 'ADDRESS_ALREADY_LINKED':
              return ui('wallet.addressAlreadyLinked');
            case 'INVALID_CHALLENGE':
            case 'CHALLENGE_FAILED':
              return ui('wallet.weCouldnTCreateAVerificationChallenge_84683');
            case 'VERIFY_FAILED':
              return ui('wallet.weCouldnTVerifyYourWallet_02623');
            case 'SIGN_FAILED':
              return ui('wallet.linkSignatureFailed');
            default:
              return ui('wallet.installWallet');
          }
        },
      }),
    [client, config, externalWallet, ui, userId],
  );
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );
  const reset = useCallback(() => {
    controller.cancel();
    if (notification.current) toast.close(notification.current);
    notification.current = null;
  }, [controller]);
  useEffect(() => () => reset(), [reset]);
  useEffect(() => {
    controller.checkCurrent();
    if (!viewerId || (userId && viewerId !== userId)) reset();
  }, [controller, reset, userId, viewerId]);

  useEffect(() => {
    // Selection and signing have their own dialogs. A persistent toast obscures
    // their actions on mobile; only show progress once server verification starts.
    if (state.step === 'verifying' && state.isPending && !notification.current) {
      notification.current = toast.add({ title: ui('wallet.verifying'), timeout: 0 });
    } else if (state.step !== 'verifying' && notification.current) {
      toast.close(notification.current);
      notification.current = null;
    }
  }, [state.isPending, state.step, ui]);

  const linkWallet = useCallback((): Promise<LinkedAccount> => {
    if (pending.current) return pending.current;
    const started = getListSession(client);
    const task = controller
      .link()
      .then((account) => {
        const current = getListSession(client);
        if (
          controller.getSnapshot().linkedAccount !== account ||
          current.generation !== started.generation ||
          current.session?.viewerId !== started.session?.viewerId
        )
          throw new WalletLinkError('CANCELLED', ui('wallet.legacyWalletLinkCancelled'));
        if (notification.current) toast.close(notification.current);
        notification.current = null;
        toast.add({ title: ui('wallet.legacyWalletLinked'), tone: 'success' });
        if (revalidateOnSuccess) void revalidator.revalidate();
        return account;
      })
      .catch((cause: unknown) => {
        if (notification.current) toast.close(notification.current);
        notification.current = null;
        if (!(cause instanceof WalletLinkError && cause.code === 'CANCELLED')) {
          toast.add({
            title:
              cause instanceof WalletLinkError
                ? cause.message
                : ui('wallet.legacyWalletLinkFailed'),
            tone: 'danger',
          });
        }
        throw cause;
      })
      .finally(() => {
        if (pending.current === task) pending.current = null;
      });
    pending.current = task;
    return task;
  }, [client, controller, revalidateOnSuccess, revalidator, ui]);

  const cancel = useCallback(() => {
    if (
      controller.getSnapshot().step === 'verifying' &&
      controller.getSnapshot().isPending
    )
      return false;
    reset();
    return true;
  }, [controller, reset]);
  return { linkWallet, ...state, reset, cancel };
};
