import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createStakeAuthorization,
  curationDetails,
  reportCurationStakeTransaction,
  reportCurationTransaction,
} from './curation.api';
import { curationStorageId } from './target';

test('service and post stake monitoring keep distinct keys even when the ids match', () => {
  assert.equal(curationStorageId('same-id'), 'same-id');
  assert.equal(curationStorageId({ serviceId: 'same-id' }), 'service:same-id');
});

test('stake authorizations and recovery reports follow the target resource', async (t) => {
  const paths: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    paths.push(url);
    return Response.json({});
  });
  for (const target of ['id', { serviceId: 'id' }]) {
    await curationDetails(target, { accountId: 'wallet' });
    await createStakeAuthorization(target, {
      accountId: 'wallet',
      amountAtomic: '10',
      idempotencyKey: 'key',
    });
    await reportCurationStakeTransaction(target, {
      accountId: 'wallet',
      txHash: '0xab',
      authorizationId: 'auth',
    });
    await reportCurationTransaction(target, {
      accountId: 'wallet',
      txHash: '0xab',
      action: 'FINALIZE_EXIT',
    });
  }
  assert.deepEqual(
    paths,
    ['posts', 'services'].flatMap((type) => [
      `/api/${type}/id/curation?accountId=wallet`,
      `/api/${type}/id/curation/stake-authorizations`,
      `/api/${type}/id/curation/transactions`,
      `/api/${type}/id/curation/transactions`,
    ]),
  );
});
