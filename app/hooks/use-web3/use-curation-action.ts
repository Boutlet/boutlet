import { useCallback, useState } from 'react';
import { type Hex, UserRejectedRequestError } from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  useSendTransaction,
  useSwitchChain,
} from 'wagmi';

import {
  prepareCurationClaim,
  prepareCurationUnstake,
  reportCurationTransaction,
} from '~/lib/api/curation/curation.api';
import type {
  CurationActionPrepareResult,
  PostCurationDetails,
} from '~/lib/api/curation/types/curation.types';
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

export function useCurationAction() {
  const connection = useConnection();
  const connectors = useConnectors();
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
        await switchChainAsync({ chainId: details.network.chainId });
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

      setIsPending(true);
      setOperation(requestedOperation);
      try {
        const walletAddress = await ensureWallet(details);
        setStep('preparing');
        const preparationResponse =
          requestedOperation === 'claim'
            ? await prepareCurationClaim(postId, {
                accountId: details.account.id,
              })
            : await prepareCurationUnstake(postId, {
                accountId: details.account.id,
              });
        if (preparationResponse.ok === false) {
          throw apiError(
            preparationResponse,
            requestedOperation === 'claim'
              ? 'Claim 트랜잭션 준비에 실패했습니다.'
              : '언스테이크 트랜잭션 준비에 실패했습니다.',
          );
        }

        const preparation = preparationResponse.data;
        const allowedAction =
          requestedOperation === 'claim'
            ? preparation.action === 'CLAIM'
            : preparation.action === 'REQUEST_EXIT' ||
              preparation.action === 'FINALIZE_EXIT';
        if (
          !allowedAction ||
          preparation.network.chainId !== details.network.chainId ||
          preparation.transaction.from.toLowerCase() !== walletAddress.toLowerCase() ||
          preparation.transaction.to.toLowerCase() !==
            details.contracts.vaultAddress.toLowerCase()
        ) {
          throw new Error('큐레이션 트랜잭션 정보가 현재 포지션과 일치하지 않습니다.');
        }

        setStep('submitting');
        const txHash = await sendTransactionAsync({
          account: walletAddress,
          chainId: details.network.chainId,
          to: preparation.transaction.to,
          data: preparation.transaction.data,
        });

        setStep('reporting');
        const reportResponse = await reportCurationTransaction(postId, {
          accountId: details.account.id,
          action: preparation.action,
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
    [ensureWallet, isPending, sendTransactionAsync],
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
