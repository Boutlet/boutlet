/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { highlightCode } from './code-highlight';
import { CODE_LANGUAGE_ALIASES } from './code-highlight-config';

describe('shared Shiki highlighter', () => {
  it('generates both theme colors, escapes source HTML, and leaves typography and focus to the renderer', async () => {
    const html = await highlightCode(
      'const value = "<script>alert(1)</script>"; // comment',
      'ts',
    );
    assert.ok(html);
    assert.match(html, /--shiki-light:/);
    assert.match(html, /--shiki-dark:/);
    assert.match(html, /&#x3C;script>/);
    assert.doesNotMatch(
      html,
      /<script>|tabindex=|font-style|font-weight|text-decoration/,
    );
  });

  it('loads every supported canonical grammar with the common ES2018 engine', async () => {
    for (const language of new Set(Object.values(CODE_LANGUAGE_ALIASES))) {
      const html = await highlightCode('value = 42', language);
      assert.ok(html?.startsWith('<pre'), `${language} should highlight`);
    }
  });

  it('retains line structure and safely falls back for unknown or oversized input', async () => {
    const html = await highlightCode('const a = 1;\n\n', 'typescript');
    assert.equal(html?.match(/class="line"/g)?.length, 3);
    assert.equal(await highlightCode('print(42)', 'unknown'), null);
    assert.equal(await highlightCode('x'.repeat(2001), 'ts'), null);
  });
});
