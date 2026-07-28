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
      throw new Error('Claim 가능한 온체인 큐레이션 포지션이 없습니다.');
    }
    if (position.pendingRewardAtomic === 0n) {
      throw new Error('현재 Claim 가능한 큐레이션 보상이 없습니다.');
    }
    return 'CLAIM';
  }

  if (position.state === 'ACTIVE') return 'REQUEST_EXIT';
  if (position.state !== 'WITHDRAWING') {
    throw new Error('언스테이크 가능한 온체인 큐레이션 포지션이 없습니다.');
  }
  if (
    position.withdrawalAvailableAtSeconds === 0n ||
    position.withdrawalAvailableAtSeconds > blockTimestampSeconds
  ) {
    throw new Error('아직 언스테이크 출금 쿨다운이 종료되지 않았습니다.');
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
        throw new Error('GIWA Sepolia에 등록된 EOA 지갑이 필요합니다.');
      }
      if (checkConnectors(connectors)) {
        throw new Error('MetaMask와 같은 EVM 지갑을 설치해주세요.');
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
      if (!walletAddress) throw new Error('지갑 연결에 실패했습니다.');
      if (walletAddress.toLowerCase() !== expectedAddress.toLowerCase()) {
        throw new Error(
          `등록된 지갑(${expectedAddress.slice(0, 6)}…${expectedAddress.slice(-4)})으로 계정을 변경해주세요.`,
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
        throw new Error('이미 큐레이션 트랜잭션을 처리하고 있습니다.');
      }
      if (!details.enabled) {
        throw new Error(
          details.disabledReason || '현재 이 큐레이션 포지션을 관리할 수 없습니다.',
        );
      }
      if (!details.account) {
        throw new Error('GIWA Sepolia에 등록된 EOA 지갑이 필요합니다.');
      }
      if (!publicClient) {
        throw new Error('GIWA Sepolia 온체인 클라이언트를 초기화하지 못했습니다.');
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
          throw new Error('큐레이션 지갑의 온체인 포지션을 확인할 수 없습니다.');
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
          throw new Error('큐레이션 트랜잭션 온체인 시뮬레이션에 실패했습니다.');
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
            `트랜잭션은 제출되었지만 서버 보고에 실패했습니다. tx: ${txHash}`,
          );
        }

        setStep('submitted');
        return { txHash, preparation };
      } catch (error) {
        setStep('idle');
        if (isUserRejected(error)) {
          throw new Error('지갑 요청이 취소되었습니다.');
        }
        throw error;
      } finally {
        setIsPending(false);
      }
    },
    [ensureWallet, isPending, publicClient, sendTransactionAsync],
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
