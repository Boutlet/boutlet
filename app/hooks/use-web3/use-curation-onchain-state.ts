import { useCallback, useEffect, useRef, useState } from 'react';
import { usePublicClient } from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { type CurationOnchainState, readCurationOnchainState } from '~/lib/web3/curation';

export function useCurationOnchainState(args: {
  details: PostCurationDetails | null;
  enabled: boolean;
}) {
  const publicClient = usePublicClient({ chainId: giwaSepolia.id });
  const requestIdRef = useRef(0);
  const [state, setState] = useState<CurationOnchainState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!args.enabled || !args.details || !publicClient) return null;

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    setState(null);
    try {
      const nextState = await readCurationOnchainState(publicClient, args.details);
      if (requestId === requestIdRef.current) {
        setState(nextState);
      }
      return nextState;
    } catch (cause) {
      const nextError =
        cause instanceof Error
          ? cause
          : new Error('온체인 큐레이션 상태 조회에 실패했습니다.');
      if (requestId === requestIdRef.current) {
        setState(null);
        setError(nextError);
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [args.details, args.enabled, publicClient]);

  useEffect(() => {
    if (!args.enabled || !args.details) {
      requestIdRef.current += 1;
      setState(null);
      setError(null);
      setIsLoading(false);
      return;
    }
    void refetch();
  }, [args.details, args.enabled, refetch]);

  return {
    state,
    isLoading,
    error,
    refetch,
  };
}
