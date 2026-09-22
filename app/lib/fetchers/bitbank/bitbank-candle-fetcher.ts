import { getNowTz } from '~/.server/lib/utils';
import type { ItemsData } from '~/common/types';
import { fetchJson } from '~/lib/utils';

import { BITBANK_API_URL, checkBitbankError } from './bitbank-util';
import type { BitbankCandle, BitbankCandleType } from './types/bitbank-ticker';

// * 캔들스틱 조회
// NOTE: 요청 파라미터 날짜로부터 과거에서 오름차순으로 데이터 반환됨
// https://github.com/bitbankinc/bitbank-api-docs/blob/master/public-api.md#candlestick
export const fetchBitbankCandles = async (
  pair: string,
  type: BitbankCandleType,
  signal?: AbortSignal,
) => {
  const isYYYY = ['4hour', '8hour', '12hour', '1day', '1week', '1month'].includes(type);
  const today = getNowTz('Asia/Tokyo');
  const path = `/${pair}/candlestick/${type}/${isYYYY ? today.format('YYYY') : today.format('YYYYMMDD')}`;
  // YYYY 단위 캔들스틱은 날짜 구분 없으므로 1회 조회
  if (isYYYY) {
    const data = await fetchJson(`${BITBANK_API_URL}${path}`, { method: 'GET', signal });
    checkBitbankError(data);
    const result: ItemsData<BitbankCandle> = {
      total: data.data.candlestick[0].ohlcv.length,
      items: data.data.candlestick[0].ohlcv,
    };
    return result;
  }
  // 아닌 경우 어제와 오늘 함께 조회
  const yesterday = today.clone().subtract(1, 'day');
  const yPath = `/${pair}/candlestick/${type}/${yesterday.format('YYYYMMDD')}`;
  const [yData, tData] = await Promise.all([
    fetchJson(`${BITBANK_API_URL}${yPath}`, { method: 'GET', signal }),
    fetchJson(`${BITBANK_API_URL}${path}`, { method: 'GET', signal }),
  ]);
  checkBitbankError(yData);
  checkBitbankError(tData);
  const items = [...yData.data.candlestick[0].ohlcv, ...tData.data.candlestick[0].ohlcv];
  const result: ItemsData<BitbankCandle> = {
    total: items.length,
    items,
  };
  return result;
};
