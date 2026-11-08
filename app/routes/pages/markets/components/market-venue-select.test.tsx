import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ReactElement } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';

import * as presentation from '~/lib/markets/presentation';
import * as queries from '~/lib/markets/queries';
import type { MarketVenue } from '~/lib/markets/types';
import * as priority from '~/lib/markets/venue-priority';

import { loadModule } from '../../../../../tests/helpers/load-module';

function fixture() {
  let currency = 'KRW';
  const { MarketVenueSelect } = loadModule<typeof import('./market-controls')>(
    new URL('./market-controls.tsx', import.meta.url),
    {
      'react/jsx-runtime': jsxRuntime,
      'lucide-react': {},
      '~/components/ui/primitives/avatar': {},
      '~/components/ui/primitives/button': {},
      '~/components/ui/primitives/select': {},
      '~/components/ui/primitives/toast': {},
      '~/components/ui/svg-renderer': {},
      '~/hooks/use-currency': { useCurrency: () => [currency] },
      '~/lib/i18n': {
        useUiLanguage: () => 'ko',
        useUiTranslation: () => (key: string) => key,
      },
      '~/lib/markets/presentation': presentation,
      '~/lib/markets/queries': queries,
      '~/lib/markets/venue-priority': priority,
    },
  );
  const selected: MarketVenue[] = [];
  const venue = { exchange: 'binance', quote: 'USDT' };
  return {
    selected,
    render: (nextCurrency: string, venues?: MarketVenue[]) => {
      currency = nextCurrency;
      return MarketVenueSelect({
        venue,
        venues,
        onChange: (next) => selected.push(next),
      }) as ReactElement<{
        value: string;
        options: { value: string; label: string }[];
        onChange: (value: string) => void;
      }>;
    },
  };
}

it('reorders the market selector after fiat changes while retaining an explicit selected venue', () => {
  const f = fixture();
  for (const [currency, first] of [
    ['KRW', 'upbit:KRW'],
    ['JPY', 'bitbank:JPY'],
    ['USD', 'coinbase:USD'],
  ]) {
    const selector = f.render(currency);
    assert.equal(selector.props.value, 'binance:USDT');
    assert.equal(selector.props.options[0].value, first);
    assert.equal(selector.props.options.length, 7);
    selector.props.onChange(first);
    assert.equal(f.selected.at(-1)?.exchange, first.split(':')[0]);
  }
});

it('only offers available asset pairs, sorts them by fiat, and returns the native quote', () => {
  const f = fixture();
  const venues = [
    { exchange: 'binance', quote: 'USDT' },
    { exchange: 'coinbase', quote: 'USD' },
    { exchange: 'bithumb', quote: 'KRW' },
  ];
  const selector = f.render('JPY', venues);
  assert.deepEqual(
    selector.props.options.map((item) => item.value),
    ['coinbase:USD', 'binance:USDT', 'bithumb:KRW'],
  );
  selector.props.onChange('binance:USDT');
  selector.props.onChange('upbit:KRW');
  assert.deepEqual(f.selected, [{ exchange: 'binance', quote: 'USDT' }]);
  assert.equal(venues[0].exchange, 'binance');
});
