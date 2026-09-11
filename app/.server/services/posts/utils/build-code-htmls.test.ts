/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

import {
  buildCodeHtmlsById,
  buildCodeHtmlsByPostId,
  buildMergedCodeHtmlsByDocuments,
  normalizeCodeLanguage,
} from './build-code-htmls';

const document: PostDocumentV1 = {
  version: 1,
  blocks: [
    { id: 'python', type: 'code', language: 'py', code: 'print(42)' },
    { id: 'unknown', type: 'code', language: 'unknown', code: 'value' },
    { id: 'paragraph', type: 'paragraph', content: [{ type: 'text', text: 'text' }] },
  ],
};

describe('server code HTML builders', () => {
  it('keeps the existing API while generating a single dual-theme result', async () => {
    const light = await buildCodeHtmlsById(document, 'light');
    const dark = await buildCodeHtmlsById(document, 'dark');
    assert.deepEqual(light, dark);
    assert.deepEqual(Object.keys(light), ['python']);
    assert.match(light.python, /--shiki-light:/);
    assert.match(light.python, /--shiki-dark:/);
    assert.equal(normalizeCodeLanguage('py'), 'python');
  });

  it('handles missing documents and groups results by post without changing the merge contract', async () => {
    assert.deepEqual(await buildCodeHtmlsById(null), {});
    const grouped = await buildCodeHtmlsByPostId([
      { id: 'first', document: { structure: document } },
      { id: 'empty', document: { structure: { version: 2, blocks: [] } } },
    ]);
    assert.deepEqual(grouped.empty, {});
    assert.deepEqual(
      await buildMergedCodeHtmlsByDocuments([null, document, undefined]),
      grouped.first,
    );
  });
});
