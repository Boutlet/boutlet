import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { type TestContext } from 'node:test';
import { runInNewContext } from 'node:vm';

import { QueryClient } from '@tanstack/react-query';
import { x402Client } from '@x402/core/client';
import * as x402Http from '@x402/core/http';
import ts from 'typescript';
import { custom, decodeFunctionData, keccak256, parseAbi, toHex } from 'viem';
import { giwaSepolia } from 'wagmi/chains';

import * as fetchUtils from '~/lib/fetch';
import * as sessions from '~/lib/lists/list-session';
import * as reservations from '~/lib/posts/paywall-reservation';

import { BoutletExactEvmScheme } from './utils/boutlet-exact-evm-scheme';
import { buildX402EvmSigner } from './utils/build-x402-signer';
import * as paymentUtils from './utils/paywall-payment';

const target = { postId: 'post-1', key: 'section-1' };
const account = 'reader-1';
const payer = `0x${'11'.repeat(20)}`;
const token = `0x${'22'.repeat(20)}`;
const router = `0x${'33'.repeat(20)}`;
const signature = `0x${'44'.repeat(65)}`;
const settlementNonce = `0x${'77'.repeat(32)}`;
const blockTimestamp = 1800000000n;
const inventoryReservedHint =
  'Other buyers have reserved all remaining units. Check availability again in a moment.';
const option = {
  id: 'option-1',
  isActive: true,
  isDefault: true,
  caip: `eip155:${giwaSepolia.id}` as const,
  tokenAddress: token,
  tokenSymbol: 'tUSDC',
  tokenDecimals: 6,
  priceDisplay: '1',
  priceAtomic: '1000000',
  payTo: router,
};
const requirement = {
  scheme: 'boutlet-exact',
  network: option.caip,
  amount: option.priceAtomic,
  asset: token,
  payTo: router,
  maxTimeoutSeconds: 120,
  extra: {
    name: 'Test USDC',
    version: '1',
    authorizationType: 'ReceiveWithAuthorization',
    nonceScheme: 'boutlet-settlement-v1',
    ...target,
    paywallKey: target.key,
    purchaseId: 'purchase-1',
    creator: payer,
  },
};
const challenge = {
  x402Version: 2 as const,
  resource: {
    url: '/protected',
    description: 'Paid section',
    mimeType: 'application/json',
  },
  accepts: [requirement],
};
const content = {
  filesById: {},
  codeHtmlsById: {},
  paywallsByKey: {
    [target.key]: { ...target, structure: { version: 1, blocks: [] } },
  },
};

type CheckoutTimers = {
  setTimeout: (callback: () => void, delay: number) => number;
  clearTimeout: (timer: number) => void;
};

/** Exercise the production hook, real HTTP header codecs, x402 client registry,
 * safeFetch and payment coordinator. Only React/browser hooks and external
 * wallet/RPC operations are replaced; no real payment or chain call is possible. */
function fixture(
  t: TestContext,
  options: {
    existingAccess?: boolean;
    header?: string | null;
    afterSign?: () => void | Promise<void>;
    timers?: CheckoutTimers;
    response?: (
      url: string,
      signature: string | null,
      init?: RequestInit,
    ) => Response | Promise<Response> | undefined;
  } = {},
) {
  const client = new QueryClient();
  sessions.setListSession(client, { viewerId: account, language: 'en' });
  t.after(() => client.clear());
  const calls = {
    requests: [] as Array<{ url: string; signature: string | null }>,
    decoded: 0,
    connected: 0,
    switched: [] as number[],
    signed: 0,
    typedData: [] as any[],
    rpc: [] as Array<{ method: string; params?: unknown }>,
    toast: [] as Array<{ action: string; type?: string; title?: string }>,
    statuses: [] as string[],
    spendControls: [] as unknown[],
  };
  const sdkClients: x402Client[] = [];
  class TrackingClient extends x402Client {
    constructor() {
      super();
      sdkClients.push(this);
    }
    override setSpendControls(controls: Parameters<x402Client['setSpendControls']>[0]) {
      calls.spendControls.push(JSON.parse(JSON.stringify(controls)));
      return super.setSpendControls(controls);
    }
  }
  let chainId = 1;
  const wallet = {
    address: payer,
    connector: { uid: 'wallet-1', getChainId: async () => chainId },
  };
  const config = {};
  let walletRequestPending = false;
  const assertWallet = (_config: unknown, actual: unknown, requiredChain?: number) => {
    assert.equal(actual, wallet);
    if (requiredChain !== undefined) assert.equal(chainId, requiredChain);
  };
  const walletClient = {
    async signTypedData(args: unknown) {
      calls.typedData.push(args);
      calls.signed++;
      await options.afterSign?.();
      return signature;
    },
  };
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async (url: string, init?: RequestInit) => {
      const payment = new Headers(init?.headers).get('PAYMENT-SIGNATURE');
      calls.requests.push({ url, signature: payment });
      const override = await options.response?.(url, payment, init);
      if (override) return override;
      if (options.existingAccess || payment) return Response.json(content);
      const header =
        options.header === undefined
          ? x402Http.encodePaymentRequiredHeader(challenge)
          : options.header;
      return Response.json(
        { x402Version: 2, error: 'Payment required' },
        {
          status: 402,
          headers: header === null ? {} : { 'PAYMENT-REQUIRED': header },
        },
      );
    },
  );
  const refs: Array<{ current: unknown }> = [];
  const values: unknown[] = [];
  let refIndex = 0;
  let valueIndex = 0;
  const react = {
    useCallback: (callback: unknown) => callback,
    useEffect() {},
    useRef(initial: unknown) {
      const index = refIndex++;
      return refs[index] ?? (refs[index] = { current: initial });
    },
    useState(initial: unknown) {
      const index = valueIndex++;
      if (!(index in values)) values[index] = initial;
      return [
        values[index],
        (next: unknown) => {
          values[index] = typeof next === 'function' ? next(values[index]) : next;
          if (index === 0) calls.statuses.push(String(values[index]));
        },
      ];
    },
  };
  const exports: Record<string, (...args: any[]) => any> = {};
  const source = ts.transpileModule(
    readFileSync(new URL('./use-x402-boutlet-payment.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  runInNewContext(source, {
    exports,
    AbortController,
    Date,
    Error,
    WeakMap,
    JSON,
    setTimeout: options.timers?.setTimeout ?? setTimeout,
    clearTimeout: options.timers?.clearTimeout ?? clearTimeout,
    require(id: string) {
      if (id === 'react') return react;
      if (id === '@tanstack/react-query') return { useQueryClient: () => client };
      if (id === '@x402/core/client') return { x402Client: TrackingClient };
      if (id === '@x402/core/http')
        return {
          ...x402Http,
          decodePaymentRequiredHeader(header: string) {
            calls.decoded++;
            return x402Http.decodePaymentRequiredHeader(header);
          },
        };
      if (id === 'viem')
        return {
          http: () =>
            custom({
              async request({ method, params }) {
                calls.rpc.push({ method, params });
                if (method === 'eth_getBlockByNumber')
                  return {
                    number: '0x10',
                    timestamp: `0x${blockTimestamp.toString(16)}`,
                    transactions: [],
                  };
                if (method === 'eth_call') return settlementNonce;
                throw new Error('Unexpected RPC method: ' + method);
              },
            }),
        };
      if (id === 'wagmi')
        return {
          useConnection: () => ({ status: 'connected', address: payer }),
          useSwitchChain: () => ({
            mutateAsync: async ({ chainId: next }: { chainId: number }) => {
              calls.switched.push(next);
              chainId = next;
            },
          }),
        };
      if (id === '~/components/domain/post/paywall/paywall-reader-copy')
        return {
          usePaywallReaderCopy: () => ({
            serviceUnavailable: 'Payment service unavailable',
            saleEnded: 'Sales have ended',
            contentOpened: 'Content opened',
            cancelled: 'Cancelled',
            inventoryReservedHint,
            inventorySoldOut: 'Sold out',
            reservationExpired: 'Reservation expired',
          }),
        };
      if (id === '~/components/ui/primitives/toast')
        return {
          useToast: () => ({
            add(value: { type: string; title: string }) {
              calls.toast.push({ action: 'add', ...value });
              return 'toast-1';
            },
            update(_id: string, value: { type: string; title: string }) {
              calls.toast.push({ action: 'update', ...value });
            },
            close() {
              calls.toast.push({ action: 'close' });
            },
          }),
        };
      if (id === '~/lib/fetch') return fetchUtils;
      if (id === '~/lib/i18n') return { useUiTranslation: () => (key: string) => key };
      if (id === '~/lib/lists/list-session') return sessions;
      if (id === '~/lib/posts/paywall-reservation') return reservations;
      if (id === '~/lib/web3/wagmi') return { wagmiConfig: config };
      if (id === './use-external-wallet')
        return {
          useExternalWallet: () => ({
            ensureConnection: async () => {
              calls.connected++;
              return wallet;
            },
            beginWalletRequest: () => () => {},
          }),
        };
      if (id === './utils/boutlet-exact-evm-scheme') return { BoutletExactEvmScheme };
      if (id === './utils/build-x402-signer') return { buildX402EvmSigner };
      if (id === './utils/network-utils')
        return {
          getChainByEip155: (network: string) => {
            assert.equal(network, option.caip);
            return giwaSepolia;
          },
        };
      if (id === './utils/paywall-payment') return paymentUtils;
      if (id === './utils/wallet-operation')
        return {
          assertOperationWallet: assertWallet,
          hasPendingOperationWalletRequest: () => walletRequestPending,
          getOperationWalletClient: async (
            _config: unknown,
            current: unknown,
            requiredChain: number,
          ) => {
            assertWallet(_config, current, requiredChain);
            return walletClient;
          },
          requestOperationWallet: async (
            _config: unknown,
            current: unknown,
            _begin: unknown,
            task: () => Promise<unknown>,
            requiredChain?: number,
          ) => {
            assertWallet(_config, current, requiredChain);
            walletRequestPending = true;
            try {
              return await task();
            } finally {
              walletRequestPending = false;
            }
          },
        };
      throw new Error('Unexpected hook import: ' + id);
    },
  });
  const hook = exports.useX402BoutletPayment({ viewerId: account });
  return { hook, calls, client, fetch, getSdk: () => sdkClients.at(-1)! };
}

test('real 402 header proceeds through selection, connection, signing and one signed retry', async (t) => {
  const h = fixture(t);
  assert.deepEqual(await h.hook.paymentPaywallContent({ ...target, option }), content);
  assert.equal(h.calls.decoded, 1);
  assert.equal(h.calls.connected, 1);
  assert.deepEqual(h.calls.switched, [giwaSepolia.id]);
  assert.equal(h.calls.signed, 1);
  assert.deepEqual(h.calls.spendControls, [
    {
      allowedAssets: [
        {
          network: option.caip,
          asset: token,
          maxAmountPerPayment: option.priceAtomic,
        },
      ],
    },
  ]);
  assert.equal(h.calls.requests.length, 2);
  assert.equal(h.calls.requests[0].signature, null);
  const payload = x402Http.decodePaymentSignatureHeader(h.calls.requests[1].signature!);
  assert.equal(payload.x402Version, 2);
  assert.equal(payload.accepted.scheme, 'boutlet-exact');
  assert.equal(payload.accepted.payTo, router);
  assert.equal((payload.payload as { signature: string }).signature, signature);
  const authorization = (payload.payload as { authorization: any }).authorization;
  assert.equal(authorization.nonce, settlementNonce);
  assert.equal(authorization.to, router);
  assert.equal(authorization.value, option.priceAtomic);
  assert.equal(authorization.validAfter, (blockTimestamp - 10n).toString());
  assert.equal(payload.accepted.extra?.postId, target.postId);
  assert.equal(payload.accepted.extra?.paywallKey, target.key);
  assert.equal(h.calls.typedData[0].primaryType, 'ReceiveWithAuthorization');
  assert.equal(h.calls.typedData[0].domain.verifyingContract, token);
  assert.equal(h.calls.rpc.filter((call) => call.method === 'eth_call').length, 1);
  assert.deepEqual(h.calls.statuses, ['connecting', 'signing', 'settle', 'idle']);
  assert.equal(
    h.calls.toast.filter((item) => item.type === 'loading' && item.action === 'add')
      .length,
    1,
  );
  assert.equal(h.calls.toast.at(-1)?.type, 'success');
});

test('BOUT checkout challenge signs a V2 router nonce bound to the shared checkout ID', async (t) => {
  const v3Challenge = {
    ...challenge,
    accepts: [
      {
        ...requirement,
        extra: {
          ...requirement.extra,
          nonceScheme: 'boutlet-settlement-v2',
          routerVersion: 2,
          checkoutId: 'checkout-1',
          name: 'BOUT',
          version: '1',
        },
      },
    ],
  };
  const h = fixture(t, { header: x402Http.encodePaymentRequiredHeader(v3Challenge) });
  assert.deepEqual(
    await h.hook.paymentPaywallContent({
      ...target,
      option: { ...option, tokenSymbol: 'BOUT', routerVersion: 2 },
    }),
    content,
  );
  const nonceCall = h.calls.rpc.find((call) => call.method === 'eth_call');
  assert.ok(nonceCall);
  const abi = parseAbi([
    'function settlementNonce(bytes32 postId, bytes32 paywallKey, bytes32 purchaseId, bytes32 checkoutId, address creator, address payer, uint256 value, uint256 validAfter, uint256 validBefore) view returns (bytes32)',
  ]);
  const decoded = decodeFunctionData({
    abi,
    data: (nonceCall.params as any)[0].data,
  });
  assert.equal(decoded.args[3], keccak256(toHex('checkout-1')));
  assert.equal(h.calls.typedData[0].domain.name, 'BOUT');
  assert.equal(h.calls.typedData[0].domain.verifyingContract, token);
});

function limitedCheckout(
  t: TestContext,
  {
    afterSign,
    failure,
    existingHold = false,
    timers,
  }: {
    afterSign?: () => void | Promise<void>;
    failure?: 'sign' | 'submit';
    existingHold?: boolean;
    timers?: CheckoutTimers;
  } = {},
) {
  const reservation = {
    id: 'reservation-1',
    expiresAt: new Date(Number(blockTimestamp + 180n) * 1000).toISOString(),
    status: 'HELD',
  };
  const serverNow = new Date(Number(blockTimestamp) * 1000).toISOString();
  const header = x402Http.encodePaymentRequiredHeader({
    ...challenge,
    accepts: [
      {
        ...requirement,
        extra: {
          ...requirement.extra,
          nonceScheme: 'boutlet-settlement-v2',
          routerVersion: 2,
          checkoutId: reservation.id,
          authorizationExpiresAt: (blockTimestamp + 180n).toString(),
        },
      },
    ],
  });
  const requests: string[] = [];
  const states: string[] = [];
  const h = fixture(t, {
    timers,
    afterSign: () => {
      if (failure === 'sign')
        throw Object.assign(new Error('User rejected'), { code: 4001 });
      return afterSign?.();
    },
    response(url, payment, init) {
      requests.push(`${init?.method} ${url}`);
      if (init?.method === 'POST') {
        assert.equal(h.calls.connected, 1);
        assert.equal(h.calls.signed, 0);
        assert.deepEqual(JSON.parse(init.body as string), { optionId: option.id });
        return Response.json(
          { reservation, serverNow },
          { status: 402, headers: { 'PAYMENT-REQUIRED': header } },
        );
      }
      if (init?.method === 'DELETE')
        return Response.json({
          reservation: { ...reservation, status: 'CANCELED' },
          serverNow,
        });
      if (url.endsWith('/reservations'))
        return Response.json({
          reservation: existingHold ? reservation : null,
          inventory: { maxSupply: 1, sold: 0, available: existingHold ? 0 : 1 },
          serverNow,
        });
      if (url.includes('/reservations?id='))
        return Response.json({ reservation, serverNow });
      if (url.endsWith('?accessOnly=true'))
        return Response.json({ error: { message: 'Payment required' } }, { status: 402 });
      if (payment) {
        if (failure === 'submit')
          return Response.json(
            {
              error: { message: 'Payment verification failed: facilitator_unavailable' },
            },
            { status: 503 },
          );
        return Response.json(content);
      }
    },
  });
  const args = {
    ...target,
    option: { ...option, tokenSymbol: 'BOUT', routerVersion: 2 },
    limited: true,
    onReservation: ({
      reservation,
    }: ReturnType<typeof reservations.parsePaywallReservationResponse>) => {
      if (reservation) states.push(reservation.status);
    },
  };
  return { h, args, requests, states };
}

test('limited checkout holds after wallet setup and submits one signature for that reservation', async (t) => {
  const { h, args, requests, states } = limitedCheckout(t);
  assert.deepEqual(await h.hook.paymentPaywallContent(args), content);
  const path = reservations.paywallContentPath(target);
  assert.deepEqual(requests, [
    `GET ${path}?accessOnly=true`,
    `GET ${path}/reservations`,
    `POST ${path}/reservations`,
    `GET ${path}`,
  ]);
  assert.deepEqual(states, ['HELD', 'SETTLING']);
  assert.equal(h.calls.requests.filter((request) => request.signature).length, 1);
});

test('an existing viewer hold can pay when the last unit is reserved', async (t) => {
  const { h, args, states } = limitedCheckout(t, { existingHold: true });
  assert.deepEqual(await h.hook.paymentPaywallContent(args), content);
  assert.deepEqual(states, ['HELD', 'HELD', 'SETTLING']);
  assert.equal(h.calls.signed, 1);
  assert.equal(h.calls.toast.at(-1)?.type, 'success');
});

test('wallet cancellation releases a limited hold before a signature is submitted', async (t) => {
  const { h, args, requests, states } = limitedCheckout(t, { failure: 'sign' });
  await assert.rejects(h.hook.paymentPaywallContent(args), /User rejected/);
  assert.match(requests.at(-1) ?? '', /^DELETE .*\/reservations\/reservation-1$/);
  assert.deepEqual(states, ['HELD', 'CANCELED']);
  assert.equal(h.calls.requests.filter((request) => request.signature).length, 0);
});

test('an expired hold ends checkout while the wallet is open and discards late approval', async (t) => {
  const start = Number(blockTimestamp) * 1000;
  t.mock.timers.enable({ apis: ['Date'], now: start });
  let approveSignature!: () => void;
  const approval = new Promise<void>((resolve) => {
    approveSignature = resolve;
  });
  let onSignatureRequested!: () => void;
  const signatureRequested = new Promise<void>((resolve) => {
    onSignatureRequested = resolve;
  });
  let expiry: { run: () => void; delay: number } | undefined;
  const { h, args, states, requests } = limitedCheckout(t, {
    afterSign: () => {
      onSignatureRequested();
      return approval;
    },
    timers: {
      setTimeout(run, delay) {
        expiry = { run, delay };
        return 1;
      },
      clearTimeout() {
        expiry = undefined;
      },
    },
  });

  const outcome = h.hook.paymentPaywallContent(args).catch((error: unknown) => error);
  await Promise.race([
    signatureRequested,
    outcome.then((result: unknown) => assert.fail(`Checkout finished early: ${result}`)),
  ]);
  assert.ok(expiry);
  assert.equal(expiry.delay, 180_000);
  t.mock.timers.setTime(start + 179_999);
  assert.equal(h.calls.statuses.at(-1), 'signing');
  t.mock.timers.setTime(start + 180_000);
  expiry.run();
  const error = await Promise.race([
    outcome,
    new Promise<void>((resolve) => setImmediate(resolve)),
  ]);
  assert.ok(error instanceof paymentUtils.PaywallPaymentRejectedError);
  assert.equal(error.reason, 'PAYWALL_RESERVATION_EXPIRED');
  assert.equal(h.calls.statuses.at(-1), 'idle');
  assert.deepEqual(states, ['HELD', 'EXPIRED']);
  assert.equal(h.calls.toast.at(-1)?.title, 'Reservation expired');
  assert.ok(requests.every((request) => !request.startsWith('DELETE')));

  await assert.rejects(
    h.hook.paymentPaywallContent(args),
    (failure) =>
      failure instanceof paymentUtils.PaywallPaymentRejectedError &&
      failure.reason === 'PAYWALL_WALLET_REQUEST_PENDING',
  );
  assert.equal(requests.filter((request) => request.startsWith('POST')).length, 1);

  approveSignature();
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(h.calls.requests.filter((request) => request.signature).length, 0);
  assert.equal(h.calls.statuses.includes('settle'), false);
  assert.deepEqual(states, ['HELD', 'EXPIRED']);
});

test('a submitted signature never releases a hold even when a read still reports HELD', async (t) => {
  const { h, args, requests, states } = limitedCheckout(t, { failure: 'submit' });
  await assert.rejects(
    h.hook.paymentPaywallContent(args),
    paymentUtils.PaywallPaymentPendingError,
  );
  assert.match(requests.at(-1) ?? '', /^GET .*\/reservations\?id=reservation-1$/);
  assert.ok(requests.every((request) => !request.startsWith('DELETE')));
  assert.deepEqual(states, ['HELD', 'SETTLING']);
});

for (const [sold, reason, title] of [
  [1, 'PAYWALL_RESERVED', inventoryReservedHint],
  [2, 'PAYWALL_SOLD_OUT', 'Sold out'],
] as const) {
  test(`limited checkout reports ${reason} before opening a wallet`, async (t) => {
    const path = reservations.paywallContentPath(target);
    const h = fixture(t, {
      response: (url) =>
        url === `${path}/reservations`
          ? Response.json({
              reservation: null,
              inventory: { maxSupply: 2, sold, available: 0 },
            })
          : Response.json(
              { error: { message: '402 Payment Required' } },
              { status: 402 },
            ),
    });
    await assert.rejects(
      h.hook.paymentPaywallContent({ ...target, option, limited: true }),
      (error) =>
        error instanceof paymentUtils.PaywallPaymentRejectedError &&
        error.reason === reason,
    );
    assert.deepEqual(
      h.calls.requests.map(({ url }) => url),
      [`${path}?accessOnly=true`, `${path}/reservations`],
    );
    assert.equal(h.calls.connected, 0);
    assert.equal(h.calls.signed, 0);
    assert.equal(h.calls.toast.at(-1)?.title, title);
  });
}

test('a competing hold created after the inventory check gives the reservation message without signing', async (t) => {
  const path = reservations.paywallContentPath(target);
  const requests: string[] = [];
  const h = fixture(t, {
    response(url, _payment, init) {
      requests.push(`${init?.method} ${url}`);
      if (init?.method === 'POST')
        return Response.json({ error: { message: 'PAYWALL_RESERVED' } }, { status: 409 });
      if (url === `${path}/reservations`)
        return Response.json({
          reservation: null,
          inventory: { maxSupply: 2, sold: 1, available: 1 },
        });
      return Response.json(
        { error: { message: '402 Payment Required' } },
        { status: 402 },
      );
    },
  });
  await assert.rejects(
    h.hook.paymentPaywallContent({ ...target, option, limited: true }),
    (error) =>
      error instanceof paymentUtils.PaywallPaymentRejectedError &&
      error.reason === 'PAYWALL_RESERVED' &&
      error.status === 409,
  );
  assert.deepEqual(requests, [
    `GET ${path}?accessOnly=true`,
    `GET ${path}/reservations`,
    `POST ${path}/reservations`,
  ]);
  assert.equal(h.calls.signed, 0);
  assert.equal(h.calls.toast.at(-1)?.title, inventoryReservedHint);
});

test('existing access returns immediately without decoding or wallet prompts', async (t) => {
  const h = fixture(t, { existingAccess: true });
  assert.deepEqual(await h.hook.paymentPaywallContent({ ...target, option }), content);
  assert.equal(h.calls.requests.length, 1);
  assert.equal(h.calls.decoded, 0);
  assert.equal(h.calls.connected, 0);
  assert.equal(h.calls.signed, 0);
});

test('simultaneous purchase clicks share the hook operation and signed request', async (t) => {
  const h = fixture(t);
  const first = h.hook.paymentPaywallContent({ ...target, option });
  const second = h.hook.paymentPaywallContent({ ...target, option });
  assert.equal(first, second);
  await Promise.all([first, second]);
  assert.equal(h.calls.signed, 1);
  assert.equal(h.calls.requests.length, 2);
  assert.equal(h.calls.toast.filter((item) => item.action === 'add').length, 1);
});

test('session change after signing prevents sending the payment signature', async (t) => {
  let client: QueryClient;
  const h = fixture(t, {
    afterSign: () =>
      sessions.setListSession(client, { viewerId: 'different-reader', language: 'en' }),
  });
  client = h.client;
  await assert.rejects(
    h.hook.paymentPaywallContent({ ...target, option }),
    paymentUtils.PaywallAccountChangedError,
  );
  assert.equal(h.calls.signed, 1);
  assert.equal(h.calls.requests.length, 1);
  assert.equal(h.calls.toast.at(-1)?.action, 'close');
});

test('missing or malformed payment headers fail before connecting or signing', async (t) => {
  for (const header of [null, 'not-a-valid-payment-header']) {
    const h = fixture(t, { header });
    await assert.rejects(h.hook.paymentPaywallContent({ ...target, option }));
    assert.equal(h.calls.requests.length, 1);
    assert.equal(h.calls.connected, 0);
    assert.equal(h.calls.signed, 0);
    assert.equal(h.calls.toast.at(-1)?.type, 'error');
    h.fetch.mock.restore();
  }
});

test('a confirmed custom-token price above one dollar is capped at that exact atomic amount', async (t) => {
  const higher = { ...requirement, amount: '2500000' };
  const h = fixture(t, {
    header: x402Http.encodePaymentRequiredHeader({ ...challenge, accepts: [higher] }),
  });
  await h.hook.paymentPaywallContent({
    ...target,
    option: { ...option, priceAtomic: higher.amount, priceDisplay: '2.5' },
  });
  assert.equal(h.calls.signed, 1);
  assert.deepEqual(h.calls.spendControls, [
    {
      allowedAssets: [
        {
          network: option.caip,
          asset: token,
          maxAmountPerPayment: higher.amount,
        },
      ],
    },
  ]);
  // The real SDK retains the selected-token cap and does not authorize another
  // custom asset merely because the server supplied an alternative requirement.
  await assert.rejects(
    h.getSdk().createPaymentPayload({
      ...challenge,
      accepts: [{ ...higher, asset: `0x${'55'.repeat(20)}` }],
    }),
    /spendControls/,
  );
  await assert.rejects(
    h.getSdk().createPaymentPayload({
      ...challenge,
      accepts: [{ ...higher, amount: '2500001' }],
    }),
    /spendControls/,
  );
  assert.equal(h.calls.signed, 1);
});

test('tampered challenge asset, network, amount or recipient is rejected before wallet prompts', async (t) => {
  for (const change of [
    { asset: `0x${'55'.repeat(20)}` },
    { network: 'eip155:8453' as const },
    { amount: '1000001' },
    { payTo: `0x${'66'.repeat(20)}` },
  ]) {
    const h = fixture(t, {
      header: x402Http.encodePaymentRequiredHeader({
        ...challenge,
        accepts: [{ ...requirement, ...change }],
      }),
    });
    await assert.rejects(
      h.hook.paymentPaywallContent({ ...target, option }),
      /paymentOptionUnavailable/,
    );
    assert.equal(h.calls.requests.length, 1);
    assert.equal(h.calls.connected, 0);
    assert.equal(h.calls.signed, 0);
    h.fetch.mock.restore();
  }
});

test('access recovery uses accessOnly without asking for a fresh payment challenge', async (t) => {
  const h = fixture(t, {
    response: (url) =>
      url.endsWith('?accessOnly=true') ? Response.json(content) : undefined,
  });
  assert.deepEqual(await h.hook.reloadPaywallContent(target), content);
  assert.equal(h.calls.requests.length, 1);
  assert.ok(h.calls.requests[0].url.endsWith('?accessOnly=true'));
  assert.equal(h.calls.requests[0].signature, null);
  assert.equal(h.calls.signed, 0);
  assert.equal(h.calls.connected, 0);
});

test('a lost settlement response automatically checks access and succeeds without another signature', async (t) => {
  const h = fixture(t, {
    response: (url, payment) =>
      payment
        ? Response.json(
            { error: { message: 'Temporary response failure' } },
            { status: 500 },
          )
        : url.endsWith('?accessOnly=true')
          ? Response.json(content)
          : undefined,
  });
  assert.deepEqual(await h.hook.paymentPaywallContent({ ...target, option }), content);
  assert.equal(h.calls.requests.length, 3);
  assert.equal(h.calls.requests.filter((item) => item.signature).length, 1);
  assert.ok(h.calls.requests[2].url.endsWith('?accessOnly=true'));
  assert.equal(h.calls.signed, 1);
  assert.equal(h.calls.toast.at(-1)?.type, 'success');
});

test('an unavailable verifier returns a retryable service error without false pending recovery', async (t) => {
  let signedRequests = 0;
  const h = fixture(t, {
    response: (_url, payment) => {
      if (!payment || signedRequests++ > 0) return undefined;
      return Response.json(
        { error: { message: 'Payment verification failed: facilitator_unavailable' } },
        { status: 503 },
      );
    },
  });
  await assert.rejects(
    h.hook.paymentPaywallContent({ ...target, option }),
    (error) =>
      error instanceof paymentUtils.PaywallPaymentRejectedError &&
      error.reason === 'facilitator_unavailable' &&
      error.status === 503,
  );
  assert.equal(h.calls.requests.length, 2);
  assert.equal(
    h.calls.requests.some((item) => item.url.includes('accessOnly')),
    false,
  );
  assert.equal(h.calls.toast.at(-1)?.title, 'Payment service unavailable');
  // Verification failed before settlement, so the coordinator permits an explicit
  // user retry rather than preserving an unconfirmed-charge guard indefinitely.
  assert.deepEqual(await h.hook.paymentPaywallContent({ ...target, option }), content);
  assert.equal(h.calls.signed, 2);
});

test('a sale that has ended is a definitive unpaid response and never opens a wallet', async (t) => {
  const h = fixture(t, {
    response: () =>
      Response.json({ error: { message: 'PAYWALL_SALE_ENDED' } }, { status: 403 }),
  });
  await assert.rejects(
    h.hook.paymentPaywallContent({ ...target, option }),
    (error) =>
      error instanceof paymentUtils.PaywallPaymentRejectedError &&
      error.reason === 'PAYWALL_SALE_ENDED',
  );
  assert.equal(h.calls.connected, 0);
  assert.equal(h.calls.signed, 0);
  assert.equal(h.calls.requests.length, 1);
  assert.equal(h.calls.toast.at(-1)?.title, 'Sales have ended');
  assert.equal(h.calls.toast.at(-1)?.type, 'info');
});

test('scheduled public access opens content without claiming a new payment', async (t) => {
  const opened = {
    ...content,
    paywallsByKey: {
      [target.key]: {
        ...content.paywallsByKey[target.key],
        freeUnlockEnabled: true,
        freeUnlockAt: '2020-01-01T00:00:00Z',
      },
    },
  };
  const h = fixture(t, { response: () => Response.json(opened) });
  assert.deepEqual(await h.hook.paymentPaywallContent({ ...target, option }), opened);
  assert.equal(h.calls.signed, 0);
  assert.equal(h.calls.toast.at(-1)?.title, 'Content opened');
});
