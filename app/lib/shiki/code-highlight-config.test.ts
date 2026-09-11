/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  canHighlightCode,
  CODE_HIGHLIGHT_LIMITS,
  CODE_LANGUAGE_ALIASES,
  getCodeHighlightKey,
  normalizeCodeLanguage,
} from './code-highlight-config';

describe('code highlight configuration', () => {
  it('normalizes every supported alias without misclassifying unknown languages', () => {
    for (const [alias, canonical] of Object.entries(CODE_LANGUAGE_ALIASES)) {
      assert.equal(normalizeCodeLanguage(` ${alias.toUpperCase()} `), canonical);
    }
    for (const language of [
      undefined,
      '',
      'unknown',
      'text',
      'plaintext',
      '__proto__',
      'constructor',
    ]) {
      assert.equal(normalizeCodeLanguage(language), 'text');
    }
  });

  it('bounds characters, line counts and long lines before loading Shiki', () => {
    const { maxCharacters, maxLines, maxLineLength } = CODE_HIGHLIGHT_LIMITS;
    assert.equal(canHighlightCode('const answer = 42;', 'ts'), true);
    assert.equal(canHighlightCode('', 'ts'), false);
    assert.equal(canHighlightCode('data', 'unknown'), false);
    assert.equal(canHighlightCode('data'), false);
    assert.equal(canHighlightCode('x'.repeat(maxLineLength), 'ts'), true);
    assert.equal(canHighlightCode('x'.repeat(maxLineLength + 1), 'ts'), false);
    assert.equal(canHighlightCode('x\n'.repeat(maxLines - 1), 'ts'), true);
    assert.equal(canHighlightCode('x\n'.repeat(maxLines), 'ts'), false);
    assert.equal(canHighlightCode('x\r\n'.repeat(maxLines - 1), 'ts'), true);
    assert.equal(canHighlightCode('x\r'.repeat(maxLines), 'ts'), false);
    assert.equal(
      canHighlightCode(`${'x'.repeat(999)}\n`.repeat(maxCharacters / 1000), 'ts'),
      true,
    );
    assert.equal(
      canHighlightCode(`${'x'.repeat(999)}\n`.repeat(maxCharacters / 1000) + 'x', 'ts'),
      false,
    );
  });

  it('shares keys across aliases, preserves the exact source, and separates languages', () => {
    assert.equal(
      getCodeHighlightKey('value', ' TS '),
      getCodeHighlightKey('value', 'typescript'),
    );
    assert.notEqual(
      getCodeHighlightKey('value', 'ts'),
      getCodeHighlightKey('value', 'python'),
    );
    assert.notEqual(
      getCodeHighlightKey('value\n', 'ts'),
      getCodeHighlightKey('value', 'ts'),
    );
    assert.notEqual(getCodeHighlightKey('a|b', 'ts'), getCodeHighlightKey('a', 'ts'));
  });
});
