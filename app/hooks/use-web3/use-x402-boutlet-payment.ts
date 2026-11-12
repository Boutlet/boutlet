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
import {
  parsePaywallReservationResponse,
  paywallContentPath,
  type PaywallReservation,
  paywallReservationTerminal,
} from '~/lib/posts/paywall-reservation';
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
  hasPendingOperationWalletRequest,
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
type ReservationState = ReturnType<typeof parsePaywallReservationResponse>;
type PaymentArgs = PaywallTarget & {
  option: LockedPaywallOption;
  limited?: boolean;
  onReservation?: (state: ReservationState) => void;
};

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
      signal?: AbortSignal,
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
            () => beginWalletRequest(signal),
            () => {
              assertCurrent();
              return request();
            },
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
          `${paywallContentPath({ postId, key })}${accessOnly ? '?accessOnly=true' : ''}`,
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

  const requestReservation = useCallback(
    async (
      target: PaywallTarget,
      options: { method: 'GET' | 'POST' | 'DELETE'; id?: string; optionId?: string },
    ) => {
      const base = `${paywallContentPath(target)}/reservations`;
      const id = options.id && encodeURIComponent(options.id);
      const timeout = withTimeoutSignal(10_000);
      try {
        return await safeFetch<ProtectedPaywallContentResponse, HandledError>(
          options.method === 'DELETE' ? `${base}/${id}` : id ? `${base}?id=${id}` : base,
          {
            method: options.method,
            cache: 'no-store',
            signal: timeout.signal,
            ...(options.optionId && {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ optionId: options.optionId }),
            }),
          },
        );
      } finally {
        timeout.cancel();
      }
    },
    [],
  );

  const checkPaywallReservation = useCallback(
    async (target: PaywallTarget, id?: string) => {
      const { account, assertCurrent } = captureSession();
      const response = await requestReservation(target, { method: 'GET', id });
      assertCurrent();
      if (!response.ok) throw new Error(ui('wallet.paywallAccessUnavailable'));
      const state = parsePaywallReservationResponse(response.data, response.headers);
      const coordinator = getCoordinator(client);
      const key = JSON.stringify([account, target.postId, target.key]);
      if (state.reservation?.status === 'SETTLING') coordinator.markUnconfirmed(key);
      if (paywallReservationTerminal(state.reservation?.status))
        coordinator.confirmNotSettled(key);
      return state;
    },
    [captureSession, client, requestReservation, ui],
  );

  const cancelPaywallReservation = useCallback(
    async (target: PaywallTarget, id: string) => {
      const { assertCurrent } = captureSession();
      const response = await requestReservation(target, { method: 'DELETE', id });
      assertCurrent();
      if (!response.ok) return checkPaywallReservation(target, id);
      return parsePaywallReservationResponse(response.data, response.headers);
    },
    [captureSession, checkPaywallReservation, requestReservation],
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
          const payment: { hold: PaywallReservation | null; submitted: boolean } = {
            hold: null,
            submitted: false,
          };
          let wallet: OperationWallet | undefined;
          const connectFor = async (network: PaymentRequirements['network']) => {
            assertCurrent();
            if (hasPendingOperationWalletRequest(wagmiConfig))
              throw new PaywallPaymentRejectedError(
                ui('wallet.requestPending'),
                'PAYWALL_WALLET_REQUEST_PENDING',
              );
            onStatus('connecting');
            const connected = await ensureConnection();
            assertCurrent();
            const chain = getChainByEip155(network);
            assertOperationWallet(wagmiConfig, connected);
            if ((await connected.connector.getChainId()) !== chain.id) {
              assertCurrent();
              await requestOperationWallet(
                wagmiConfig,
                connected,
                beginWalletRequest,
                () =>
                  switchChainAsync({ chainId: chain.id, connector: connected.connector }),
              );
            }
            assertCurrent();
            return connected;
          };
          const reservationExpired = () =>
            new PaywallPaymentRejectedError(
              copy.reservationExpired,
              'PAYWALL_RESERVATION_EXPIRED',
            );
          const assertHold = () => {
            if (payment.hold && Date.now() >= payment.hold.deadline)
              throw reservationExpired();
          };
          try {
            const result = await runPaywallPayment({
              target: args,
              request: async (signature) => {
                if (!args.limited || signature)
                  return fetchProtectedPaywallContent({ ...args, signature });
                const access = await fetchProtectedPaywallContent({
                  ...args,
                  accessOnly: true,
                });
                if (access.status !== 402) return access;
                const current = await checkPaywallReservation(args);
                args.onReservation?.(current);
                if (current.reservation?.status === 'SETTLING')
                  throw new PaywallPaymentPendingError(
                    ui('wallet.paywallPaymentUnconfirmed'),
                  );
                if (
                  current.inventory?.available === 0 &&
                  current.reservation?.status !== 'HELD'
                ) {
                  const soldOut = current.inventory.sold >= current.inventory.maxSupply;
                  throw new PaywallPaymentRejectedError(
                    soldOut ? copy.inventorySoldOut : copy.inventoryReservedHint,
                    soldOut ? 'PAYWALL_SOLD_OUT' : 'PAYWALL_RESERVED',
                  );
                }
                wallet = await connectFor(
                  args.option.caip as PaymentRequirements['network'],
                );
                assertCurrent();
                assertHold();
                const challenge = await requestReservation(args, {
                  method: 'POST',
                  optionId: args.option.id,
                });
                assertCurrent();
                const state = parsePaywallReservationResponse(
                  challenge.data,
                  challenge.headers,
                );
                args.onReservation?.(state);
                if (
                  state.reservation?.status === 'SETTLING' ||
                  (challenge.ok === false &&
                    challenge.data?.error?.message === 'payment_settlement_pending')
                ) {
                  coordinator.markUnconfirmed(confirmationKey);
                  throw new PaywallPaymentPendingError(
                    ui('wallet.paywallPaymentUnconfirmed'),
                  );
                }
                if (challenge.status === 402) {
                  if (state.reservation?.status !== 'HELD')
                    throw new Error(ui('wallet.paymentDetailsUnavailable'));
                  payment.hold = state.reservation;
                }
                return challenge;
              },
              checkAccess: () =>
                fetchProtectedPaywallContent({ ...args, accessOnly: true }),
              assertCurrent,
              onStatus,
              unavailableMessage: ui('wallet.paywallAccessUnavailable'),
              pendingMessage: ui('wallet.paywallPaymentUnconfirmed'),
              allowPayment: !coordinator.needsConfirmation(confirmationKey),
              onSettlementRequested: () => {
                assertHold();
                payment.submitted = true;
                coordinator.markUnconfirmed(confirmationKey);
                const { hold } = payment;
                if (hold)
                  args.onReservation?.({ reservation: { ...hold, status: 'SETTLING' } });
              },
              onSettlementRejected: () => {
                if (!args.limited) coordinator.confirmNotSettled(confirmationKey);
              },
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
                const { hold } = payment;
                if (hold) {
                  const expiry = matched.extra?.authorizationExpiresAt;
                  if (
                    matched.extra?.checkoutId !== hold.id ||
                    typeof expiry !== 'string' ||
                    !/^\d+$/.test(expiry) ||
                    BigInt(expiry) * 1000n > BigInt(Date.parse(hold.expiresAt))
                  )
                    throw new Error(ui('wallet.paymentDetailsUnavailable'));
                }

                const paymentWallet = wallet ?? (await connectFor(matched.network));
                assertHold();
                const chain = getChainByEip155(matched.network);
                assertOperationWallet(wagmiConfig, paymentWallet, chain.id);
                assertCurrent();
                onStatus('signing');
                const signPayment = async (signal?: AbortSignal) => {
                  const assertSigningAllowed = () => {
                    assertCurrent();
                    if (signal?.aborted) throw reservationExpired();
                    assertHold();
                  };
                  const x402 = await createX402Client(
                    matched,
                    paymentWallet,
                    assertSigningAllowed,
                    signal,
                  );
                  const payload = await x402.createPaymentPayload({
                    ...paymentRequired,
                    accepts: [matched],
                  });
                  assertSigningAllowed();
                  assertOperationWallet(wagmiConfig, paymentWallet, chain.id);
                  return encodePaymentSignatureHeader(payload);
                };
                if (!hold) return signPayment();

                const signing = new AbortController();
                let timer: ReturnType<typeof setTimeout> | undefined;
                const expired = new Promise<never>((_, reject) => {
                  timer = setTimeout(
                    () => {
                      signing.abort();
                      try {
                        assertCurrent();
                        reject(reservationExpired());
                      } catch (error) {
                        reject(error);
                      }
                    },
                    Math.max(0, hold.deadline - Date.now()),
                  );
                });
                try {
                  // The wallet RPC may outlive checkout. Its result can only prepare a payload.
                  return await Promise.race([signPayment(signing.signal), expired]);
                } finally {
                  clearTimeout(timer);
                }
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
            let failure = error;
            const { hold, submitted } = payment;
            if (
              hold &&
              !submitted &&
              !(error instanceof PaywallAccountChangedError) &&
              (Date.now() >= hold.deadline ||
                (error instanceof PaywallPaymentRejectedError &&
                  error.reason === 'PAYWALL_RESERVATION_EXPIRED'))
            ) {
              // Server inventory already excludes expired holds. Return without waiting on it.
              args.onReservation?.({ reservation: { ...hold, status: 'EXPIRED' } });
              failure = reservationExpired();
            } else if (hold && !(error instanceof PaywallAccountChangedError)) {
              const state = await (
                submitted
                  ? checkPaywallReservation(args, hold.id)
                  : cancelPaywallReservation(args, hold.id)
              ).catch(() => null);
              if (state && (!submitted || state.reservation?.status !== 'HELD'))
                args.onReservation?.(state);
              if (submitted) {
                if (paywallReservationTerminal(state?.reservation?.status)) {
                  coordinator.confirmNotSettled(confirmationKey);
                  if (state?.reservation?.status === 'EXPIRED') {
                    failure = reservationExpired();
                  }
                } else {
                  failure = new PaywallPaymentPendingError(
                    ui('wallet.paywallPaymentUnconfirmed'),
                    error,
                  );
                }
              }
            }
            if (failure instanceof PaywallAccountChangedError) {
              toast.close(toastId);
            } else {
              const reason =
                failure instanceof PaywallPaymentRejectedError ? failure.reason : '';
              const rejectionMessages: Record<string, string> = {
                PAYWALL_SALE_ENDED: copy.saleEnded,
                PAYWALL_RESERVED: copy.inventoryReservedHint,
                PAYWALL_SOLD_OUT: copy.inventorySoldOut,
                PAYWALL_RESERVATION_EXPIRED: copy.reservationExpired,
                PAYWALL_WALLET_REQUEST_PENDING: ui('wallet.requestPending'),
                facilitator_unavailable: copy.serviceUnavailable,
              };
              const pending = failure instanceof PaywallPaymentPendingError;
              toast.update(toastId, {
                title:
                  rejectionMessages[reason] ??
                  (pending
                    ? ui('wallet.paywallPaymentUnconfirmed')
                    : isWalletRequestCancelled(failure)
                      ? ui('wallet.legacyPaymentCancelled')
                      : ui('wallet.legacyPaymentFailed')),
                type: pending || reason === 'PAYWALL_SALE_ENDED' ? 'info' : 'error',
                timeout: 5000,
              });
            }
            throw failure;
          }
        },
        setStatus,
      );
    },
    [
      beginWalletRequest,
      captureSession,
      cancelPaywallReservation,
      checkPaywallReservation,
      client,
      createX402Client,
      copy.serviceUnavailable,
      copy.saleEnded,
      copy.contentOpened,
      copy.inventoryReservedHint,
      copy.inventorySoldOut,
      copy.reservationExpired,
      ensureConnection,
      fetchProtectedPaywallContent,
      requestReservation,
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
    checkPaywallReservation,
    paymentPaywallContent,
  };
};
