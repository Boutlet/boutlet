import assert from 'node:assert/strict';
import test from 'node:test';

import { Exchange, ExchangeType } from '~/common/constants';

import { getMarketExchangeUrl } from './exchange-link';
import { MARKET_VENUES } from './queries';

const market = {
  exchange: Exchange.UPBIT,
  type: ExchangeType.SPOT,
  base: 'BTC',
  quote: 'KRW',
};

test('every selectable venue opens the same spot-market URL as V1', () => {
  const expected: Record<string, string> = {
    upbit: 'https://upbit.com/exchange?code=CRIX.UPBIT.KRW-BTC',
    bithumb: 'https://www.bithumb.com/react/trade/order/BTC-KRW',
    coinbase: 'https://www.coinbase.com/advanced-trade/spot/BTC-USD',
    binance: 'https://www.binance.com/en/trade/BTC_USDT?type=spot',
    kraken: 'https://pro.kraken.com/app/trade/BTC-USD',
    okx: 'https://www.okx.com/trade-spot/BTC-USDT',
    bitbank: 'https://app.bitbank.cc/trade/btc_jpy',
  };
  for (const venue of MARKET_VENUES) {
    assert.ok(expected[venue.exchange], `Missing exchange fixture: ${venue.exchange}`);
    assert.equal(
      getMarketExchangeUrl({
        ...market,
        ...venue,
        exchange: venue.exchange as Exchange,
      }),
      expected[venue.exchange],
    );
  }
});

test('URLs use the ticker pair and preserve each exchange pair convention', () => {
  assert.equal(
    getMarketExchangeUrl({ ...market, base: 'eth', quote: 'btc' }),
    'https://upbit.com/exchange?code=CRIX.UPBIT.BTC-ETH',
  );
  assert.equal(
    getMarketExchangeUrl({
      ...market,
      exchange: Exchange.BITBANK,
      base: 'ETH',
      quote: 'JPY',
    }),
    'https://app.bitbank.cc/trade/eth_jpy',
  );
});

test('absent, unsupported, non-spot, and malformed markets have no external URL', () => {
  assert.equal(getMarketExchangeUrl(null), null);
  assert.equal(getMarketExchangeUrl(undefined), null);
  assert.equal(getMarketExchangeUrl({ ...market, exchange: Exchange.UNISWAP }), null);
  assert.equal(getMarketExchangeUrl({ ...market, type: ExchangeType.FUTURES }), null);
  for (const symbol of ['', ' ', 'BTC/USDT', 'BTC?type=futures', '../BTC', 'BTC#ETH']) {
    assert.equal(getMarketExchangeUrl({ ...market, base: symbol }), null);
    assert.equal(getMarketExchangeUrl({ ...market, quote: symbol }), null);
  }
});
