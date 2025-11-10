import { useEffect, useState } from 'react';

import type { Network } from '~/common/network';
import {
  evmTokenMetadata,
  type TokenMetadata,
} from '~/lib/nodes/ethers/ethers-contracts';
import { withEvmProviderRetry } from '~/lib/nodes/ethers/ethers-retry';

interface UseTokenMetadataArgs {
  network: Network;
  contracts: string[];
}

export const useTokenMetadata = (
  args: UseTokenMetadataArgs,
  type: 'ERC20' | 'ERC721',
) => {
  const [metadata, setMetadata] = useState<TokenMetadata[] | null>(null);
  const fetcher = async ({ network, contracts }: UseTokenMetadataArgs) => {
    const uniqueContracts = Array.from(new Set(contracts));
    const data = await Promise.all(
      uniqueContracts.map((address) =>
        withEvmProviderRetry(network, evmTokenMetadata, [type, address]),
      ),
    );
    document.startViewTransition(() => {
      setMetadata(data);
    });
    return data;
  };

  useEffect(() => {
    if (args.contracts.length === 0) return;
    fetcher(args).catch((err) => {
      console.error('Failed to fetch ERC-20 metadata:', err);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => {
    if (args.contracts.length === 0) setMetadata(null);
    fetcher(args).catch((err) => {
      console.error('Failed to fetch ERC-20 metadata:', err);
    });
  };

  return [metadata, refresh] as const;
};
