import { useMemo } from 'react';

import type { ClientEvmBlock } from '../../types/explorer';

export function useEvmAvgNetworkLoad(blocks: ClientEvmBlock[], limit = 10) {
  const averageNetworkLoad = useMemo(() => {
    if (!blocks || blocks.length < 2) return null;
    const filteredBlocks = blocks.filter((b) => b && b.number && b.gasUsed && b.gasLimit);

    // 최신순 배열이므로, 상위 limit개만 사용
    const limited = filteredBlocks.slice(0, limit);

    // height 기준 오름차순으로 정렬 (오래된 → 최신)
    const sorted = [...limited].sort((a, b) => (a?.number ?? 0) - (b?.number ?? 0));

    // 블록 가스 사용량 계산
    const gasUsedPercents: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const gasUsed = (sorted[i]?.gasUsed ?? 0) / (sorted[i]?.gasLimit ?? 1);
      gasUsedPercents.push(gasUsed);
    }

    if (gasUsedPercents.length === 0) return null;

    const avg = gasUsedPercents.reduce((a, b) => a + b, 0) / gasUsedPercents.length;
    return Math.round(avg * 100);
  }, [blocks, limit]);

  return averageNetworkLoad;
}
