import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keccak256, toHex } from 'viem';

import { serviceCopy } from './copy';
import { buildServiceInput, serviceInputFields } from './input';
import {
  isServiceApiPath,
  normalizePaidServiceReference,
  paidServicePath,
} from './paths';
import {
  serviceAuthorizationTypes,
  type ServiceChallenge,
  validatedServiceAuthorization,
} from './payment';
import { serviceResultBlocks } from './result';
import type { OrderDto } from './types';
const payer = '0x1111111111111111111111111111111111111111';
const token = '0x2A652B7C40d6E694B14c2c32f907fB1270fe2BB6';
const escrow = '0x2222222222222222222222222222222222222222';
const nonce = `0x${'0'.repeat(64)}` as const;
const now = 1700000000000;
const order = {
  id: 'order',
  priceAtomic: '1000000000000000000',
  chainId: 91342,
  tokenAddress: token,
  escrowAddress: escrow,
  refundWindowSeconds: 604800,
} as OrderDto;
function challenge(): ServiceChallenge {
  return {
    state: 'SIGNATURE_REQUIRED',
    orderId: 'order',
    attemptId: 'a',
    expiresAt: new Date(now + 180000).toISOString(),
    terms: {
      orderId: keccak256(toHex('boutlet:paid-service:order:order')),
      sliceId: nonce,
      termsHash: nonce,
      anchorPostId: nonce,
      payer,
      seller: payer,
      treasury: payer,
      amount: order.priceAtomic,
      refundWindowSeconds: 604800,
    },
    authorization: { validAfter: '1699999940', validBefore: '1700000180', nonce },
    typedData: {
      domain: { name: 'BOUT', version: '1', chainId: 91342, verifyingContract: token },
      primaryType: 'ReceiveWithAuthorization',
      types: serviceAuthorizationTypes,
      message: {
        from: payer,
        to: escrow,
        value: order.priceAtomic,
        validAfter: '1699999940',
        validBefore: '1700000180',
        nonce,
      },
    },
  };
}
test('wallet authorization pins asset, chain, spender, payer, amount, expiry, nonce and exact message type', () => {
  assert.equal(
    validatedServiceAuthorization(order, payer, challenge(), now).message.value,
    1000000000000000000n,
  );
  for (const mutate of [
    (c: ServiceChallenge) => {
      c.typedData.message.to = payer;
    },
    (c: ServiceChallenge) => {
      c.typedData.message.value = '2000000000000000000';
    },
    (c: ServiceChallenge) => {
      c.typedData.domain.chainId = 1;
    },
    (c: ServiceChallenge) => {
      c.typedData.domain.verifyingContract = payer;
    },
    (c: ServiceChallenge) => {
      c.orderId = 'other';
    },
    (c: ServiceChallenge) => {
      c.typedData.primaryType = 'Permit';
    },
    (c: ServiceChallenge) => {
      c.terms.refundWindowSeconds = 0;
    },
    (c: ServiceChallenge) => {
      c.authorization.nonce = `0x${'1'.repeat(64)}`;
    },
  ]) {
    const c = challenge();
    mutate(c);
    assert.throws(() => validatedServiceAuthorization(order, payer, c, now));
  }
  assert.throws(() =>
    validatedServiceAuthorization(order, payer, challenge(), now + 180000),
  );
});
test('another asset requires an order-pinned signing domain and contract', () => {
  const otherToken = '0x3333333333333333333333333333333333333333';
  const otherOrder = {
    ...order,
    tokenAddress: otherToken,
    tokenName: 'Test Token',
    tokenVersion: '2',
  };
  const c = challenge();
  c.typedData.domain = {
    ...c.typedData.domain,
    name: otherOrder.tokenName,
    version: otherOrder.tokenVersion,
    verifyingContract: otherToken,
  };
  assert.deepEqual(
    validatedServiceAuthorization(otherOrder, payer, c, now).domain,
    c.typedData.domain,
  );
  assert.throws(() =>
    validatedServiceAuthorization({ ...otherOrder, tokenSymbol: 'BOUT' }, payer, c, now),
  );
  assert.throws(() =>
    validatedServiceAuthorization(
      { ...otherOrder, tokenVersion: undefined },
      payer,
      c,
      now,
    ),
  );
  assert.throws(() => validatedServiceAuthorization(otherOrder, payer, challenge(), now));
  assert.throws(() =>
    validatedServiceAuthorization({ ...order, tokenName: 'Test Token' }, payer, c, now),
  );
  c.typedData.domain.name = 'Unexpected Token';
  assert.throws(() => validatedServiceAuthorization(otherOrder, payer, c, now));
});
test('proxy routing rejects arbitrary seller URL, traversal, foreign API and methods', () => {
  for (const path of [
    'https://seller.example',
    '../users',
    'services/x/../../users',
    'admin/users',
    'services/x?url=evil',
    'service-results/x/extra',
    'seller/services/s/versions/v/review-tests/test',
  ])
    assert.equal(isServiceApiPath(path, 'GET'), false);
  assert.equal(isServiceApiPath('services', 'POST'), false);
  assert.equal(isServiceApiPath('service-orders/o/payment', 'POST'), true);
  assert.equal(isServiceApiPath('seller/services/s/permissions', 'POST'), true);
  assert.equal(isServiceApiPath('seller/services/s/permissions', 'GET'), true);
  assert.equal(
    isServiceApiPath('seller/services/s/versions/v/review-tests', 'POST'),
    false,
  );
  assert.equal(isServiceApiPath('seller/services/s/permissions', 'DELETE'), false);
  assert.equal(paidServicePath({ serviceId: 's', planId: 'p' }), '/services/s?plan=p');
  assert.equal(normalizePaidServiceReference({ serviceId: '../x' }), null);
  assert.deepEqual(normalizePaidServiceReference({ serviceId: 's', secret: 'never' }), {
    serviceId: 's',
  });
});
test('purchase proxy permits only authenticated read endpoints and known purchase kinds', () => {
  for (const path of [
    'outlet/purchases',
    'outlet/purchases/sections/p-one',
    'outlet/purchases/services/o-one',
  ]) {
    assert.equal(isServiceApiPath(path, 'GET'), true);
    assert.equal(isServiceApiPath(path, 'POST'), false);
  }
  for (const path of [
    'outlet/purchases/other/o-one',
    'outlet/purchases/services/../admin',
    'outlet/purchases/services/o-one/refund',
    'outlet/purchases?userId=another',
  ]) {
    assert.equal(isServiceApiPath(path, 'GET'), false);
  }
});
test('seller input schema cannot create arbitrary form controls or send unknown properties', () => {
  const schema = {
    type: 'object',
    properties: {
      question: { type: 'string', maxLength: 5 },
      count: { type: 'integer', minimum: 1, maximum: 3 },
    },
    required: ['question', 'count'],
  };
  assert.deepEqual(
    buildServiceInput(schema, { question: 'hello', count: '2', credential: 'secret' }),
    { question: 'hello', count: 2 },
  );
  for (const count of ['0', '4', '2.5', 'Infinity'])
    assert.throws(() => buildServiceInput(schema, { question: 'ok', count }));
  assert.throws(() => buildServiceInput(schema, { question: 'too long', count: '1' }));
  assert.throws(() => serviceInputFields({ properties: { run: { type: 'function' } } }));
});
test('private result policy excludes paid blocks, raw HTML and malformed documents', () => {
  for (const type of ['paywall', 'html', 'paidService', 'script'])
    assert.equal(serviceResultBlocks({ version: 1, blocks: [{ id: 'x', type }] }), null);
  assert.equal(serviceResultBlocks({ version: 2, blocks: [] }), null);
  assert.deepEqual(
    serviceResultBlocks({
      version: 1,
      blocks: [{ id: 'x', type: 'paragraph', content: [] }],
    }),
    [{ id: 'x', type: 'paragraph', content: [] }],
  );
});
test('all three service locales provide the same UI keys', () => {
  assert.deepEqual(
    Object.keys(serviceCopy('ko')).sort(),
    Object.keys(serviceCopy('en')).sort(),
  );
  assert.deepEqual(
    Object.keys(serviceCopy('ja')).sort(),
    Object.keys(serviceCopy('en')).sort(),
  );
});
