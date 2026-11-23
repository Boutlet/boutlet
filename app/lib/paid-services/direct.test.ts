import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { type Hex, keccak256, stringToHex } from 'viem';

import {
  type DirectBody,
  directFailed,
  type DirectStatus,
  encodePaymentHeader,
  hasSavedResult,
  postDirect,
  reconcileDirectRun,
  verifyDirectQuote,
} from './direct';
import { serviceAuthorizationTypes } from './payment';
import type { ServicePlanDto } from './types';

const payer = '0x1111111111111111111111111111111111111111';
const escrow = '0x2222222222222222222222222222222222222222';
const token = '0x2a652b7c40d6e694b14c2c32f907fb1270fe2bb6';
const now = 1_700_000_000_000;
const plan: ServicePlanDto = {
  id: 'plan',
  kind: 'PER_RUN',
  chainId: 91342,
  tokenAddress: token,
  tokenSymbol: 'BOUT',
  tokenDecimals: 18,
  escrowAddress: escrow,
  refundWindowSeconds: 604800,
  priceAtomic: '1000000000000000',
  includedUnits: '1',
  enabled: true,
};
const body: DirectBody = {
  serviceVersionId: 'v',
  planId: plan.id,
  locale: 'ko',
  payerAddress: payer,
  input: { symbol: 'BTC', label: '분석' },
};
const status: DirectStatus = {
  requestId: 'req',
  orderId: 'order',
  statusUrl: '/api/x402/service-requests/req',
  paymentStatus: 'payment_required',
  runStatus: null,
  resultUrl: null,
  resultId: null,
  runId: null,
};
const scheme = 'boutlet-service-escrow-v1';
const path = '/api/x402/services/s/runs';
const subject = 'account:user';
const salt = 'ab'.repeat(32);
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const direct = {
  scheme,
  method: 'POST',
  path,
  requestId: 'req',
  commitment: hash(
    JSON.stringify({
      input: { label: '분석', symbol: 'BTC' },
      locale: 'ko',
      payerAddress: payer,
      planId: 'plan',
      resultKeyHash: null,
      salt,
      serviceId: 's',
      serviceVersionId: 'v',
      subject,
    }),
  ),
};
const termsSnapshot = { direct };
const typedMessage = {
  from: payer,
  to: escrow,
  value: plan.priceAtomic,
  validAfter: '1699999990',
  validBefore: '1700000180',
  nonce: `0x${'3'.repeat(64)}` as Hex,
};
function challenge() {
  return {
    x402Version: 2,
    resource: { url: 'https://api.boutlet.io' + path },
    accepts: [
      {
        scheme,
        network: 'eip155:91342',
        amount: plan.priceAtomic,
        asset: token,
        payTo: escrow,
        maxTimeoutSeconds: 180,
        extra: {
          requestId: 'req',
          orderId: 'order',
          subject,
          requestSalt: salt,
          paymentFlow: 'upfront',
          termsSnapshot: structuredClone(termsSnapshot),
          terms: {
            orderId: keccak256(stringToHex('boutlet:paid-service:order:order')),
            sliceId: keccak256(stringToHex('boutlet:paid-service:slice:order')),
            anchorPostId: typedMessage.nonce,
            termsHash: `0x${hash(JSON.stringify({ direct: { commitment: direct.commitment, method: 'POST', path, requestId: 'req', scheme } }))}`,
            payer,
            seller: payer,
            treasury: escrow,
            amount: plan.priceAtomic,
            refundWindowSeconds: 604800,
          },
          authorization: {
            validAfter: typedMessage.validAfter,
            validBefore: typedMessage.validBefore,
            nonce: typedMessage.nonce,
          },
          typedData: {
            domain: {
              name: 'BOUT',
              version: '1',
              chainId: 91342,
              verifyingContract: token,
            },
            types: serviceAuthorizationTypes,
            primaryType: 'ReceiveWithAuthorization',
            message: { ...typedMessage },
          },
        },
      },
    ],
  };
}

test('a direct quote binds the displayed price, account, private input, locale, request and canonical service route before signing', () => {
  const verify = (
    quote: ReturnType<typeof challenge>,
    input = body,
    user = 'user',
    option = plan,
  ) =>
    verifyDirectQuote(encodePaymentHeader(quote), status, 's', user, input, option, now);
  const valid = verify(challenge());
  const signature = '0x0123';
  const envelope = JSON.parse(
    Buffer.from(valid.signatureHeader(signature), 'base64').toString('utf8'),
  );
  assert.deepEqual(envelope, {
    x402Version: 2,
    accepted: challenge().accepts[0],
    payload: { signature },
  });
  assert.throws(() =>
    verify(challenge(), { ...body, input: { ...body.input, symbol: 'ETH' } }),
  );
  assert.throws(() => verify(challenge(), { ...body, locale: 'en' }));
  assert.throws(() => verify(challenge(), { ...body, serviceVersionId: 'other' }));
  assert.throws(() => verify(challenge(), body, 'other'));
  assert.throws(() =>
    verify(challenge(), body, 'user', { ...plan, escrowAddress: payer }),
  );
  assert.throws(() => verify(challenge(), body, 'user', { ...plan, priceAtomic: '1' }));
  for (const mutate of [
    (q: ReturnType<typeof challenge>) => (q.resource.url += '?source=other'),
    (q: ReturnType<typeof challenge>) =>
      (q.accepts[0].extra.requestSalt = '0'.repeat(64)),
    (q: ReturnType<typeof challenge>) => (q.accepts[0].extra.orderId = 'elsewhere'),
    (q: ReturnType<typeof challenge>) => (q.accepts[0].extra.requestId = 'elsewhere'),
    (q: ReturnType<typeof challenge>) =>
      (q.accepts[0].extra.termsSnapshot.direct.commitment = 'f'.repeat(64)),
    (q: ReturnType<typeof challenge>) =>
      (q.accepts[0].extra.terms.sliceId = typedMessage.nonce),
  ]) {
    const q = challenge();
    mutate(q);
    assert.throws(() => verify(q));
  }
});

test('lost delivery reuses the original bytes, reload without a signature only polls, and only a saved result unlocks the result button', async (t) => {
  const signed = 'c2lnbmVk';
  const replay = {
    requestId: 'req',
    body,
    key: 'same-request',
    header: signed,
    expires: Date.now() + 10000,
  };
  const calls: Array<{
    url: string;
    method: string;
    body?: string;
    key: string | null;
    signature: string | null;
  }> = [];
  let funded = false;
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    calls.push({
      url: String(input),
      method: init.method ?? 'GET',
      body: init.body as string,
      key: headers.get('Idempotency-Key'),
      signature: headers.get('Payment-Signature'),
    });
    if (init.method === 'POST' && !headers.has('Payment-Signature'))
      return Response.json(status, {
        status: 402,
        headers: { 'Payment-Required': encodePaymentHeader(challenge()) },
      });
    if (init.method === 'POST' && calls.length === 2)
      throw new TypeError('connection lost');
    if (init.method === 'POST') funded = true;
    return Response.json(
      funded
        ? { ...status, paymentStatus: 'funded', runStatus: 'running', runId: 'run' }
        : status,
      { status: 202, headers: { 'Retry-After': '5' } },
    );
  });
  assert.ok((await postDirect('s', body, replay.key)).required);
  await assert.rejects(postDirect('s', body, replay.key, signed));
  assert.equal(
    (await reconcileDirectRun('s', 'req', null)).status.paymentStatus,
    'payment_required',
  );
  assert.equal(
    (await reconcileDirectRun('s', 'req', replay)).status.paymentStatus,
    'funded',
  );
  const confirmed = await reconcileDirectRun('s', 'req', replay);
  assert.equal(confirmed.retryMs, 5000);
  assert.equal(hasSavedResult(confirmed.status), false);
  assert.deepEqual(
    calls.map((c) => c.method),
    ['POST', 'POST', 'GET', 'GET', 'POST', 'GET'],
  );
  assert.deepEqual(calls[1], calls[4]);
  assert.equal(calls[0].body, calls[1].body);
  assert.ok(
    calls
      .filter((c) => c.method === 'GET')
      .every((c) => c.url.endsWith('/x402/service-requests/req') && !c.signature),
  );
  assert.equal(hasSavedResult({ ...confirmed.status, runStatus: 'succeeded' }), false);
  assert.equal(
    hasSavedResult({
      ...confirmed.status,
      runStatus: 'succeeded',
      resultUrl: status.statusUrl + '/result',
      resultId: 'result',
    }),
    true,
  );
  assert.ok(directFailed({ ...status, runStatus: 'failed_final' }));
});
