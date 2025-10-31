import { useMemo } from 'react';

/** 입력 블록 형태 (EVM) */
export type EvmBlockLite = {
  /** wei 단위 baseFeePerGas */
  baseFeePerGas: bigint | number | string;
  /** 가스 사용량 */
  gasUsed: bigint | number;
  /** 가스 리미트 */
  gasLimit: bigint | number;
};

export type UseEvmFeeRecommendationOptions = {
  /** 분석에 사용할 최대 블록 수 (기본 10) */
  maxBlocks?: number;
  /** 혼잡도 <70% 구간에서 사용할 priority 범위 (Gwei) */
  lowPriorityRangeGwei?: { min: number; max: number };
  /** 혼잡도 70~90% 구간에서 사용할 priority 범위 (Gwei) */
  midPriorityRangeGwei?: { min: number; max: number };
  /** 혼잡도 >=90% 구간에서 사용할 priority 범위 (Gwei) */
  highPriorityRangeGwei?: { min: number; max: number };
  /**
   * maxFeePerGas 상단 버퍼율 결정식 커스터마이즈
   * (기본: 혼잡도에 따라 5%~20%)
   * return 값은 "마지막 baseFee 대비 추가 가산율(예: 0.12 = 12%)"
   */
  maxFeeOverheadChooser?: (avgUsageRatio: number) => number;
};

export type EvmFeeRecommendation = {
  /** 추천 maxFeePerGas (wei) */
  maxFeePerGasWei: bigint;
  /** 추천 priorityFeePerGas (wei) */
  priorityFeePerGasWei: bigint;

  /** 보기 좋은 문자열 (Gwei) */
  maxFeePerGasGwei: string;
  priorityFeePerGasGwei: string;

  /** 참고 지표 */
  avgUsageRatio: number; // 0~1
  trendSlope: number; // 최근 3개 평균 - 직전 3개 평균 (사용률)
  congestionBucket: 'low' | 'mid' | 'high';
  usedBlocks: number;
};

const ONE_GWEI_WEI = 1_000_000_000n;

function toBigIntWei(x: bigint | number | string): bigint {
  if (typeof x === 'bigint') return x;
  if (typeof x === 'number') return BigInt(Math.trunc(x));
  // 문자열이 0x..(hex) 혹은 10진일 수 있음
  return x.startsWith('0x') || x.startsWith('0X') ? BigInt(x) : BigInt(x);
}

function ratio(a: bigint | number, b: bigint | number): number {
  const an = typeof a === 'bigint' ? Number(a) : a;
  const bn = typeof b === 'bigint' ? Number(b) : b;
  if (bn <= 0) return 0;
  return Math.max(0, Math.min(1, an / bn));
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** 선형 보간 */
function lerp(min: number, max: number, t: number) {
  return min + (max - min) * t;
}

/** 소수점 고정 Gwei 출력(최대 6자리, 말단 0 제거) */
function formatGwei(wei: bigint): string {
  const whole = wei / ONE_GWEI_WEI;
  const fracWei = wei % ONE_GWEI_WEI; // 0..999,999,999
  if (fracWei === 0n) return `${whole.toString()} Gwei`;
  const pad = fracWei.toString().padStart(9, '0'); // 9자리
  // 너무 길면 6자리로 자르고 말단 0 제거
  const trimmed = pad.slice(0, 6).replace(/0+$/, '');
  return `${whole.toString()}.${trimmed} Gwei`;
}

/** Gwei → Wei */
function gweiToWei(g: number): bigint {
  // 소수 입력 안전 변환(최대 6~9자리 소수 지원)
  const s = g.toString();
  if (!s.includes('.')) return BigInt(Math.trunc(g)) * ONE_GWEI_WEI;
  const [intPart, fracPartRaw] = s.split('.');
  const fracPart = (fracPartRaw + '000000000').slice(0, 9); // 9자리 고정
  const whole = BigInt(intPart || '0') * ONE_GWEI_WEI;
  const frac = BigInt(fracPart);
  return whole + frac;
}

/**
 * 최근 블록들의 사용률 흐름을 반영하여
 * maxFeePerGas / priorityFeePerGas 권장값을 산출
 */
export function useEvmBestFee(
  blocks: EvmBlockLite[],
  opts: UseEvmFeeRecommendationOptions = {},
): EvmFeeRecommendation | null {
  return useMemo(() => {
    if (!blocks?.length) return null;
    const filteredBlocks = blocks.filter((b) => b && b.gasUsed && b.gasLimit);
    if (filteredBlocks.length === 0) return null;

    const maxBlocks = opts.maxBlocks ?? 10;

    const lowRange = opts.lowPriorityRangeGwei ?? { min: 0.0, max: 0.0 };
    const midRange = opts.midPriorityRangeGwei ?? { min: 0.001, max: 0.01 };
    const highRange = opts.highPriorityRangeGwei ?? { min: 0.01, max: 0.1 };

    const chooseOverhead =
      opts.maxFeeOverheadChooser ??
      ((avg: number) => {
        if (avg >= 0.85) return 0.2; // 매우 혼잡하면 +20%
        if (avg >= 0.6) return 0.12; // 중간 혼잡이면 +12%
        return 0.06; // 저혼잡이면 +6%
      });

    // 최신 블록이 배열의 마지막이라고 가정 (필요 시 정렬)
    const used = filteredBlocks.slice(-maxBlocks);
    const last = used[used.length - 1];

    const lastBaseWei = toBigIntWei(last.baseFeePerGas);

    // 평균 사용률
    const ratios = used.map((b) => ratio(b?.gasUsed ?? 0, b?.gasLimit ?? 1));
    const avgUsage = ratios.reduce((a, b) => a + b, 0) / ratios.length;

    // 간단한 추세(최근 3개 평균 - 그 이전 3개 평균)
    const recent3 = ratios.slice(-3);
    const prev3 = ratios.slice(-6, -3);
    const mean = (arr: number[]) =>
      arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const trendSlope = mean(recent3) - mean(prev3);

    // 혼잡도 버킷
    let bucket: 'low' | 'mid' | 'high' = 'low';
    if (avgUsage >= 0.9) bucket = 'high';
    else if (avgUsage >= 0.7) bucket = 'mid';

    // priority 범위 선택 + 보정(트렌드가 상승이면 상단 근접, 하락이면 하단 근접)
    const range = bucket === 'high' ? highRange : bucket === 'mid' ? midRange : lowRange;

    // t: [0,1] 맵핑. 기본은 버킷 구간 내 선형 스케일, 트렌드로 살짝 가중
    // mid 버킷: 0.7~0.9 → 0~1, high 버킷: 0.9~1.0+ → 0~1, low: 0~0.7 → 0~1
    const tBase = (() => {
      if (bucket === 'high') return clamp((avgUsage - 0.9) / 0.1, 0, 1);
      if (bucket === 'mid') return clamp((avgUsage - 0.7) / 0.2, 0, 1);
      return clamp(avgUsage / 0.7, 0, 1);
    })();

    // 트렌드 가중: ±0.15 범위에서 보정 (상승 추세면 상단 쪽)
    const trendBoost = clamp(trendSlope * 1.5, -0.15, 0.15);
    const t = clamp(tBase + trendBoost, 0, 1);

    const priorityGwei = lerp(range.min, range.max, t);
    const priorityWei = gweiToWei(priorityGwei);

    // maxFeePerGas: 최소 5% 상회 + 혼잡도 기반 오버헤드
    const minRequired = lastBaseWei + (lastBaseWei * 5n) / 100n;
    const overheadPct = chooseOverhead(avgUsage); // 예: 0.12
    const overheadWei =
      (lastBaseWei * BigInt(Math.round(overheadPct * 10_000))) / 10_000n; // 사소한 반올림
    let maxFeeWei = lastBaseWei + overheadWei;

    if (maxFeeWei < minRequired) {
      maxFeeWei = minRequired;
    }
    // priority 가 maxFee보다 클 일은 없도록 (희박하지만 안전장치)
    if (priorityWei >= maxFeeWei) {
      // priority가 너무 크면 maxFee를 priority보다 약간 높게 올림(1 Gwei 여유)
      maxFeeWei = priorityWei + ONE_GWEI_WEI;
      // 그리고 여전히 5% 규칙 보장
      if (maxFeeWei < minRequired) maxFeeWei = minRequired;
    }

    return {
      maxFeePerGasWei: maxFeeWei,
      priorityFeePerGasWei: priorityWei,
      maxFeePerGasGwei: formatGwei(maxFeeWei),
      priorityFeePerGasGwei: formatGwei(priorityWei),
      avgUsageRatio: avgUsage,
      trendSlope,
      congestionBucket: bucket,
      usedBlocks: used.length,
    };
    // 객체 안정성: 외부에서 매번 새 옵션 객체를 넘긴다면 필요시 deps 최적화
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(blocks), JSON.stringify(opts)]);
}
