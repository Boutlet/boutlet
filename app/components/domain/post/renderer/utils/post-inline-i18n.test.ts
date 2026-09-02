/// <reference types="node" />

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';

import { inlineNodesSourceHash } from './post-inline-i18n';

describe('inlineNodesSourceHash', () => {
  it('matches Node SHA-256 hex of canonical inline JSON (crypto-js compatible)', async () => {
    const nodes = [{ type: 'text' as const, text: 'Hello' }];
    const canonicalJson = JSON.stringify([{ text: 'Hello', type: 'text' }]);
    const expected = createHash('sha256').update(canonicalJson, 'utf8').digest('hex');

    assert.equal(await inlineNodesSourceHash(nodes), expected);
  });
});
