import { useMemo } from 'react';

import type { ClientEvmBlock } from '../../types/explorer';

/**
 * 최근 블록들의 평균 생성 시간을 계산하는 커스텀 훅
 */
export function useEvmAvgBlockTime(blocks: ClientEvmBlock[], limit = 10) {
  const averageBlockTime = useMemo(() => {
    if (!blocks || blocks.length < 2) return null;
    const filteredBlocks = blocks.filter((b) => b && b.number && b.timestamp);

    // 최신순 배열이므로, 상위 limit개만 사용
    const limited = filteredBlocks.slice(0, limit);

    // height 기준 오름차순으로 정렬 (오래된 → 최신)
    const sorted = [...limited].sort((a, b) => (a?.number ?? 0) - (b?.number ?? 0));

    // 인접 블록 간 timestamp 차이 계산
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = (sorted[i]?.timestamp ?? 0) - (sorted[i - 1]?.timestamp ?? 0);
      if (diff > 0) intervals.push(diff);
    }

    if (intervals.length === 0) return null;

    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    return Math.round(avg);
  }, [blocks, limit]);

  return averageBlockTime;
}
