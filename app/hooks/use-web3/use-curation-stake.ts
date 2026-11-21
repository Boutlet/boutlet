import { useCallback, useRef, useState } from 'react';
import {
  type Address,
  encodeFunctionData,
  type Hex,
  parseSignature,
  UserRejectedRequestError,
} from 'viem';
import {
  usePublicClient,
  useSendTransaction,
  useSignTypedData,
  useSwitchChain,
} from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import {
  createStakeAuthorization,
  reportCurationStakeTransaction,
} from '~/lib/api/curation/curation.api';
import { curationStorageId, type CurationTarget } from '~/lib/api/curation/target';
import type {
  PostCurationDetails,
  StakeAuthorizationResult,
} from '~/lib/api/curation/types/curation.types';
import { uiText, useUiTranslation } from '~/lib/i18n';
import {
  assertCurationPoolCreator,
  CURATION_TOKEN_ABI,
  CURATION_VAULT_ABI,
  CURATION_VAULT_V3_ABI,
  getCurationContractContext,
  readCurationOnchainState,
  simulateCurationStake,
} from '~/lib/web3/curation';
import {
  readCurationSubmission,
  storeCurationSubmission,
} from '~/lib/web3/curation-submission';
import { wagmiConfig } from '~/lib/web3/wagmi';

import { useExternalWallet } from './use-external-wallet';
import { assertOperationWallet, requestOperationWallet } from './utils/wallet-operation';

const STAKE_ATTEMPT_STORAGE_KEY = 'boutlet:curation-stake-attempt';

type CurationStakeAttempt = {
  postId: string;
  accountId: string;
  amountAtomic: string;
  stakeTokenAddress: string;
  idempotencyKey: string;
  expiresAt: number | null;
};

export type CurationStakeStep =
  | 'idle'
  | 'connecting'
  | 'authorizing'
  | 'signing-permit'
  | 'approving'
  | 'submitting'
  | 'reporting'
  | 'submitted';

function apiError(
  response: {
    data?: { error?: { message?: string } };
  },
  fallback: string,
) {
  return new Error(response.data?.error?.message || fallback);
}

function isUserRejected(error: unknown) {
  return (
    error instanceof UserRejectedRequestError ||
    (error instanceof Error &&
      (error.message.includes('User rejected') ||
        error.message.includes('User denied') ||
        error.message.includes('rejected the request')))
  );
}

function isStakeAttempt(value: unknown): value is CurationStakeAttempt {
  if (!value || typeof value !== 'object') return false;
  const attempt = value as Partial<CurationStakeAttempt>;
  return (
    typeof attempt.postId === 'string' &&
    typeof attempt.accountId === 'string' &&
    typeof attempt.amountAtomic === 'string' &&
    typeof attempt.stakeTokenAddress === 'string' &&
    typeof attempt.idempotencyKey === 'string' &&
    (attempt.expiresAt === null || typeof attempt.expiresAt === 'number')
  );
}

function readStoredStakeAttempt() {
  if (typeof globalThis.sessionStorage === 'undefined') return null;
  try {
    const serialized = globalThis.sessionStorage.getItem(STAKE_ATTEMPT_STORAGE_KEY);
    if (!serialized) return null;
    const attempt: unknown = JSON.parse(serialized);
    if (isStakeAttempt(attempt)) return attempt;
    globalThis.sessionStorage.removeItem(STAKE_ATTEMPT_STORAGE_KEY);
  } catch {
    // Invalid or unavailable session storage should not block staking.
  }
  return null;
}

function storeStakeAttempt(attempt: CurationStakeAttempt | null) {
  if (typeof globalThis.sessionStorage === 'undefined') return;
  try {
    if (attempt) {
      globalThis.sessionStorage.setItem(
        STAKE_ATTEMPT_STORAGE_KEY,
        JSON.stringify(attempt),
      );
    } else {
      globalThis.sessionStorage.removeItem(STAKE_ATTEMPT_STORAGE_KEY);
    }
  } catch {
    // The in-memory ref still preserves retries when storage is unavailable.
  }
}

function assertStakeAuthorization(args: {
  authorization: StakeAuthorizationResult;
  amountAtomic: bigint;
  details: PostCurationDetails;
  walletAddress: `0x${string}`;
  blockTimestampSeconds: bigint;
  stakeTokenAddress: Address;
}) {
  const { authorization, amountAtomic, details, walletAddress } = args;
  const context = getCurationContractContext(details, args.stakeTokenAddress);
  const isV3 = context.contractVersion >= 3;
  const signedStake = authorization.stakeAuthorization.typedData.message;
  const stakeArgs = authorization.stakeWithPermit?.args ?? {
    ...signedStake,
    signature: authorization.stakeAuthorization.signature,
    permitDeadline: '0',
  };

  if (
    authorization.network.chainId !== context.chainId ||
    authorization.contracts.vaultAddress.toLowerCase() !==
      context.vaultAddress.toLowerCase() ||
    authorization.contracts.tokenAddress.toLowerCase() !==
      args.stakeTokenAddress.toLowerCase() ||
    (isV3 &&
      (stakeArgs.stakeToken?.toLowerCase() !== args.stakeTokenAddress.toLowerCase() ||
        signedStake.stakeToken?.toLowerCase() !== args.stakeTokenAddress.toLowerCase() ||
        authorization.stakeAuthorization.typedData.domain.version !== '3')) ||
    authorization.directStake.to.toLowerCase() !== context.vaultAddress.toLowerCase() ||
    (authorization.stakeWithPermit &&
      authorization.stakeWithPermit.to.toLowerCase() !==
        context.vaultAddress.toLowerCase()) ||
    authorization.stakeAuthorization.typedData.domain.verifyingContract?.toLowerCase() !==
      context.vaultAddress.toLowerCase() ||
    Number(authorization.stakeAuthorization.typedData.domain.chainId) !==
      context.chainId ||
    stakeArgs.postId.toLowerCase() !== context.postId.toLowerCase() ||
    stakeArgs.creator.toLowerCase() !== context.creatorAddress.toLowerCase() ||
    BigInt(stakeArgs.amount) !== amountAtomic ||
    signedStake.postId.toLowerCase() !== context.postId.toLowerCase() ||
    signedStake.creator.toLowerCase() !== context.creatorAddress.toLowerCase() ||
    signedStake.curator.toLowerCase() !== walletAddress.toLowerCase() ||
    BigInt(signedStake.amount) !== amountAtomic ||
    signedStake.nonce.toLowerCase() !== stakeArgs.nonce.toLowerCase() ||
    authorization.stakeAuthorization.signature.toLowerCase() !==
      stakeArgs.signature.toLowerCase() ||
    BigInt(signedStake.deadline) !== BigInt(stakeArgs.deadline) ||
    BigInt(stakeArgs.deadline) <= args.blockTimestampSeconds
  ) {
    throw new Error(uiText('wallet.theCurationStakeAuthorizationDoesnTMatch_cd3ad'));
  }
}

export function useCurationStake() {
  const ui = useUiTranslation();
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const publicClient = usePublicClient({ chainId: giwaSepolia.id });
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const { mutateAsync: signTypedDataAsync } = useSignTypedData();
  const { mutateAsync: sendTransactionAsync } = useSendTransaction();
  const [step, setStep] = useState<CurationStakeStep>('idle');
  const [isPending, setIsPending] = useState(false);
  const submissionLock = useRef(false);
  const stakeAttemptRef = useRef<CurationStakeAttempt | null>(null);

  const ensureWallet = useCallback(
    async (details: PostCurationDetails) => {
      const expectedAddress = details.account?.address;
      if (!expectedAddress) {
        throw new Error(ui('wallet.youLlNeedAnEoaWalletRegisteredOnGiwaSepolia_26334'));
      }
      setStep('connecting');
      const wallet = await ensureConnection();
      const walletAddress = wallet.address;
      if (walletAddress.toLowerCase() !== expectedAddress.toLowerCase()) {
        throw new Error(
          ui('wallet.switchToYourRegisteredWalletValueValue_f7798', {
            p0: expectedAddress.slice(0, 6),
            p1: expectedAddress.slice(-4),
          }),
        );
      }
      assertOperationWallet(wagmiConfig, wallet);
      if ((await wallet.connector.getChainId()) !== details.network.chainId) {
        await requestOperationWallet(wagmiConfig, wallet, beginWalletRequest, () =>
          switchChainAsync({
            chainId: giwaSepolia.id,
            connector: wallet.connector,
          }),
        );
      }
      assertOperationWallet(wagmiConfig, wallet, details.network.chainId);
      return wallet;
    },
    [beginWalletRequest, ensureConnection, switchChainAsync, ui],
  );

  const stake = useCallback(
    async ({
      target,
      details,
      amountAtomic: amountAtomicInput,
      stakeTokenAddress: selectedStakeTokenAddress,
    }: {
      target: CurationTarget;
      details: PostCurationDetails;
      amountAtomic: string;
      stakeTokenAddress?: Address;
    }): Promise<Hex> => {
      const postId = curationStorageId(target);
      if (
        submissionLock.current ||
        isPending ||
        (details.account && readCurationSubmission(postId, details.account.id))
      ) {
        throw new Error(ui('wallet.aCurationStakeTransactionIsAlreadyInProgress_1e5a0'));
      }
      if (!(details.stakeEnabled ?? details.enabled)) {
        throw new Error(
          details.disabledReason ||
            ui('wallet.stakingInThisCurationPoolIsCurrentlyUnavailable_74ffc'),
        );
      }
      if (!details.account) {
        throw new Error(ui('wallet.youLlNeedAnEoaWalletRegisteredOnGiwaSepolia_26334'));
      }
      if (!publicClient) {
        throw new Error(ui('wallet.weCouldnTInitializeTheGiwaSepoliaClient_f81bf'));
      }

      const amountAtomic = BigInt(amountAtomicInput);
      const context = getCurationContractContext(details, selectedStakeTokenAddress);
      const stakeTokenAddress = context.tokenAddress;
      if (!stakeTokenAddress) throw new Error('Select BOUT or tUSDC before staking.');
      if (
        context.contractVersion >= 3 &&
        !details.stakeAssets?.some(
          (asset) => asset.address.toLowerCase() === stakeTokenAddress.toLowerCase(),
        )
      ) {
        throw new Error('Selected stake token is unavailable. Refresh and try again.');
      }
      submissionLock.current = true;
      setIsPending(true);
      try {
        const wallet = await ensureWallet(details);
        const walletAddress = wallet.address;
        setStep('authorizing');

        const onchain = await readCurationOnchainState(publicClient, details, {
          stakeTokenAddress,
        });
        assertCurationPoolCreator(onchain, context.creatorAddress);
        if (
          onchain.pool.stakeTokenAddress &&
          onchain.pool.stakeTokenAddress.toLowerCase() !== stakeTokenAddress.toLowerCase()
        ) {
          throw new Error(
            'Another curator locked this pool to a different stake token. Refresh and try again.',
          );
        }

        if (!onchain.account || !onchain.position) {
          throw new Error(ui('wallet.weCouldnTCheckYourWalletSOnChainCuration_349f7'));
        }
        if (!onchain.limits.stakeTokenEnabled) {
          throw new Error(
            'Selected stake token is no longer enabled. Refresh and try again.',
          );
        }
        if (onchain.limits.paused) {
          throw new Error(ui('wallet.curationStakingIsTemporarilyPaused_5fbfb'));
        }
        if (
          amountAtomic < onchain.limits.minStakeAtomic ||
          amountAtomic > onchain.limits.maxStakePerPositionAtomic
        ) {
          throw new Error(ui('wallet.theStakeAmountIsOutsideTheAllowedRange_70bf6'));
        }
        if (onchain.position.state !== 'NONE') {
          throw new Error(ui('wallet.thisWalletAlreadyHasACurationPosition_6a380'));
        }
        if (onchain.account.balanceAtomic < amountAtomic) {
          throw new Error(ui('wallet.youDonTHaveEnoughTokensToStake_4c85a'));
        }

        const now = Date.now();
        const previousAttempt = stakeAttemptRef.current ?? readStoredStakeAttempt();
        let stakeAttempt = previousAttempt;
        if (
          !stakeAttempt ||
          stakeAttempt.postId !== postId ||
          stakeAttempt.accountId !== details.account.id ||
          stakeAttempt.amountAtomic !== amountAtomicInput ||
          stakeAttempt.stakeTokenAddress.toLowerCase() !==
            stakeTokenAddress.toLowerCase() ||
          (stakeAttempt.expiresAt !== null && stakeAttempt.expiresAt <= now)
        ) {
          stakeAttempt = {
            postId,
            accountId: details.account.id,
            amountAtomic: amountAtomicInput,
            stakeTokenAddress,
            idempotencyKey: globalThis.crypto.randomUUID(),
            expiresAt: null,
          };
        }
        stakeAttemptRef.current = stakeAttempt;
        storeStakeAttempt(stakeAttempt);

        const authorizationResponse = await createStakeAuthorization(target, {
          accountId: details.account.id,
          amountAtomic: amountAtomicInput,
          ...(context.contractVersion >= 3 ? { stakeTokenAddress } : {}),
          idempotencyKey: stakeAttempt.idempotencyKey,
        });
        if (authorizationResponse.ok === false) {
          const error = apiError(
            authorizationResponse,
            ui('wallet.weCouldnTGetStakeAuthorization_356f3'),
          );
          if (error.message.includes('idempotencyKey is no longer usable')) {
            stakeAttemptRef.current = null;
            storeStakeAttempt(null);
          }
          throw error;
        }

        const authorization = authorizationResponse.data;
        const expiresAt = new Date(authorization.expiresAt).getTime();
        if (Number.isFinite(expiresAt)) {
          const updatedAttempt = { ...stakeAttempt, expiresAt };
          stakeAttemptRef.current = updatedAttempt;
          storeStakeAttempt(updatedAttempt);
        }
        assertStakeAuthorization({
          authorization,
          amountAtomic,
          details,
          walletAddress,
          blockTimestampSeconds: onchain.blockTimestampSeconds,
          stakeTokenAddress,
        });

        const stakeArgs = authorization.stakeWithPermit?.args ?? {
          ...authorization.stakeAuthorization.typedData.message,
          signature: authorization.stakeAuthorization.signature,
          permitDeadline: '0',
        };
        const commonStakeArgs = [
          stakeArgs.postId,
          stakeArgs.creator,
          ...(context.contractVersion >= 3 ? [stakeTokenAddress] : []),
          amountAtomic,
          BigInt(stakeArgs.deadline),
          stakeArgs.nonce,
          stakeArgs.signature,
        ] as const;

        let data: Hex;
        if (onchain.account.allowanceAtomic >= amountAtomic) {
          try {
            await simulateCurationStake(publicClient, {
              account: walletAddress,
              vaultAddress: context.vaultAddress,
              functionName: 'stake',
              functionArgs: commonStakeArgs,
              contractVersion: context.contractVersion,
            });
          } catch {
            throw new Error(ui('wallet.theStakeTransactionSimulationFailed_67e59'));
          }
          data = encodeFunctionData({
            abi:
              context.contractVersion >= 3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI,
            functionName: 'stake',
            args: commonStakeArgs as never,
          });
        } else if (authorization.token.permitSupported !== false) {
          const permitTemplate = authorization.permit.template;
          if (!permitTemplate || !authorization.stakeWithPermit) {
            throw new Error('Permit is unavailable for this stake token.');
          }
          if (
            permitTemplate.message.owner.toLowerCase() !== walletAddress.toLowerCase() ||
            permitTemplate.message.spender.toLowerCase() !==
              context.vaultAddress.toLowerCase() ||
            permitTemplate.domain.verifyingContract?.toLowerCase() !==
              stakeTokenAddress.toLowerCase() ||
            Number(permitTemplate.domain.chainId) !== context.chainId ||
            BigInt(permitTemplate.message.value) !== amountAtomic ||
            BigInt(permitTemplate.message.deadline) !== BigInt(stakeArgs.permitDeadline)
          ) {
            throw new Error(
              ui('wallet.theWalletOrTokenAddressDoesnTMatchThePermit_16430'),
            );
          }

          if (onchain.account.permitNonce === null) {
            throw new Error('This token does not provide a permit nonce.');
          }
          setStep('signing-permit');
          const permitSignature = await requestOperationWallet(
            wagmiConfig,
            wallet,
            beginWalletRequest,
            () =>
              signTypedDataAsync({
                account: walletAddress,
                connector: wallet.connector,
                domain: permitTemplate.domain,
                types: permitTemplate.types,
                primaryType: permitTemplate.primaryType,
                message: {
                  owner: permitTemplate.message.owner,
                  spender: permitTemplate.message.spender,
                  value: amountAtomic,
                  nonce: onchain.account.permitNonce,
                  deadline: BigInt(permitTemplate.message.deadline),
                },
              }),
            context.chainId,
          );
          assertOperationWallet(wagmiConfig, wallet, context.chainId);
          const signature = parseSignature(permitSignature);
          const v = Number(signature.v ?? BigInt(signature.yParity + 27));
          const permitStakeArgs = [
            ...commonStakeArgs,
            BigInt(stakeArgs.permitDeadline),
            v,
            signature.r,
            signature.s,
          ] as const;

          try {
            await simulateCurationStake(publicClient, {
              account: walletAddress,
              vaultAddress: context.vaultAddress,
              functionName: 'stakeWithPermit',
              functionArgs: permitStakeArgs,
              contractVersion: context.contractVersion,
            });
          } catch {
            throw new Error(
              ui('wallet.theStakewithpermitTransactionSimulationFailed_c7b85'),
            );
          }
          data = encodeFunctionData({
            abi:
              context.contractVersion >= 3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI,
            functionName: 'stakeWithPermit',
            args: permitStakeArgs as never,
          });
        } else {
          setStep('approving');
          const approveData = encodeFunctionData({
            abi: CURATION_TOKEN_ABI,
            functionName: 'approve',
            args: [context.vaultAddress, amountAtomic],
          });
          const approvalHash = await requestOperationWallet(
            wagmiConfig,
            wallet,
            beginWalletRequest,
            () =>
              sendTransactionAsync({
                account: walletAddress,
                connector: wallet.connector,
                chainId: context.chainId,
                to: stakeTokenAddress,
                data: approveData,
              }),
            context.chainId,
          );
          const approvalReceipt = await publicClient.waitForTransactionReceipt({
            hash: approvalHash,
          });
          if (approvalReceipt.status !== 'success')
            throw new Error('Token approval failed.');
          data = encodeFunctionData({
            abi:
              context.contractVersion >= 3 ? CURATION_VAULT_V3_ABI : CURATION_VAULT_ABI,
            functionName: 'stake',
            args: commonStakeArgs as never,
          });
        }

        if (context.contractVersion >= 3) {
          // Another curator may lock the pool to the other stake asset while this wallet signs.
          const latest = await readCurationOnchainState(publicClient, details, {
            stakeTokenAddress,
          });
          if (
            latest.pool.stakeTokenAddress &&
            latest.pool.stakeTokenAddress.toLowerCase() !==
              stakeTokenAddress.toLowerCase()
          ) {
            throw new Error(
              'Another curator locked this pool to a different stake token. Refresh and try again.',
            );
          }
        }
        setStep('submitting');
        const txHash = await requestOperationWallet(
          wagmiConfig,
          wallet,
          beginWalletRequest,
          () =>
            sendTransactionAsync({
              account: walletAddress,
              connector: wallet.connector,
              chainId: context.chainId,
              to: context.vaultAddress,
              data,
            }),
          context.chainId,
        );

        storeCurationSubmission({
          postId,
          accountId: details.account.id,
          chainId: context.chainId,
          transaction: {
            from: walletAddress,
            to: context.vaultAddress,
            data,
            submittedAtBlock: onchain.blockNumber.toString(),
          },
          txHash,
          action: 'STAKE',
          authorizationId: authorization.authorizationId,
        });
        setStep('reporting');
        const reportResponse = await reportCurationStakeTransaction(target, {
          accountId: details.account.id,
          txHash,
          authorizationId: authorization.authorizationId,
        });
        if (reportResponse.ok === false) {
          throw apiError(
            reportResponse,
            ui('wallet.yourTransactionWasSubmittedButWeCouldnTNotifyThe_514b9', {
              p0: txHash,
            }),
          );
        }

        setStep('submitted');
        if (stakeAttemptRef.current?.idempotencyKey === stakeAttempt.idempotencyKey) {
          stakeAttemptRef.current = null;
          storeStakeAttempt(null);
        }
        return txHash;
      } catch (error) {
        setStep('idle');
        if (isUserRejected(error)) {
          throw new Error(ui('wallet.walletRequestCancelled_d5e27'));
        }
        throw error;
      } finally {
        submissionLock.current = false;
        setIsPending(false);
      }
    },
    [
      beginWalletRequest,
      ensureWallet,
      isPending,
      publicClient,
      sendTransactionAsync,
      signTypedDataAsync,
      ui,
    ],
  );

  const reset = useCallback(() => {
    if (isPending) return;
    setStep('idle');
  }, [isPending]);

  return {
    stake,
    step,
    isPending,
    reset,
  };
}
