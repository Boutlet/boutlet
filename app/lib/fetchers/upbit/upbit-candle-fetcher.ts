import type { ItemsData } from '~/common/types';
import { fetchJson, formatQuery } from '~/lib/utils';

import type {
  UpbitCandle,
  UpbitCandleMinUnit,
  UpbitCandleTimeframe,
} from './types/upbit-candle';
import { checkUpbitError, UPBIT_API_URL } from './upbit-utils';

// * 캔들 조회
// https://docs.upbit.com/kr/reference/list-candles-seconds
interface FetchUpbitCandlesArgs {
  signal?: AbortSignal;
  timeframe: UpbitCandleTimeframe;
  unit?: UpbitCandleMinUnit;
  market: string;
  to?: string;
  count?: number;
}

export const fetchUpbitCandles = async ({
  signal,
  timeframe,
  unit,
  market,
  to,
  count = 200,
}: FetchUpbitCandlesArgs) => {
  let path = `/v1/candles/${timeframe}`;
  if (unit) {
    path = path.concat(`/${unit}`);
  }
  const query = formatQuery({
    market,
    to,
    count,
  });
  const data = await fetchJson(`${UPBIT_API_URL}${path}?${query}`, {
    method: 'GET',
    signal,
  });
  checkUpbitError(data);

  const result: ItemsData<UpbitCandle> = {
    total: data.length,
    items: data,
  };
  return result;
};
