import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
dayjs.extend(utc);

import type { CryptoTicker } from '~/hooks/use-tickers/types/crypto-tickers.types';
import type { CommonCandle } from '~/lib/fetchers/common/common-candle-fetcher';
import type { CommonCandleUnit } from '~/lib/fetchers/common/types/types';

let timeoutId: NodeJS.Timeout | null = null;

// 쓰로틀 세터
const throttleSetCandle = (
  lastCandle: CommonCandle,
  setter: (value: React.SetStateAction<CommonCandle[]>) => void,
  delay: number,
) => {
  return () => {
    if (!timeoutId) {
      timeoutId = setTimeout(() => {
        if (lastCandle) {
          setter((prev) => [...prev.slice(0, -1), lastCandle]);
          timeoutId = null;
        }
      }, delay);
    }
  };
};

let addTimeoutId: NodeJS.Timeout | null = null;
let preventTimeoutId: NodeJS.Timeout | null = null;

// 쓰로틀 세터
const throttleAddCandle = (
  addCandle: CommonCandle,
  setter: (value: React.SetStateAction<CommonCandle[]>) => void,
  delay: number,
) => {
  return () => {
    if (!addTimeoutId && !preventTimeoutId) {
      addTimeoutId = setTimeout(() => {
        if (addCandle) {
          setter((prev) => [...prev, addCandle]);
          addTimeoutId = null;
          preventTimeoutId = setTimeout(() => {
            preventTimeoutId = null;
          }, 5_000); // 5초 이내 추가 캔들 생성 방지
        }
      }, delay);
    }
  };
};

type Ms = number;

const UNIT_MS: Record<string, Ms> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '6h': 21_600_000,
  '1d': 86_400_000,
};

const floorToUnit = (ts: number, unitMs: Ms) => Math.floor(ts / unitMs) * unitMs;

export const throttleUpdateCandles = (
  ticker: CryptoTicker,
  unit: CommonCandleUnit,
  lastCandle: CommonCandle | null,
  setCandles: (value: React.SetStateAction<CommonCandle[]>) => void,
) => {
  if (!lastCandle) return;

  const unitMs = UNIT_MS[unit];
  if (!unitMs) return; // 안전장치 (요구: 6h까지만)

  const t = dayjs().utc().valueOf();
  const curBucketTs = floorToUnit(t, unitMs);
  const lastBucketTs = floorToUnit(lastCandle.timestamp, unitMs);

  // 버킷 넘어감: 새 캔들 생성
  if (curBucketTs > lastBucketTs) {
    const addCandle: CommonCandle = {
      ...lastCandle,
      open: ticker.lastPrice,
      high: ticker.lastPrice,
      low: ticker.lastPrice,
      close: ticker.lastPrice,
      volume: 0,
      timestamp: curBucketTs,
    };
    throttleAddCandle(addCandle, setCandles, 1_000)();
  } else if (curBucketTs === lastBucketTs) {
    // 같은 버킷: 마지막 캔들만 갱신(고/저/종)
    const lp = ticker.lastPrice;
    const newHigh = lp > lastCandle.high ? lp : lastCandle.high;
    const newLow = lp < lastCandle.low ? lp : lastCandle.low;
    if (newHigh / newLow > 30 || lastCandle.close / lp > 30) return; // 이상치 방지

    // 변화 없음 -> 상태 그대로(리렌더 방지)
    if (
      newHigh === lastCandle.high &&
      newLow === lastCandle.low &&
      lp === lastCandle.close
    ) {
      return;
    }

    const updatedCandle: CommonCandle = {
      ...lastCandle,
      high: newHigh,
      low: newLow,
      close: lp,
    };
    throttleSetCandle(updatedCandle, setCandles, 300)();
  }
};
