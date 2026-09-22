import { useCallback, useState } from 'react';
import { type Hex, UserRejectedRequestError } from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  usePublicClient,
  useSendTransaction,
  useSwitchChain,
} from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import { reportCurationTransaction } from '~/lib/api/curation/curation.api';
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
import { checkConnectors } from '~/lib/web3/wagmi';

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
): CurationTransactionAction {
  if (operation === 'claim') {
    if (position.state !== 'ACTIVE' && position.state !== 'WITHDRAWING') {
      throw new Error(
        uiText('wallet.thereAreNoOnChainCurationPositionsToClaimFrom_d0a7d'),
      );
    }
    if (position.pendingRewardAtomic === 0n) {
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
  const connection = useConnection();
  const connectors = useConnectors();
  const publicClient = usePublicClient({ chainId: giwaSepolia.id });
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const { mutateAsync: sendTransactionAsync } = useSendTransaction();
  const [step, setStep] = useState<CurationActionStep>('idle');
  const [operation, setOperation] = useState<CurationPositionOperation | null>(null);
  const [isPending, setIsPending] = useState(false);

  const ensureWallet = useCallback(
    async (details: PostCurationDetails) => {
      const expectedAddress = details.account?.address;
      if (!expectedAddress) {
        throw new Error(ui('wallet.youLlNeedAnEoaWalletRegisteredOnGiwaSepolia_26334'));
      }
      if (checkConnectors(connectors)) {
        throw new Error(ui('wallet.pleaseInstallAnEvmWalletSuchAsMetamask_176f2'));
      }

      setStep('connecting');
      let walletAddress = connection.address;
      let walletChainId = connection.chainId;
      if (
        (connection.status !== 'connected' && connection.status !== 'reconnecting') ||
        !walletAddress
      ) {
        const connected = await connectAsync({ connector: injected() });
        walletAddress = connected.accounts[0];
        walletChainId = connected.chainId;
      }
      if (!walletAddress) throw new Error(ui('wallet.weCouldnTConnectYourWallet_b80aa'));
      if (walletAddress.toLowerCase() !== expectedAddress.toLowerCase()) {
        throw new Error(
          ui('wallet.switchToYourRegisteredWalletValueValue_f7798', {
            p0: expectedAddress.slice(0, 6),
            p1: expectedAddress.slice(-4),
          }),
        );
      }
      if (walletChainId !== details.network.chainId) {
        await switchChainAsync({ chainId: giwaSepolia.id });
      }
      return walletAddress;
    },
    [
      connectAsync,
      connection.address,
      connection.chainId,
      connection.status,
      connectors,
      switchChainAsync,
      ui,
    ],
  );

  const execute = useCallback(
    async ({
      postId,
      details,
      operation: requestedOperation,
    }: {
      postId: string;
      details: PostCurationDetails;
      operation: CurationPositionOperation;
    }): Promise<CurationActionSubmission> => {
      if (isPending) {
        throw new Error(ui('wallet.aCurationTransactionIsAlreadyInProgress_a7f42'));
      }
      if (!details.enabled) {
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

      setIsPending(true);
      setOperation(requestedOperation);
      try {
        const walletAddress = await ensureWallet(details);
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
        );
        try {
          await simulateCurationAction(publicClient, {
            action,
            account: walletAddress,
            postId: context.postId,
            vaultAddress: context.vaultAddress,
          });
        } catch {
          throw new Error(ui('wallet.theCurationTransactionSimulationFailed_9a809'));
        }

        const data = encodeCurationActionCall(action, context.postId);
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
            args: { postId: context.postId },
            data,
          },
          simulation: {
            ok: true,
            blockNumber: onchain.blockNumber.toString(),
            positionState: onchain.position.state,
            principalAtomic: onchain.position.amountAtomic.toString(),
            pendingRewardAtomic: onchain.position.pendingRewardAtomic.toString(),
            withdrawalAvailableAt,
          },
          claim:
            action === 'CLAIM'
              ? {
                  rewardAtomic: onchain.position.pendingRewardAtomic.toString(),
                }
              : null,
          unstake:
            requestedOperation === 'unstake'
              ? {
                  phase: action as 'REQUEST_EXIT' | 'FINALIZE_EXIT',
                  principalAtomic: onchain.position.amountAtomic.toString(),
                  pendingRewardAtomic: onchain.position.pendingRewardAtomic.toString(),
                  withdrawalAvailableAt,
                }
              : null,
        };

        setStep('submitting');
        const txHash = await sendTransactionAsync({
          account: walletAddress,
          chainId: context.chainId,
          to: context.vaultAddress,
          data,
        });

        setStep('reporting');
        const reportResponse = await reportCurationTransaction(postId, {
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
        setIsPending(false);
      }
    },
    [ensureWallet, isPending, publicClient, sendTransactionAsync, ui],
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
