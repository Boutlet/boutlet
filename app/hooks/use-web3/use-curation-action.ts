import { useCallback, useRef, useState } from 'react';
import { type Address, type Hex, UserRejectedRequestError } from 'viem';
import { usePublicClient, useSendTransaction, useSwitchChain } from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import { reportCurationTransaction } from '~/lib/api/curation/curation.api';
import { curationStorageId, type CurationTarget } from '~/lib/api/curation/target';
import type {
  CurationActionPrepareResult,
  PostCurationDetails,
} from '~/lib/api/curation/types/curation.types';
import { uiText, useUiTranslation } from '~/lib/i18n';
import {
  assertCurationPoolCreator,
  type CurationTransactionAction,
  encodeCurationActionCall,
  getCurationContractContext,
  readCurationOnchainState,
  simulateCurationAction,
  timestampSecondsToIso,
} from '~/lib/web3/curation';
import {
  readCurationSubmission,
  storeCurationSubmission,
} from '~/lib/web3/curation-submission';
import { wagmiConfig } from '~/lib/web3/wagmi';

import { useExternalWallet } from './use-external-wallet';
import { assertOperationWallet, requestOperationWallet } from './utils/wallet-operation';

export type CurationPositionOperation = 'claim' | 'unstake';

export type CurationActionStep =
  | 'idle'
  | 'connecting'
  | 'preparing'
  | 'submitting'
  | 'reporting'
  | 'submitted';

export type CurationActionSubmission = {
  txHash: Hex;
  preparation: CurationActionPrepareResult;
};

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

function resolveAction(
  operation: CurationPositionOperation,
  position: NonNullable<Awaited<ReturnType<typeof readCurationOnchainState>>['position']>,
  blockTimestampSeconds: bigint,
  contractVersion: number,
  rewardTokenAddress?: Address,
): CurationTransactionAction {
  if (operation === 'claim') {
    const reward = position.rewards.find(
      (item) => item.tokenAddress.toLowerCase() === rewardTokenAddress?.toLowerCase(),
    );
    if (contractVersion >= 3 && !rewardTokenAddress) {
      throw new Error('Select a reward token to claim.');
    }
    if (
      contractVersion < 3 &&
      position.state !== 'ACTIVE' &&
      position.state !== 'WITHDRAWING'
    ) {
      throw new Error(
        uiText('wallet.thereAreNoOnChainCurationPositionsToClaimFrom_d0a7d'),
      );
    }
    if (
      (contractVersion >= 3
        ? (reward?.pendingAtomic ?? 0n)
        : position.pendingRewardAtomic) === 0n
    ) {
      throw new Error(uiText('wallet.youDonTHaveAnyCurationRewardsToClaimYet_60cc1'));
    }
    return 'CLAIM';
  }

  if (position.state === 'ACTIVE') return 'REQUEST_EXIT';
  if (position.state !== 'WITHDRAWING') {
    throw new Error(
      uiText('wallet.thereAreNoOnChainCurationPositionsAvailableToUnstake_ae3d8'),
    );
  }
  if (
    position.withdrawalAvailableAtSeconds === 0n ||
    position.withdrawalAvailableAtSeconds > blockTimestampSeconds
  ) {
    throw new Error(uiText('wallet.theUnstakingCooldownHasnTEndedYet_57f66'));
  }
  return 'FINALIZE_EXIT';
}

function actionFunctionName(action: CurationTransactionAction) {
  switch (action) {
    case 'CLAIM':
      return 'claim' as const;
    case 'REQUEST_EXIT':
      return 'requestExit' as const;
    case 'FINALIZE_EXIT':
      return 'finalizeExit' as const;
    case 'EMERGENCY_EXIT':
      return 'emergencyExit' as const;
  }
}

export function useCurationAction() {
  const ui = useUiTranslation();
  const { ensureConnection, beginWalletRequest } = useExternalWallet();
  const publicClient = usePublicClient({ chainId: giwaSepolia.id });
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const { mutateAsync: sendTransactionAsync } = useSendTransaction();
  const [step, setStep] = useState<CurationActionStep>('idle');
  const [operation, setOperation] = useState<CurationPositionOperation | null>(null);
  const [isPending, setIsPending] = useState(false);
  const submissionLock = useRef(false);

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

  const execute = useCallback(
    async ({
      target,
      details,
      operation: requestedOperation,
      rewardTokenAddress,
    }: {
      target: CurationTarget;
      details: PostCurationDetails;
      operation: CurationPositionOperation;
      rewardTokenAddress?: Address;
    }): Promise<CurationActionSubmission> => {
      const postId = curationStorageId(target);
      if (
        submissionLock.current ||
        isPending ||
        (details.account && readCurationSubmission(postId, details.account.id))
      ) {
        throw new Error(ui('wallet.aCurationTransactionIsAlreadyInProgress_a7f42'));
      }
      if (!details.enabled && !details.recoveryOnly) {
        throw new Error(
          details.disabledReason ||
            ui('wallet.thisCurationPositionCanTBeManagedRightNow_ee1b1'),
        );
      }
      if (!details.account) {
        throw new Error(ui('wallet.youLlNeedAnEoaWalletRegisteredOnGiwaSepolia_26334'));
      }
      if (!publicClient) {
        throw new Error(ui('wallet.weCouldnTInitializeTheGiwaSepoliaClient_f81bf'));
      }

      submissionLock.current = true;
      setIsPending(true);
      setOperation(requestedOperation);
      try {
        const wallet = await ensureWallet(details);
        const walletAddress = wallet.address;
        setStep('preparing');

        const onchain = await readCurationOnchainState(publicClient, details);
        const context = getCurationContractContext(details);
        assertCurationPoolCreator(onchain, context.creatorAddress);
        if (!onchain.position) {
          throw new Error(ui('wallet.weCouldnTCheckYourWalletSOnChainCuration_fea69'));
        }

        const action = resolveAction(
          requestedOperation,
          onchain.position,
          onchain.blockTimestampSeconds,
          context.contractVersion,
          rewardTokenAddress,
        );
        try {
          await simulateCurationAction(publicClient, {
            action,
            account: walletAddress,
            postId: context.postId,
            vaultAddress: context.vaultAddress,
            contractVersion: context.contractVersion,
            rewardTokenAddress,
          });
        } catch {
          throw new Error(ui('wallet.theCurationTransactionSimulationFailed_9a809'));
        }

        const data = encodeCurationActionCall(action, context.postId, {
          contractVersion: context.contractVersion,
          rewardTokenAddress,
        });
        const selectedReward = onchain.position.rewards.find(
          (item) => item.tokenAddress.toLowerCase() === rewardTokenAddress?.toLowerCase(),
        );
        const withdrawalAvailableAt = timestampSecondsToIso(
          onchain.position.withdrawalAvailableAtSeconds,
        );
        const preparation: CurationActionPrepareResult = {
          source: 'CLIENT_ONCHAIN',
          operation: requestedOperation === 'claim' ? 'CLAIM' : 'UNSTAKE',
          action,
          network: {
            network: details.network.network,
            caip: details.network.caip,
            chainId: context.chainId,
          },
          transaction: {
            from: walletAddress,
            to: context.vaultAddress,
            functionName: actionFunctionName(action),
            args: {
              postId: context.postId,
              ...(context.contractVersion >= 3 && action === 'CLAIM' && rewardTokenAddress
                ? { rewardTokenAddress }
                : {}),
            },
            data,
          },
          simulation: {
            ok: true,
            blockNumber: onchain.blockNumber.toString(),
            positionState: onchain.position.state,
            principalAtomic: onchain.position.amountAtomic.toString(),
            pendingRewardAtomic: (context.contractVersion >= 3
              ? (selectedReward?.pendingAtomic ?? 0n)
              : onchain.position.pendingRewardAtomic
            ).toString(),
            withdrawalAvailableAt,
          },
          claim:
            action === 'CLAIM'
              ? {
                  rewardAtomic: (context.contractVersion >= 3
                    ? (selectedReward?.pendingAtomic ?? 0n)
                    : onchain.position.pendingRewardAtomic
                  ).toString(),
                  ...(context.contractVersion >= 3 && rewardTokenAddress
                    ? { rewardTokenAddress }
                    : {}),
                }
              : null,
          unstake:
            requestedOperation === 'unstake'
              ? {
                  phase: action as 'REQUEST_EXIT' | 'FINALIZE_EXIT',
                  principalAtomic: onchain.position.amountAtomic.toString(),
                  pendingRewardAtomic: (context.contractVersion >= 3
                    ? (selectedReward?.pendingAtomic ?? 0n)
                    : onchain.position.pendingRewardAtomic
                  ).toString(),
                  withdrawalAvailableAt,
                }
              : null,
        };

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
          action,
        });
        setStep('reporting');
        const reportResponse = await reportCurationTransaction(target, {
          accountId: details.account.id,
          action,
          txHash,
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
        return { txHash, preparation };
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
    [beginWalletRequest, ensureWallet, isPending, publicClient, sendTransactionAsync, ui],
  );

  const reset = useCallback(() => {
    if (isPending) return;
    setStep('idle');
    setOperation(null);
  }, [isPending]);

  return {
    execute,
    step,
    operation,
    isPending,
    reset,
  };
}
