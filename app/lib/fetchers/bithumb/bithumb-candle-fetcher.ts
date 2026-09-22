import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import { BITHUMB_API_URL, checkBithumbError } from './bithumb-util';
import type {
  BithumbCandle,
  BithumbCandleMinUnit,
  BithumbCandleTimeframe,
} from './types/bithumb-candle';

// * 캔들 조회
// https://apidocs.bithumb.com/reference/%EB%B6%84minute-%EC%BA%94%EB%93%A4-1
interface FetchBithumbCandlesArgs {
  signal?: AbortSignal;
  timeframe: BithumbCandleTimeframe;
  unit?: BithumbCandleMinUnit;
  market: string;
  to?: string;
  count?: number;
}

export const fetchBithumbCandles = async ({
  signal,
  timeframe,
  unit,
  market,
  to,
  count = 200,
}: FetchBithumbCandlesArgs) => {
  let path = `/v1/candles/${timeframe}`;
  if (unit) {
    path = path.concat(`/${unit}`);
  }
  const query = formatQuery({
    market,
    to,
    count,
  });
  const data = await fetchJson(`${BITHUMB_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkBithumbError(data);

  const result: ItemsData<BithumbCandle> = {
    total: data.length,
    items: data,
  };
  return result;
};
