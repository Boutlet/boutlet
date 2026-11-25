import assert from 'node:assert/strict';
import test from 'node:test';

import { sanitizePaywallBodyI18n } from './paywall-body-localization';

const structure = {
  version: 1,
  blocks: [{ id: 'body', type: 'paragraph', content: [{ type: 'text', text: '원문' }] }],
};
const body = { content: { en: 'PRIVATE_EN', ja: 'PRIVATE_JA', ko: '원문' } };
const meta = {
  version: 1,
  contentHash: 'current',
  sourceLanguage: 'ko',
  status: 'SUCCEEDED',
  leaseToken: 'PRIVATE_LEASE',
  inputHash: 'PRIVATE_INPUT_HASH',
};
const cache = () => ({
  body,
  removed: { content: { en: 'OLD_BODY' } },
  __bodyLocalization: meta,
});

test('body cache delivery strips private worker metadata and stale block IDs without mutating storage', () => {
  const original = cache();
  const projected = sanitizePaywallBodyI18n({
    structure,
    contentHash: 'current',
    sourceLanguage: 'KO',
    i18nByBlockId: original,
  });
  assert.deepEqual(projected, { body });
  assert.doesNotMatch(
    JSON.stringify(projected),
    /PRIVATE_LEASE|PRIVATE_INPUT_HASH|OLD_BODY|__bodyLocalization/,
  );
  assert.equal(original.__bodyLocalization.leaseToken, 'PRIVATE_LEASE');
});

test('pending, failed, stale hash and changed source language maps fail closed', () => {
  for (const overrides of [
    { status: 'RUNNING' },
    { status: 'RETRY_WAIT' },
    { status: 'FAILED' },
    { contentHash: 'old' },
    { sourceLanguage: 'en' },
    { version: 0 },
  ]) {
    assert.equal(
      sanitizePaywallBodyI18n({
        structure,
        contentHash: 'current',
        sourceLanguage: 'KO',
        i18nByBlockId: { ...cache(), __bodyLocalization: { ...meta, ...overrides } },
      }),
      null,
      JSON.stringify(overrides),
    );
  }
});

test('legacy maps keep matching source block IDs and cannot insert protected object keys', () => {
  const legacy = JSON.parse(
    '{"body":{"content":{"en":"PRIVATE_EN"}},"__proto__":{"leak":"secret"},"constructor":{"leak":"secret"}}',
  );
  const source = {
    version: 1,
    blocks: [...structure.blocks, { id: '__proto__' }, { id: 'constructor' }],
  };
  assert.deepEqual(
    sanitizePaywallBodyI18n({ structure: source, i18nByBlockId: legacy }),
    { body: { content: { en: 'PRIVATE_EN' } } },
  );
  assert.equal(sanitizePaywallBodyI18n({ structure: null, i18nByBlockId: legacy }), null);
  assert.equal(sanitizePaywallBodyI18n({ structure, i18nByBlockId: [] }), null);
});
