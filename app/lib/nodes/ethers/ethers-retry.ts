import type { AbstractProvider } from 'ethers';

import type { Network } from '~/common/network';

import { evmProvider, evmProviderFromPools } from './ethers';

type EvmProvider = AbstractProvider;

type RetryOptions<A extends unknown[]> = {
  /** 실패 시 대체로 호출할 함수(시그니처 동일). 미지정 시 동일 함수로 재시도 */
  fallbackFn?: (provider: EvmProvider, ...args: A) => Promise<any>;
  /** 재시도 로그 훅 */
  onRetry?: (err: unknown) => void;
  /** 특정 에러에만 재시도하고 싶을 때 필터 */
  retryIf?: (err: unknown) => boolean;
};

/**
 * 풀에서 만든 provider로 1차 시도 → 실패 시 기본 provider로 1회 재시도
 * - 인자로 받는 함수는 반드시 (provider, ...args) 시그니처여야 함
 */
export async function withEvmProviderRetry<T, A extends unknown[]>(
  network: Network,
  fn: (provider: EvmProvider, ...args: A) => Promise<T>,
  args: A,
  opts: RetryOptions<A> = {},
): Promise<T> {
  const { fallbackFn, onRetry, retryIf } = opts;

  // 1) 풀 기반 provider로 시도
  const primary = await evmProviderFromPools(network);
  try {
    return await fn(primary, ...args);
  } catch (err) {
    if (retryIf && !retryIf(err)) throw err;
    onRetry?.(err);
    // 2) 기본 provider로 대체 시도
    const fallbackProvider = evmProvider(network);
    const callee = (fallbackFn ?? fn) as (p: EvmProvider, ...a: A) => Promise<T>;
    return await callee(fallbackProvider, ...args);
  }
}

/** 네트워크를 고정해 호출 편의성을 높인 커리 도우미 */
export const bindEvmRetry =
  (network: Network) =>
  <T, A extends unknown[]>(
    fn: (provider: EvmProvider, ...args: A) => Promise<T>,
    opts?: RetryOptions<A>,
  ) =>
  (...args: A) =>
    withEvmProviderRetry<T, A>(network, fn, args, opts);
