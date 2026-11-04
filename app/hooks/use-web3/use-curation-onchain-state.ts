import { useCallback, useEffect, useRef, useState } from 'react';
import type { Address } from 'viem';
import { usePublicClient } from 'wagmi';
import { giwaSepolia } from 'wagmi/chains';

import type { PostCurationDetails } from '~/lib/api/curation/types/curation.types';
import { useUiTranslation } from '~/lib/i18n';
import { type CurationOnchainState, readCurationOnchainState } from '~/lib/web3/curation';

export function useCurationOnchainState(args: {
  details: PostCurationDetails | null;
  enabled: boolean;
  stakeTokenAddress?: Address;
}) {
  const ui = useUiTranslation();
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
    try {
      const nextState = await readCurationOnchainState(publicClient, args.details, {
        stakeTokenAddress: args.stakeTokenAddress,
      });
      if (requestId === requestIdRef.current) {
        setState(nextState);
      }
      return nextState;
    } catch (cause) {
      const nextError =
        cause instanceof Error
          ? cause
          : new Error(ui('wallet.weCouldnTLoadTheOnChainCurationStatus_1c432'));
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
  }, [args.details, args.enabled, args.stakeTokenAddress, publicClient, ui]);

  useEffect(() => {
    if (!args.enabled || !args.details) {
      requestIdRef.current += 1;
      setState(null);
      setError(null);
      setIsLoading(false);
      return;
    }
    setState(null);
    void refetch();
  }, [args.details, args.enabled, refetch]);

  // Vault previews accrue with active-stake time and pause when no curator is active.
  // Poll only while the post is visible; a wallet or transaction is not required.
  useEffect(() => {
    if (!args.enabled || (args.details?.pool.contractVersion ?? 0) < 3) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refetch();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [args.details?.pool.contractVersion, args.enabled, refetch]);

  return {
    state,
    isLoading,
    error,
    refetch,
  };
}
