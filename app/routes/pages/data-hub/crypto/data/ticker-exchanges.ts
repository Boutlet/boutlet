import { Exchange } from '~/common/constants';

import type { ExItem } from '../components/settings/ticker-settings-sheet';

export const TICKER_EXCHANGES: ExItem[] = [
  { id: '1', exchange: Exchange.COINBASE },
  { id: '2', exchange: Exchange.BINANCE },
  { id: '3', exchange: Exchange.UPBIT },
  { id: '4', exchange: Exchange.BITHUMB },
  { id: '5', exchange: Exchange.KRAKEN },
  { id: '6', exchange: Exchange.OKX },
  { id: '7', exchange: Exchange.BITBANK },
];
