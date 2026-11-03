import { useQueryClient } from '@tanstack/react-query';
import { x402Client } from '@x402/core/client';
import {
  decodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
} from '@x402/core/http';
import type { PaymentRequirements } from '@x402/core/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { http } from 'viem';
import { useConnection, useSwitchChain } from 'wagmi';

import type { HandledError } from '~/common/types/common.types';
import { usePaywallReaderCopy } from '~/components/domain/post/paywall/paywall-reader-copy';
import { useToast } from '~/components/ui/primitives/toast';
import type { LockedPaywallOption } from '~/lib/api/posts/types/post.types';
import { safeFetch, withTimeoutSignal } from '~/lib/fetch';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import { wagmiConfig } from '~/lib/web3/wagmi';

import type { ProtectedPaywallContentResponse } from './types/protected.types';
import type { X402PaymentStatus } from './types/x402.types';
import { useExternalWallet } from './use-external-wallet';
import { BoutletExactEvmScheme } from './utils/boutlet-exact-evm-scheme';
import { buildX402EvmSigner } from './utils/build-x402-signer';
import { getChainByEip155 } from './utils/network-utils';
import {
  createPaywallPaymentCoordinator,
  isWalletRequestCancelled,
  PaywallAccountChangedError,
  PaywallPaymentPendingError,
  PaywallPaymentRejectedError,
  requirePaywallContent,
  runPaywallPayment,
} from './utils/paywall-payment';
import {
  assertOperationWallet,
  getOperationWalletClient,
  type OperationWallet,
  requestOperationWallet,
} from './utils/wallet-operation';

export {
  isWalletRequestCancelled,
  PaywallAccountChangedError,
  PaywallContentError,
  PaywallPaymentPendingError,
  PaywallPaymentRejectedError,
} from './utils/paywall-payment';

const coordinators = new WeakMap<
  object,
  ReturnType<typeof createPaywallPaymentCoordinator>
>();

function getCoordinator(client: object) {
  let coordinator = coordinators.get(client);
  if (!coordinator) {
    coordinator = createPaywallPaymentCoordinator();
    coordinators.set(client, coordinator);
  }
  return coordinator;
}

type PaywallTarget = { postId: string; key: string };
type PaymentArgs = PaywallTarget & { option: LockedPaywallOption };

export const useX402BoutletPayment = ({
  viewerId,
}: { viewerId?: string | null } = {}) => {
  const ui = useUiTranslation();
  const copy = usePaywallReaderCopy();
  const client = useQueryClient();
  const viewer = useRef(viewerId);
  viewer.current = viewerId;
  const connection = useConnection();
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const toast = useToast();
  const [status, setStatus] = useState<X402PaymentStatus>('idle');
  const [fetchCount, setFetchCount] = useState(0);

  useEffect(() => {
    if (
      status === 'disconnected' &&
      (connection.status === 'connected' || connection.status === 'reconnecting') &&
      connection.address
    ) {
      setStatus('idle');
    }
  }, [status, connection.status, connection.address]);

  const captureSession = useCallback(() => {
    const account = viewer.current;
    const generation = getListSession(client).generation;
    const assertCurrent = () => {
      const current = getListSession(client);
      if (
        !account ||
        viewer.current !== account ||
        generation !== current.generation ||
        (current.session && current.session.viewerId !== account)
      ) {
        throw new PaywallAccountChangedError(ui('wallet.paywallAccountChanged'));
      }
    };
    assertCurrent();
    return { account, generation, assertCurrent };
  }, [client, ui]);

  // WalletConnect and injected wallets both sign through the selected connector.
  // Recheck the application account as well as the wallet before every prompt.
  const createX402Client = useCallback(
    async (
      requirement: PaymentRequirements,
      wallet: OperationWallet,
      assertCurrent: () => void,
    ) => {
      const chain = getChainByEip155(requirement.network);
      const walletClient = await getOperationWalletClient(wagmiConfig, wallet, chain.id);
      assertCurrent();
      const evmSigner = buildX402EvmSigner(walletClient, wallet.address, {
        assertCurrent: () => {
          assertCurrent();
          assertOperationWallet(wagmiConfig, wallet, chain.id);
        },
        request: (request) => {
          assertCurrent();
          return requestOperationWallet(
            wagmiConfig,
            wallet,
            beginWalletRequest,
            request,
            chain.id,
          );
        },
      });
      // The SDK defaults to known assets with a $1 cap. Boutlet may use a
      // custom token (e.g. GIWA tUSDC), so authorize only the requirement already
      // matched to the user's selected asset, amount and recipient below.
      // An exact atomic cap also preserves confirmed prices above the SDK default.
      return new x402Client()
        .register(
          requirement.network,
          new BoutletExactEvmScheme(evmSigner, chain, http()),
        )
        .setSpendControls({
          allowedAssets: [
            {
              network: requirement.network,
              asset: requirement.asset,
              maxAmountPerPayment: requirement.amount,
            },
          ],
        });
    },
    [beginWalletRequest],
  );

  const fetchProtectedPaywallContent = useCallback(
    async ({
      postId,
      key,
      signature,
      accessOnly = false,
    }: PaywallTarget & { signature?: string; accessOnly?: boolean }) => {
      setFetchCount((count) => count + 1);
      // Signed settlement can wait for the chain receipt. Its budget exceeds
      // the server's verify + settle limits; access checks never need that wait.
      const timeout = withTimeoutSignal(
        signature ? 240_000 : accessOnly ? 10_000 : 15_000,
      );
      try {
        return await safeFetch<ProtectedPaywallContentResponse, HandledError>(
          `/api/posts/${encodeURIComponent(postId)}/paywalls/${encodeURIComponent(key)}${accessOnly ? '?accessOnly=true' : ''}`,
          {
            method: 'GET',
            cache: 'no-store',
            signal: timeout.signal,
            headers: {
              'Content-Type': 'application/json',
              ...(signature && { 'PAYMENT-SIGNATURE': signature }),
            },
          },
        );
      } finally {
        timeout.cancel();
        setFetchCount((count) => count - 1);
      }
    },
    [],
  );

  /** Access-only recovery: never opens a wallet or signs another payment. */
  const reloadPaywallContent = useCallback(
    async (target: PaywallTarget) => {
      const { account, assertCurrent } = captureSession();
      const result = await fetchProtectedPaywallContent({ ...target, accessOnly: true });
      assertCurrent();
      const content = requirePaywallContent(
        result,
        target,
        ui('wallet.paywallAccessUnavailable'),
      );
      getCoordinator(client).confirmAccess(
        JSON.stringify([account, target.postId, target.key]),
      );
      return content;
    },
    [captureSession, client, fetchProtectedPaywallContent, ui],
  );

  const ensureWalletConnected = useCallback(async (): Promise<OperationWallet> => {
    try {
      setStatus('connecting');
      return await ensureConnection();
    } catch (error) {
      setStatus('disconnected');
      if (error instanceof Error) throw error;
      throw new Error(ui('wallet.connectFailed'));
    } finally {
      setStatus('idle');
    }
  }, [ensureConnection, ui]);

  // Kept for standalone callers; the purchase flow owns its one progressing toast.
  const connectWallet = useCallback((): Promise<boolean> => {
    const task = ensureWalletConnected().then(() => true);
    if (
      (connection.status !== 'connected' && connection.status !== 'reconnecting') ||
      !connection.address
    ) {
      return toast.promise(task, {
        loading: ui('wallet.legacyConnectingWallet'),
        success: ui('wallet.legacyWalletConnected'),
        error: (error) =>
          ui(
            isWalletRequestCancelled(error)
              ? 'wallet.legacyWalletConnectionCancelled'
              : 'wallet.legacyFailedToConnectWallet',
          ),
      });
    }
    return task;
  }, [ensureWalletConnected, connection, toast, ui]);

  const paymentPaywallContent = useCallback(
    (args: PaymentArgs): Promise<ProtectedPaywallContentResponse> => {
      const { account, generation, assertCurrent } = captureSession();
      const coordinator = getCoordinator(client);
      const operationKey = JSON.stringify([account, generation, args.postId, args.key]);
      const confirmationKey = JSON.stringify([account, args.postId, args.key]);
      return coordinator.run(
        operationKey,
        async (publishStatus) => {
          const toastId = toast.add({
            title: ui('wallet.paywallCheckingAccess'),
            type: 'loading',
            timeout: 0,
          });
          const onStatus = (next: X402PaymentStatus) => {
            publishStatus(next);
            toast.update(toastId, {
              title: ui(
                next === 'connecting'
                  ? 'wallet.legacyConnectingWallet'
                  : next === 'signing'
                    ? 'wallet.paywallAwaitingSignature'
                    : next === 'settle'
                      ? 'wallet.paywallConfirmingPayment'
                      : 'wallet.paywallCheckingAccess',
              ),
              type: 'loading',
              timeout: 0,
            });
          };
          try {
            const result = await runPaywallPayment({
              target: args,
              request: (signature) =>
                fetchProtectedPaywallContent({ ...args, signature }),
              checkAccess: () =>
                fetchProtectedPaywallContent({ ...args, accessOnly: true }),
              assertCurrent,
              onStatus,
              unavailableMessage: ui('wallet.paywallAccessUnavailable'),
              pendingMessage: ui('wallet.paywallPaymentUnconfirmed'),
              allowPayment: !coordinator.needsConfirmation(confirmationKey),
              onSettlementRequested: () => coordinator.markUnconfirmed(confirmationKey),
              onSettlementRejected: () => coordinator.confirmNotSettled(confirmationKey),
              sign: async (required) => {
                const header = required.headers?.get('PAYMENT-REQUIRED');
                if (!header) throw new Error(ui('wallet.paymentDetailsUnavailable'));
                const paymentRequired = decodePaymentRequiredHeader(header);
                const requirements: PaymentRequirements[] = Array.isArray(
                  paymentRequired.accepts,
                )
                  ? paymentRequired.accepts
                  : [paymentRequired.accepts];
                const { option } = args;
                const matched =
                  option.isActive &&
                  option.tokenAddress &&
                  requirements.find(
                    (requirement) =>
                      requirement?.scheme === 'boutlet-exact' &&
                      requirement.network === option.caip &&
                      requirement.asset?.toLowerCase() ===
                        option.tokenAddress?.toLowerCase() &&
                      requirement.amount === option.priceAtomic &&
                      (requirement.extra?.routerVersion ?? 1) ===
                        (option.routerVersion ?? 1) &&
                      requirement.payTo?.toLowerCase() === option.payTo?.toLowerCase(),
                  );
                if (!matched) throw new Error(ui('wallet.paymentOptionUnavailable'));

                assertCurrent();
                onStatus('connecting');
                const wallet = await ensureConnection();
                assertCurrent();
                const chain = getChainByEip155(matched.network);
                assertOperationWallet(wagmiConfig, wallet);
                if ((await wallet.connector.getChainId()) !== chain.id) {
                  assertCurrent();
                  await requestOperationWallet(
                    wagmiConfig,
                    wallet,
                    beginWalletRequest,
                    () =>
                      switchChainAsync({
                        chainId: chain.id,
                        connector: wallet.connector,
                      }),
                  );
                }
                assertCurrent();
                onStatus('signing');
                const x402 = await createX402Client(matched, wallet, assertCurrent);
                const payload = await x402.createPaymentPayload({
                  ...paymentRequired,
                  accepts: [matched],
                });
                assertCurrent();
                assertOperationWallet(wagmiConfig, wallet, chain.id);
                return encodePaymentSignatureHeader(payload);
              },
            });
            assertCurrent();
            coordinator.confirmAccess(confirmationKey);
            const opened = result.paywallsByKey[args.key];
            const publiclyOpened =
              opened?.freeUnlockEnabled &&
              opened.freeUnlockAt &&
              Date.parse(opened.freeUnlockAt) <= Date.now();
            toast.update(toastId, {
              title: publiclyOpened
                ? copy.contentOpened
                : ui('wallet.legacyPaymentSuccessful'),
              type: 'success',
              timeout: 3500,
            });
            return result;
          } catch (error) {
            if (error instanceof PaywallAccountChangedError) {
              toast.close(toastId);
            } else {
              toast.update(toastId, {
                title:
                  error instanceof PaywallPaymentRejectedError &&
                  error.reason === 'PAYWALL_SALE_ENDED'
                    ? copy.saleEnded
                    : error instanceof PaywallPaymentRejectedError &&
                        error.reason === 'facilitator_unavailable'
                      ? copy.serviceUnavailable
                      : error instanceof PaywallPaymentPendingError
                        ? ui('wallet.paywallPaymentUnconfirmed')
                        : isWalletRequestCancelled(error)
                          ? ui('wallet.legacyPaymentCancelled')
                          : ui('wallet.legacyPaymentFailed'),
                type:
                  error instanceof PaywallPaymentPendingError ||
                  (error instanceof PaywallPaymentRejectedError &&
                    error.reason === 'PAYWALL_SALE_ENDED')
                    ? 'info'
                    : 'error',
                timeout: 5000,
              });
            }
            throw error;
          }
        },
        setStatus,
      );
    },
    [
      beginWalletRequest,
      captureSession,
      client,
      createX402Client,
      copy.serviceUnavailable,
      copy.saleEnded,
      copy.contentOpened,
      ensureConnection,
      fetchProtectedPaywallContent,
      switchChainAsync,
      toast,
      ui,
    ],
  );

  return {
    status,
    isFetching: fetchCount > 0,
    connectWallet,
    ensureWalletConnected,
    fetchProtectedPaywallContent,
    reloadPaywallContent,
    paymentPaywallContent,
  };
};
