import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  buildProvider,
  exampleSchema,
  previewSchema,
  type ProductFields,
  readProvider,
  validateProduct,
  validateProvider,
} from './registration';
const product: ProductFields = {
  title: 'Demo',
  description: 'Response',
  price: '1',
  wallet: '0x1111111111111111111111111111111111111111',
  visibility: 'PUBLIC',
  embed: 'OWNER_ONLY',
  trialDaily: 0,
  trialUser: 0,
};
test('all example schemas render and string properties obey server limits', () => {
  for (const l of ['ko', 'en', 'ja'] as const)
    assert.ok(previewSchema(exampleSchema(l)).schema);
  const s = JSON.parse(exampleSchema('en'));
  s.properties.symbol.title = {};
  assert.equal(previewSchema(JSON.stringify(s)).issue, 'schemaFields');
  delete s.properties.symbol.title;
  delete s.properties.symbol.maxLength;
  assert.equal(previewSchema(JSON.stringify(s)).issue, 'schemaString');
});
test('price precision and matching trial quotas are validated before registering', () => {
  assert.equal(validateProduct(product), null);
  assert.equal(
    validateProduct({ ...product, price: '0.0000000000000000009' }),
    'badPrice',
  );
  assert.equal(validateProduct({ ...product, price: '0.000000000000000001' }), null);
  assert.equal(validateProduct({ ...product, trialUser: 1 }), 'badTrial');
  assert.equal(
    validateProduct({ ...product, trialUser: 101, trialDaily: 200 }),
    'badTrial',
  );
});
test('binding fields retain custom queries, runId mapping and optional cancel operation', () => {
  const fields = {
    origin: 'https://seller.example.com',
    execute: '/custom',
    status: '/status',
    audience: 'seller:report',
  };
  const extra = {
    operations: {
      status: { query: { job: { source: 'runId' } } },
      cancel: { pathTemplate: '/cancel/{runId}' },
    },
  };
  const binding = buildProvider(fields, extra);
  assert.deepEqual(readProvider(binding), fields);
  assert.equal(validateProvider(binding), null);
  assert.deepEqual(
    (binding.operations as Record<string, unknown>).cancel,
    extra.operations.cancel,
  );
  assert.deepEqual(binding.operations.status.query, extra.operations.status.query);
  assert.equal(validateProvider(buildProvider(fields)), 'badStatus');
  assert.equal(
    validateProvider(
      buildProvider({ ...fields, origin: 'https://seller.example.com?secret=x' }, extra),
    ),
    'badOrigin',
  );
});
