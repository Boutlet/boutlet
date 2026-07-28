import { useCallback, useRef, useState } from 'react';
import {
  encodeFunctionData,
  type Hex,
  parseSignature,
  UserRejectedRequestError,
} from 'viem';
import {
  injected,
  useConnect,
  useConnection,
  useConnectors,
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
import type {
  PostCurationDetails,
  StakeAuthorizationResult,
} from '~/lib/api/curation/types/curation.types';
import {
  assertCurationPoolCreator,
  CURATION_VAULT_ABI,
  getCurationContractContext,
  readCurationOnchainState,
  simulateCurationStake,
} from '~/lib/web3/curation';
import { checkConnectors } from '~/lib/web3/wagmi';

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

function assertStakeAuthorization(args: {
  authorization: StakeAuthorizationResult;
  amountAtomic: bigint;
  details: PostCurationDetails;
  walletAddress: `0x${string}`;
  blockTimestampSeconds: bigint;
}) {
  const { authorization, amountAtomic, details, walletAddress } = args;
  const context = getCurationContractContext(details);
  const stakeArgs = authorization.stakeWithPermit.args;
  const signedStake = authorization.stakeAuthorization.typedData.message;

  if (
    authorization.network.chainId !== context.chainId ||
    authorization.contracts.vaultAddress.toLowerCase() !==
      context.vaultAddress.toLowerCase() ||
    authorization.contracts.tokenAddress.toLowerCase() !==
      context.tokenAddress.toLowerCase() ||
    authorization.directStake.to.toLowerCase() !== context.vaultAddress.toLowerCase() ||
    authorization.stakeWithPermit.to.toLowerCase() !==
      context.vaultAddress.toLowerCase() ||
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
    throw new Error('큐레이션 Stake authorization 정보가 일치하지 않습니다.');
  }
}

export function useCurationStake() {
  const connection = useConnection();
  const connectors = useConnectors();
  const publicClient = usePublicClient({ chainId: giwaSepolia.id });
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

  const stake = useCallback(
    async ({
      postId,
      details,
      amountAtomic: amountAtomicInput,
    }: {
      postId: string;
      details: PostCurationDetails;
      amountAtomic: string;
    }): Promise<Hex> => {
      if (isPending) {
        throw new Error('이미 큐레이트 트랜잭션을 처리하고 있습니다.');
      }
      if (!details.enabled) {
        throw new Error(
          details.disabledReason || '현재 이 큐레이션 풀에 스테이크할 수 없습니다.',
        );
      }
      if (!details.account) {
        throw new Error('GIWA Sepolia에 등록된 EOA 지갑이 필요합니다.');
      }
      if (!publicClient) {
        throw new Error('GIWA Sepolia 온체인 클라이언트를 초기화하지 못했습니다.');
      }

      const amountAtomic = BigInt(amountAtomicInput);
      setIsPending(true);
      try {
        const walletAddress = await ensureWallet(details);
        setStep('authorizing');

        const onchain = await readCurationOnchainState(publicClient, details);
        const context = getCurationContractContext(details);
        assertCurationPoolCreator(onchain, context.creatorAddress);

        if (!onchain.account || !onchain.position) {
          throw new Error('큐레이션 지갑의 온체인 상태를 확인할 수 없습니다.');
        }
        if (onchain.limits.paused) {
          throw new Error('현재 큐레이션 스테이킹이 일시 중지되어 있습니다.');
        }
        if (
          amountAtomic < onchain.limits.minStakeAtomic ||
          amountAtomic > onchain.limits.maxStakePerPositionAtomic
        ) {
          throw new Error('스테이크 수량이 온체인 허용 범위를 벗어났습니다.');
        }
        if (onchain.position.state !== 'NONE') {
          throw new Error('이 지갑은 이미 큐레이션 포지션을 보유하고 있습니다.');
        }
        if (onchain.account.balanceAtomic < amountAtomic) {
          throw new Error('스테이크에 필요한 토큰 잔액이 부족합니다.');
        }

        const now = Date.now();
        const previousAttempt = stakeAttemptRef.current ?? readStoredStakeAttempt();
        let stakeAttempt = previousAttempt;
        if (
          !stakeAttempt ||
          stakeAttempt.postId !== postId ||
          stakeAttempt.accountId !== details.account.id ||
          stakeAttempt.amountAtomic !== amountAtomicInput ||
          (stakeAttempt.expiresAt !== null && stakeAttempt.expiresAt <= now)
        ) {
          stakeAttempt = {
            postId,
            accountId: details.account.id,
            amountAtomic: amountAtomicInput,
            idempotencyKey: globalThis.crypto.randomUUID(),
            expiresAt: null,
          };
        }
        stakeAttemptRef.current = stakeAttempt;
        storeStakeAttempt(stakeAttempt);

        const authorizationResponse = await createStakeAuthorization(postId, {
          accountId: details.account.id,
          amountAtomic: amountAtomicInput,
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
        assertStakeAuthorization({
          authorization,
          amountAtomic,
          details,
          walletAddress,
          blockTimestampSeconds: onchain.blockTimestampSeconds,
        });

        const stakeArgs = authorization.stakeWithPermit.args;
        const commonStakeArgs = [
          stakeArgs.postId,
          stakeArgs.creator,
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
            });
          } catch {
            throw new Error('Stake 트랜잭션 온체인 시뮬레이션에 실패했습니다.');
          }
          data = encodeFunctionData({
            abi: CURATION_VAULT_ABI,
            functionName: 'stake',
            args: commonStakeArgs,
          });
        } else {
          const permitTemplate = authorization.permit.template;
          if (
            permitTemplate.message.owner.toLowerCase() !== walletAddress.toLowerCase() ||
            permitTemplate.message.spender.toLowerCase() !==
              context.vaultAddress.toLowerCase() ||
            permitTemplate.domain.verifyingContract?.toLowerCase() !==
              context.tokenAddress.toLowerCase() ||
            Number(permitTemplate.domain.chainId) !== context.chainId ||
            BigInt(permitTemplate.message.value) !== amountAtomic ||
            BigInt(permitTemplate.message.deadline) !== BigInt(stakeArgs.permitDeadline)
          ) {
            throw new Error(
              'Permit 서명 정보의 지갑 또는 토큰 주소가 일치하지 않습니다.',
            );
          }

          setStep('signing-permit');
          const permitSignature = await signTypedDataAsync({
            account: walletAddress,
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
          });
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
            });
          } catch {
            throw new Error('stakeWithPermit 트랜잭션 온체인 시뮬레이션에 실패했습니다.');
          }
          data = encodeFunctionData({
            abi: CURATION_VAULT_ABI,
            functionName: 'stakeWithPermit',
            args: permitStakeArgs,
          });
        }

        setStep('submitting');
        const txHash = await sendTransactionAsync({
          account: walletAddress,
          chainId: context.chainId,
          to: context.vaultAddress,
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
    [ensureWallet, isPending, publicClient, sendTransactionAsync, signTypedDataAsync],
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
