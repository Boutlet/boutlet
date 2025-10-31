import { useMemo } from 'react';

import type { ClientEvmBlock } from '../../types/explorer';

export const useEvmTps = (evmBlocks: ClientEvmBlock[]) => {
  return useMemo(() => {
    const valid =
      evmBlocks?.filter(Boolean) ?? ([] as NonNullable<(typeof evmBlocks)[number]>[]);
    if (valid.length < 2) return 0;

    const totalTx = evmBlocks.reduce(
      (acc, block) => acc + Number(block?.transactions?.length ?? 0),
      0,
    );
    const firstTs = Number(valid[0].timestamp);
    const lastTs = Number(valid[valid.length - 1].timestamp);
    const spanSec = Math.max(1, firstTs - lastTs); // 0 방지

    return totalTx / spanSec;
  }, [evmBlocks]);
};
