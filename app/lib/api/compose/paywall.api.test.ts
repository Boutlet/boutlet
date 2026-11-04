import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CURATION_REVENUE_POLICY } from '~/lib/curation-revenue-policy';

import { ComposeRequestError } from './compose.api';
import { getPaywallCapabilities, parsePaywallCapabilities } from './paywall.api';

const currency = {
  id: 'giwa-sepolia:tUSDC',
  network: 'giwa-sepolia',
  networkLabel: 'GIWA Sepolia',
  tokenSymbol: 'tUSDC',
  tokenDecimals: 6,
  testnet: true,
};

test('loads an authenticated server-owned currency list without a hardcoded token fallback', async (t) => {
  const futureCurrency = {
    ...currency,
    id: 'giwa-sepolia:TEST',
    tokenSymbol: 'TEST',
    tokenDecimals: 18,
  };
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ currencies: [currency, futureCurrency], maxOptions: 3 }),
  );
  const result = await getPaywallCapabilities();
  assert.deepEqual(result.currencies, [currency, futureCurrency]);
  const [url, options] = fetch.mock.calls[0].arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.equal(url, '/api/posts/paywall-capabilities');
  assert.equal(options.credentials, 'include');
  assert.equal(options.cache, 'no-store');
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 503 }));
  await assert.rejects(getPaywallCapabilities(), ComposeRequestError);
});

test('rejects ambiguous rails and invalid decimals; an empty list disables creation', () => {
  assert.deepEqual(
    parsePaywallCapabilities({
      currencies: [currency],
      maxOptions: 8,
      revenuePolicy: CURATION_REVENUE_POLICY,
    }).revenuePolicy,
    CURATION_REVENUE_POLICY,
  );
  assert.throws(
    () =>
      parsePaywallCapabilities({
        currencies: [currency],
        maxOptions: 8,
        revenuePolicy: { ...CURATION_REVENUE_POLICY, curatorBps: 0 },
      }),
    TypeError,
  );
  assert.equal(
    parsePaywallCapabilities({ currencies: [currency], maxOptions: 8 }).maxOptions,
    8,
  );
  assert.throws(
    () => parsePaywallCapabilities({ currencies: [currency], maxOptions: 9 }),
    TypeError,
  );
  assert.deepEqual(
    parsePaywallCapabilities({ currencies: [], maxOptions: 3 }).currencies,
    [],
  );
  for (const currencies of [
    [currency, currency],
    [{ ...currency, tokenDecimals: -1 }],
    [{ ...currency, tokenDecimals: 6.5 }],
    [{ ...currency, tokenSymbol: '' }],
  ])
    assert.throws(
      () => parsePaywallCapabilities({ currencies, maxOptions: 3 }),
      TypeError,
    );
});

test('does not accept a capability response from a cancelled session', async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async () => {
    controller.abort();
    return Response.json({ currencies: [currency], maxOptions: 3 });
  });
  await assert.rejects(getPaywallCapabilities(controller.signal), { name: 'AbortError' });
});
