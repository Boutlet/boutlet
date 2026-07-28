import { useCallback, useRef, useState } from 'react';
import {
  encodeFunctionData,
  type Hex,
  parseAbi,
  parseSignature,
  UserRejectedRequestError,
} from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
  useSendTransaction,
  useSignTypedData,
  useSwitchChain,
} from 'wagmi';

import {
  createStakeAuthorization,
  reportCurationStakeTransaction,
} from '~/lib/api/curation/curation.api';
import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { checkConnectors } from '~/lib/web3/wagmi';

const CURATION_VAULT_STAKE_ABI = parseAbi([
  'function stakeWithPermit(bytes32 postId, address creator, uint256 amount, uint256 deadline, bytes32 nonce, bytes signature, uint256 permitDeadline, uint8 v, bytes32 r, bytes32 s)',
]);

const STAKE_ATTEMPT_STORAGE_KEY = 'boutlet:curation-stake-attempt';

type CurationStakeAttempt = {
  postId: string;
  accountId: string;
  amountAtomic: string;
  idempotencyKey: string;
  expiresAt: number | null;
};

export type CurationStakeStep =
  | 'idle'
  | 'connecting'
  | 'authorizing'
  | 'signing-permit'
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

export function useCurationStake() {
  const connection = useConnection();
  const connectors = useConnectors();
  const { mutateAsync: connectAsync } = useConnect();
  const { mutateAsync: switchChainAsync } = useSwitchChain();
  const { mutateAsync: signTypedDataAsync } = useSignTypedData();
  const { mutateAsync: sendTransactionAsync } = useSendTransaction();
  const [step, setStep] = useState<CurationStakeStep>('idle');
  const [isPending, setIsPending] = useState(false);
  const stakeAttemptRef = useRef<CurationStakeAttempt | null>(null);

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
      if (!walletAddress) {
        throw new Error('지갑 연결에 실패했습니다.');
      }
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

  const stake = useCallback(
    async ({
      postId,
      details,
      amountAtomic,
    }: {
      postId: string;
      details: PostCurationDetails;
      amountAtomic: string;
    }): Promise<Hex> => {
      if (isPending) {
        throw new Error('이미 큐레이트 트랜잭션을 처리하고 있습니다.');
      }
      if (!details.enabled || !details.limits || details.limits.paused) {
        throw new Error(
          details.disabledReason || '현재 이 큐레이션 풀에 스테이크할 수 없습니다.',
        );
      }
      if (!details.account) {
        throw new Error('GIWA Sepolia에 등록된 EOA 지갑이 필요합니다.');
      }
      if (
        details.position?.chain?.state === 'ACTIVE' ||
        details.position?.chain?.state === 'WITHDRAWING'
      ) {
        throw new Error('이 지갑은 이미 큐레이션 포지션을 보유하고 있습니다.');
      }

      setIsPending(true);
      try {
        const walletAddress = await ensureWallet(details);

        const now = Date.now();
        const previousAttempt = stakeAttemptRef.current ?? readStoredStakeAttempt();
        let stakeAttempt = previousAttempt;
        if (
          !stakeAttempt ||
          stakeAttempt.postId !== postId ||
          stakeAttempt.accountId !== details.account.id ||
          stakeAttempt.amountAtomic !== amountAtomic ||
          (stakeAttempt.expiresAt !== null && stakeAttempt.expiresAt <= now)
        ) {
          stakeAttempt = {
            postId,
            accountId: details.account.id,
            amountAtomic,
            idempotencyKey: globalThis.crypto.randomUUID(),
            expiresAt: null,
          };
        }
        stakeAttemptRef.current = stakeAttempt;
        storeStakeAttempt(stakeAttempt);

        setStep('authorizing');
        const authorizationResponse = await createStakeAuthorization(postId, {
          accountId: details.account.id,
          amountAtomic,
          idempotencyKey: stakeAttempt.idempotencyKey,
        });
        if (authorizationResponse.ok === false) {
          const error = apiError(
            authorizationResponse,
            '스테이크 authorization 발급에 실패했습니다.',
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
        if (
          authorization.network.chainId !== details.network.chainId ||
          authorization.contracts.vaultAddress.toLowerCase() !==
            details.contracts.vaultAddress.toLowerCase() ||
          authorization.directStake.to.toLowerCase() !==
            details.contracts.vaultAddress.toLowerCase() ||
          authorization.stakeWithPermit.to.toLowerCase() !==
            details.contracts.vaultAddress.toLowerCase()
        ) {
          throw new Error('큐레이션 계약 정보가 상세 조회 결과와 일치하지 않습니다.');
        }

        let data: Hex;
        if (authorization.directStake.available && authorization.directStake.data) {
          data = authorization.directStake.data;
        } else {
          const permit = authorization.permit.typedData;
          if (
            permit.message.owner.toLowerCase() !== walletAddress.toLowerCase() ||
            permit.message.spender.toLowerCase() !==
              authorization.contracts.vaultAddress.toLowerCase() ||
            permit.domain.verifyingContract?.toLowerCase() !==
              authorization.contracts.tokenAddress.toLowerCase()
          ) {
            throw new Error(
              'Permit 서명 정보의 지갑 또는 토큰 주소가 일치하지 않습니다.',
            );
          }

          setStep('signing-permit');
          const permitSignature = await signTypedDataAsync({
            account: walletAddress,
            domain: permit.domain,
            types: permit.types,
            primaryType: permit.primaryType,
            message: {
              owner: permit.message.owner,
              spender: permit.message.spender,
              value: BigInt(permit.message.value),
              nonce: BigInt(permit.message.nonce),
              deadline: BigInt(permit.message.deadline),
            },
          });
          const signature = parseSignature(permitSignature);
          const v = Number(signature.v ?? BigInt(signature.yParity + 27));
          const stakeArgs = authorization.stakeWithPermit.args;
          data = encodeFunctionData({
            abi: CURATION_VAULT_STAKE_ABI,
            functionName: 'stakeWithPermit',
            args: [
              stakeArgs.postId,
              stakeArgs.creator,
              BigInt(stakeArgs.amount),
              BigInt(stakeArgs.deadline),
              stakeArgs.nonce,
              stakeArgs.signature,
              BigInt(stakeArgs.permitDeadline),
              v,
              signature.r,
              signature.s,
            ],
          });
        }

        setStep('submitting');
        const txHash = await sendTransactionAsync({
          account: walletAddress,
          chainId: details.network.chainId,
          to: authorization.directStake.to,
          data,
        });

        setStep('reporting');
        const reportResponse = await reportCurationStakeTransaction(postId, {
          accountId: details.account.id,
          txHash,
          authorizationId: authorization.authorizationId,
        });
        if (reportResponse.ok === false) {
          throw apiError(
            reportResponse,
            `트랜잭션은 제출되었지만 서버 보고에 실패했습니다. tx: ${txHash}`,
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
          throw new Error('지갑 요청이 취소되었습니다.');
        }
        throw error;
      } finally {
        setIsPending(false);
      }
    },
    [ensureWallet, isPending, sendTransactionAsync, signTypedDataAsync],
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
