import { useMemo } from 'react';

import type { ClientEvmBlock } from '../../types/explorer';

/** ==== 기존 타입/유틸 (필요 부분만 재노출) ==== */
export type BlockLike = { baseFeePerGas: bigint; gasUsed: bigint; gasLimit: bigint };

export function toBlockLike(block: ClientEvmBlock): BlockLike {
  return {
    baseFeePerGas: BigInt(block.baseFeePerGas),
    gasUsed: BigInt(block.gasUsed),
    gasLimit: BigInt(block.gasLimit),
  };
}

export function toBlockLikeArray(blocks: ClientEvmBlock[]): BlockLike[] {
  return blocks.map(toBlockLike);
}

export type RecommendOptions = {
  lookback?: number;
  recentPriorityFeeSamplesWei?: bigint[];
  overrideSafetyPct?: number;
  simulateSteps?: number;
};

export type RecommendResult = {
  predictedNextBaseFeeWei: bigint;
  safetyPctApplied: number;
  maxPriorityFeePerGasWei: bigint;
  maxFeePerGasWei: bigint;
  human: {
    predictedNextBaseFeeGwei: number;
    maxPriorityFeePerGasGwei: number;
    maxFeePerGasGwei: number;
  };
};

const GWEI = 1_000_000_000n;
const toGwei = (wei: bigint) => Number(wei) / Number(GWEI);
const fromGwei = (g: number) => BigInt(Math.round(g * 1e9));

function median<T extends bigint | number>(arr: T[]): number {
  if (!arr.length) return 0;
  const a = [...arr].sort((x, y) => Number(x) - Number(y));
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? Number(a[mid]) : (Number(a[mid - 1]) + Number(a[mid])) / 2;
}

function heuristicTipGwei(occ: number): number {
  if (occ <= 0.9) return 0.0;
  if (occ <= 1.1) return 0.01;
  if (occ <= 1.25) return 0.1;
  return 3.0;
}

function safetyPctFromOccupancy(occ: number): number {
  if (occ <= 0.9) return 0.08;
  if (occ <= 1.1) return 0.15;
  return 0.25;
}

function medianOccupancy(blocks: BlockLike[]): number {
  const ratios = blocks.map((b) => {
    const target = Number(b.gasLimit) / 2;
    if (target <= 0) return 0;
    return Number(b.gasUsed) / target;
  });
  return median(ratios);
}

function computeNextBaseFeeWei(
  parentBaseFeeWei: bigint,
  parentGasUsed: bigint,
  parentGasLimit: bigint,
): bigint {
  if (parentBaseFeeWei === 0n) return 0n;
  const elasticityMultiplier = 2n;
  const baseFeeMaxChangeDenominator = 8n;

  const targetGas = parentGasLimit / elasticityMultiplier;
  const gasUsedDelta = parentGasUsed - targetGas;

  const numerator = parentBaseFeeWei * gasUsedDelta;
  const feeDelta = numerator / targetGas / baseFeeMaxChangeDenominator;
  const next = parentBaseFeeWei + feeDelta;

  return next > 0n ? next : 0n;
}

function simulateForwardBaseFeeWei(
  lastBlock: BlockLike,
  recentBlocks: BlockLike[],
  steps: number,
): bigint {
  const occ = medianOccupancy(recentBlocks);
  let base = lastBlock.baseFeePerGas;
  const gasLimit = lastBlock.gasLimit;
  for (let i = 0; i < Math.max(1, steps); i++) {
    const target = gasLimit / 2n;
    const usedApprox = BigInt(
      Math.max(0, Math.min(Number(gasLimit), Math.round(occ * Number(target)))),
    );
    base = computeNextBaseFeeWei(base, usedApprox, gasLimit);
  }
  return base;
}

/** ==== 의존성 지문(fingerprint) 생성: bigint/배열 안전 ==== */
function blocksFingerprint(blocks: BlockLike[], lookback: number): string {
  const recent = blocks.slice(-lookback);
  // bigint는 JSON이 안되므로 문자열로 안전 변환
  return recent
    .map(
      (b) =>
        `${b.baseFeePerGas.toString()}-${b.gasUsed.toString()}-${b.gasLimit.toString()}`,
    )
    .join('|');
}

function optsFingerprint(opts?: RecommendOptions): string {
  if (!opts) return '';
  const { lookback, simulateSteps, overrideSafetyPct, recentPriorityFeeSamplesWei } =
    opts;
  const tipSig = recentPriorityFeeSamplesWei?.map((x) => x.toString()).join(',') ?? '';
  return [
    lookback ?? 10,
    simulateSteps ?? 2,
    overrideSafetyPct ?? 'na',
    tipSig || 'notip',
  ].join('|');
}

/** ==== 커스텀 훅 ==== */
export function useEip1559FeeRecommendation(
  blocks: BlockLike[],
  opts: RecommendOptions = {},
): RecommendResult {
  const lookback = opts.lookback ?? 10;
  const depBlocks = blocksFingerprint(blocks, lookback);
  const depOpts = optsFingerprint(opts);

  return useMemo<RecommendResult>(() => {
    if (!blocks.length) {
      // 안전 기본값
      const tip = fromGwei(0);
      return {
        predictedNextBaseFeeWei: 0n,
        safetyPctApplied: 1.0,
        maxPriorityFeePerGasWei: tip,
        maxFeePerGasWei: tip * 2n,
        human: {
          predictedNextBaseFeeGwei: 0,
          maxPriorityFeePerGasGwei: 0,
          maxFeePerGasGwei: toGwei(tip * 2n),
        },
      };
    }

    const recent = blocks.slice(-lookback);
    const last = recent[recent.length - 1];

    const steps = opts.simulateSteps ?? 2;
    const predictedNextBase = simulateForwardBaseFeeWei(last, recent, steps);

    const occ = medianOccupancy(recent);
    const safetyPct = opts.overrideSafetyPct ?? safetyPctFromOccupancy(occ);

    let tipWei: bigint;
    if (opts.recentPriorityFeeSamplesWei?.length) {
      const medTip = median(opts.recentPriorityFeeSamplesWei);
      const minGwei = 0.0;
      tipWei = fromGwei(Math.max(minGwei, medTip / 1e9));
    } else {
      tipWei = fromGwei(heuristicTipGwei(occ));
    }

    const predictedWithMargin =
      predictedNextBase + BigInt(Math.round(Number(predictedNextBase) * safetyPct));
    const maxFeeWei = predictedWithMargin + tipWei;

    return {
      predictedNextBaseFeeWei: predictedNextBase,
      safetyPctApplied: safetyPct,
      maxPriorityFeePerGasWei: tipWei,
      maxFeePerGasWei: maxFeeWei,
      human: {
        predictedNextBaseFeeGwei: toGwei(predictedNextBase),
        maxPriorityFeePerGasGwei: toGwei(tipWei),
        maxFeePerGasGwei: toGwei(maxFeeWei),
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depBlocks, depOpts]);
}
