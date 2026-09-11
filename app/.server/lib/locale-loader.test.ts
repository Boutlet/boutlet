/// <reference types="node" />
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { createLocaleLoader } from './locale-loader';

test('cold parallel calls deduplicate normalized namespace sets and common module loads', async () => {
  const common = mock.fn(async () => ({ label: 'Common' }));
  const error = mock.fn(async () => ({ error: { invalid: 'Invalid' } }));
  const load = createLocaleLoader({
    '../locales/en/common/index.ts': common,
    '../locales/en/error/index.ts': error,
  });
  const first = load('en-US', ['error', 'error']);
  assert.equal(first, load('EN', 'error'));
  const [merged, base] = await Promise.all([first, load('en', 'common')]);
  assert.deepEqual(merged, { label: 'Common', error: { invalid: 'Invalid' } });
  assert.deepEqual(base, { label: 'Common' });
  assert.equal(common.mock.callCount(), 1);
  assert.equal(error.mock.callCount(), 1);
  assert.equal(await load('en', ['error']), merged);
});

test('missing language falls back to default language without mixing dictionaries', async () => {
  const load = createLocaleLoader({
    '../locales/en/common/index.ts': async () => ({ greeting: 'hello' }),
    '../locales/ko/common/index.ts': async () => ({ greeting: '안녕' }),
    '../locales/ko/error/index.ts': async () => ({ invalid: '잘못됨' }),
  });
  assert.deepEqual(await load('ja', 'error'), { greeting: '안녕', invalid: '잘못됨' });
  assert.deepEqual(await load('en', 'error'), { greeting: 'hello', invalid: '잘못됨' });
});

test('failed in-flight loads are evicted and a later call retries', async () => {
  let attempts = 0;
  const load = createLocaleLoader({
    '../locales/en/common/index.ts': async () => {
      if (++attempts === 1) throw new Error('temporary load failure');
      return { greeting: 'hello' };
    },
  });
  const first = load('en', 'common');
  assert.equal(first, load('en', []));
  await assert.rejects(first, /temporary load failure/);
  assert.deepEqual(await load('en', 'common'), { greeting: 'hello' });
  assert.equal(attempts, 2);
});

test('duplicate leaf keys and missing namespaces still fail explicitly', async () => {
  const duplicate = createLocaleLoader({
    '../locales/en/common/index.ts': async () => ({ nested: { label: 'common' } }),
    '../locales/en/error/index.ts': async () => ({ nested: { label: 'error' } }),
  });
  await assert.rejects(duplicate('en', 'error'), /Duplicate locale key "nested.label"/);
  const missing = createLocaleLoader({
    '../locales/en/common/index.ts': async () => ({ label: 'common' }),
  });
  await assert.rejects(missing('en', 'error'), /Missing locale bundle "error"/);
  await assert.rejects(
    createLocaleLoader({})('en', 'common'),
    /Missing common locale bundle/,
  );
});
