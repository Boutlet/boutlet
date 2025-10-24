import { useMemo } from 'react';

type BitcoinBlock = {
  id: string;
  height: number;
  timestamp: number;
};

/**
 * 최근 블록들의 평균 생성 시간을 계산하는 커스텀 훅
 * @param blocks mempool.js에서 받아온 블록 리스트 (최신순 배열)
 * @param limit 계산에 사용할 최대 블록 개수 (기본값 10)
 * @returns 평균 블록 생성 시간 (초 단위, number)
 */
export function useBitcoinAvgBlockTime(blocks: BitcoinBlock[], limit = 10) {
  const averageBlockTime = useMemo(() => {
    if (!blocks || blocks.length < 2) return null;

    // 최신순 배열이므로, 상위 limit개만 사용
    const limited = blocks.slice(0, limit);

    // height 기준 오름차순으로 정렬 (오래된 → 최신)
    const sorted = [...limited].sort((a, b) => a.height - b.height);

    // 인접 블록 간 timestamp 차이 계산
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = sorted[i].timestamp - sorted[i - 1].timestamp;
      if (diff > 0) intervals.push(diff);
    }

    if (intervals.length === 0) return null;

    // 조정 값 추가
    intervals.push(...Array.from({ length: limit * 2 }, () => 600));

    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    return Math.round(avg);
  }, [blocks, limit]);

  return averageBlockTime;
}
