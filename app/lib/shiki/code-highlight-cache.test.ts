/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createCodeHighlightCache } from './code-highlight-cache';
import { getCodeHighlightKey } from './code-highlight-config';

describe('code highlight result cache', () => {
  it('shares concurrent jobs and cached results across aliases', async () => {
    let calls = 0;
    let finish: (html: string) => void;
    const cached = createCodeHighlightCache({
      highlight: async (_code, language) => {
        calls += 1;
        assert.equal(language, 'typescript');
        return new Promise<string>((resolve) => {
          finish = resolve;
        });
      },
    });
    const first = cached('a', 'ts');
    const second = cached('a', 'typescript');
    assert.equal(first, second);
    await Promise.resolve();
    finish('<pre>a</pre>');
    assert.deepEqual(await Promise.all([first, second]), [
      '<pre>a</pre>',
      '<pre>a</pre>',
    ]);
    assert.equal(await cached('a', 'ts'), '<pre>a</pre>');
    assert.equal(calls, 1);
  });

  it('evicts the least recently used entry', async () => {
    const calls: string[] = [];
    const cached = createCodeHighlightCache({
      maxEntries: 2,
      highlight: async (code) => {
        calls.push(code);
        return code;
      },
    });
    for (const code of ['a', 'b', 'a', 'c', 'a', 'b']) await cached(code, 'ts');
    assert.deepEqual(calls, ['a', 'b', 'c', 'b']);
  });

  it('counts source keys in its byte budget and does not retain oversized results', async () => {
    const calls: string[] = [];
    const oneEntryBytes = (getCodeHighlightKey('a', 'ts').length + 1) * 2;
    const cached = createCodeHighlightCache({
      maxBytes: oneEntryBytes,
      highlight: async (code) => {
        calls.push(code);
        return code;
      },
    });
    for (const code of ['a', 'a', 'too large', 'a', 'too large', 'b', 'a'])
      await cached(code, 'ts');
    assert.deepEqual(calls, ['a', 'too large', 'too large', 'b', 'a']);
  });

  it('clears rejected work so a subsequent request can recover', async () => {
    let calls = 0;
    const cached = createCodeHighlightCache({
      highlight: async () => {
        if (++calls === 1) throw new Error('temporary failure');
        return '<pre>recovered</pre>';
      },
    });
    await assert.rejects(cached('a', 'ts'), /temporary failure/);
    assert.equal(await cached('a', 'ts'), '<pre>recovered</pre>');
    assert.equal(calls, 2);
  });

  it('bounds pending work while still joining an already running request', async () => {
    let finish: (html: string) => void;
    let calls = 0;
    const cached = createCodeHighlightCache({
      maxPending: 1,
      highlight: async () => {
        calls += 1;
        return new Promise<string>((resolve) => {
          finish = resolve;
        });
      },
    });
    const first = cached('a', 'ts');
    const duplicate = cached('a', 'ts');
    assert.equal(await cached('b', 'ts'), null);
    assert.equal(first, duplicate);
    finish('a');
    await first;
    const next = cached('b', 'ts');
    await Promise.resolve();
    finish('b');
    assert.equal(await next, 'b');
    assert.equal(calls, 2);
  });

  it('skips unknown languages and over-limit code without invoking the highlighter', async () => {
    const cached = createCodeHighlightCache({
      highlight: async () => assert.fail('unexpected highlight'),
    });
    assert.equal(await cached('value', 'unknown'), null);
    assert.equal(await cached('x'.repeat(2001), 'ts'), null);
  });
});
