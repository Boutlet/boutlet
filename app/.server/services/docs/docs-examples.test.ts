import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { compileDoc, compileDocsSources, summarizeDoc } from './docs-core';
import { EDITOR_EXAMPLE_IDS, getEditorExample } from './editor-examples';

function source(body: string, locale = 'en') {
  return `<!-- docs: {"id":"editor","locale":"${locale}","section":"start","order":15,"updatedAt":"2026-10-17T05:24:32.000Z"} -->\n\n# Editor\n\n${body}\n`;
}

test('approved examples become typed content and canonical Markdown, without entering the document outline', () => {
  const original = source(
    '## Headings\n\n<!-- post-example: headings -->\n\n## After the example\n\nKeep writing.',
  );
  const { document } = compileDoc(original, 'en', 'editor');
  assert.deepEqual(
    document.toc.map((entry) => entry.title),
    ['Headings', 'After the example'],
  );
  const examples = document.content?.filter((part) => part.kind === 'post-example');
  assert.equal(examples?.length, 1);
  const example = getEditorExample('en', 'headings');
  assert.deepEqual(examples?.[0].example.document, example.document);
  assert.equal(Object.hasOwn(examples![0].example, 'markdown'), false);
  assert.ok(document.markdown.includes(example.markdown));
  assert.ok(document.markdown.includes(`**${example.label}**`));
  assert.doesNotMatch(document.markdown, /<!-- post-example:/);
  assert.ok(document.markdown.endsWith('Keep writing.\n'));
  assert.ok(document.html.includes('id="after-the-example"'));
  assert.ok(document.content?.some((part) => part.kind === 'html'));
  assert.equal(Object.hasOwn(summarizeDoc(document), 'content'), false);
});

test('ordinary pages and literal markers inside code keep exact source and do not load examples', () => {
  const original = source('```html\n<!-- post-example: unknown -->\n```');
  const { document } = compileDoc(original, 'en', 'editor');
  assert.equal(document.markdown, original);
  assert.equal(Object.hasOwn(document, 'content'), false);
  assert.match(document.html, /&lt;!-- post-example: unknown --&gt;/);
});

test('unknown, duplicate, or malformed example references fail document validation', () => {
  assert.throws(() =>
    compileDoc(source('<!-- post-example: missing -->'), 'en', 'editor'),
  );
  assert.throws(
    () =>
      compileDoc(
        source('<!-- post-example: quote -->\n\n<!-- post-example: quote -->'),
        'en',
        'editor',
      ),
    /Duplicate post example/,
  );
  assert.throws(
    () => compileDoc(source('<!-- post-example: ../../secret -->'), 'en', 'editor'),
    /Invalid post example marker/,
  );
});

test('all three localized guides use the same supported examples and export complete Markdown', () => {
  const sources = Object.fromEntries(
    ['en', 'ja', 'ko'].map((locale) => [
      `content/${locale}/editor.md`,
      readFileSync(
        new URL(`../../../docs/content/${locale}/editor.md`, import.meta.url),
        'utf8',
      ),
    ]),
  );
  for (const { document } of compileDocsSources(sources)) {
    const examples = document.content?.flatMap((part) =>
      part.kind === 'post-example' ? [part.example] : [],
    );
    assert.deepEqual(
      examples?.map((example) => example.id).sort(),
      EDITOR_EXAMPLE_IDS.filter((id) => !id.startsWith('paywall')).sort(),
    );
    assert.deepEqual(document.availableLanguages, ['en', 'ja', 'ko']);
    assert.doesNotMatch(document.markdown, /<!-- post-example:|file:docs-/);
    for (const example of examples ?? []) {
      assert.ok(
        document.markdown.includes(
          getEditorExample(document.locale, example.id).markdown,
        ),
      );
    }
  }
});

test('paid-section guides render the same approved reader samples and export their canonical Markdown in every language', () => {
  const sources = Object.fromEntries(
    ['en', 'ja', 'ko'].map((locale) => [
      `content/${locale}/paid-sections.md`,
      readFileSync(
        new URL(`../../../docs/content/${locale}/paid-sections.md`, import.meta.url),
        'utf8',
      ),
    ]),
  );
  for (const { document } of compileDocsSources(sources)) {
    const examples = document.content?.flatMap((part) =>
      part.kind === 'post-example' ? [part.example] : [],
    );
    assert.deepEqual(
      examples?.map((example) => example.id),
      ['paywall', 'paywall-no-thumbnail'],
    );
    assert.deepEqual(document.availableLanguages, ['en', 'ja', 'ko']);
    assert.equal(document.status, 'experimental');
    assert.doesNotMatch(document.markdown, /<!-- post-example:|file:docs-/);
    for (const example of examples ?? []) {
      const canonical = getEditorExample(document.locale, example.id);
      assert.deepEqual(example.paywallPreview, canonical.paywallPreview);
      assert.ok(example.paywallPreview);
      assert.ok(document.markdown.includes(canonical.markdown));
      assert.match(canonical.markdown, /BOUT/);
    }
  }
});
