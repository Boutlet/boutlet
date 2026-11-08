import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildEditorExampleMarkdownSnapshot,
  DEFAULT_EDITOR_EXAMPLE_SERVER_DIRECTORY,
} from '../../../../scripts/generate-docs-editor-markdown';
import {
  assertEditorExampleMarkdownEntry,
  EDITOR_EXAMPLE_IDS,
  EDITOR_EXAMPLE_LOCALES,
  editorExampleFixtureHash,
  getEditorExample,
  getEditorExampleFixture,
} from './editor-examples';
import generatedMarkdown from './editor-examples.generated.json';

const projectDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');

test('every localized example has canonical output and globally unique block IDs', () => {
  const ids = new Set<string>();
  for (const locale of EDITOR_EXAMPLE_LOCALES) {
    for (const id of EDITOR_EXAMPLE_IDS) {
      const example = getEditorExample(locale, id);
      assert.ok(example.markdown.trim());
      assert.ok(!example.markdown.includes('file:docs-'));
      for (const block of example.document.blocks) {
        assert.ok(block.id.startsWith(`docs-${locale}-${id}-`));
        assert.ok(!ids.has(block.id), `Duplicate block ID: ${block.id}`);
        ids.add(block.id);
      }
      for (const file of Object.values(example.assets.filesById ?? {})) {
        const asset = file.publicUrl;
        assert.ok(asset?.startsWith('/docs/editor/'));
        assert.ok(existsSync(resolve(projectDirectory, `public${asset}`)));
      }
    }
  }
});

test('unknown examples and unsupported locales fail instead of showing unrelated content', () => {
  assert.throws(() => getEditorExample('en', 'unknown'), /Unknown editor example/);
  assert.throws(
    () => getEditorExample('fr', 'headings'),
    /Unsupported editor example locale/,
  );
});

test('editing a fixture invalidates its generated Markdown until regenerated', () => {
  const fixture = getEditorExampleFixture('en', 'quote');
  const entry = {
    fixtureHash: editorExampleFixtureHash(fixture),
    markdown: '> Example',
  };
  assert.doesNotThrow(() => assertEditorExampleMarkdownEntry(fixture, entry));
  fixture.document.blocks.push({
    id: 'docs-en-quote-new',
    type: 'paragraph',
    content: [{ type: 'text', text: 'A changed example.' }],
  });
  assert.throws(
    () => assertEditorExampleMarkdownEntry(fixture, entry),
    /stale or missing/,
  );
  assert.throws(
    () => assertEditorExampleMarkdownEntry(fixture, undefined),
    /stale or missing/,
  );
});

test('committed Markdown preserves Post extensions and resolves image and video files', () => {
  assert.match(getEditorExample('en', 'headings').markdown, /###### Open questions/);
  // The canonical converter intentionally falls back to plain text for underline.
  assert.match(getEditorExample('en', 'formatting').markdown, /A detail to note/);
  assert.ok(!getEditorExample('en', 'formatting').markdown.includes('<u>'));
  assert.match(getEditorExample('en', 'gallery').markdown, /"type":"imageCarousel"/);
  assert.match(
    getEditorExample('en', 'image').markdown,
    /\/docs\/editor\/observation\.svg/,
  );
  assert.match(getEditorExample('en', 'video').markdown, /\/docs\/editor\/demo\.mp4/);
});

test('paywall Markdown uses the same public card metadata without unlocked example text', () => {
  for (const locale of EDITOR_EXAMPLE_LOCALES) {
    for (const id of ['paywall', 'paywall-no-thumbnail']) {
      const example = getEditorExample(locale, id);
      const fixture = example.paywallPreview;
      assert.ok(fixture);
      assert.ok(example.markdown.includes(fixture.title));
      assert.ok(example.markdown.includes(fixture.key));
      assert.ok(example.markdown.includes('10 BOUT'));
      assert.ok(example.markdown.includes('giwa-sepolia'));
      assert.ok(example.markdown.includes('SANDBOX_ONLY_DO_NOT_PAY'));
      assert.ok(example.markdown.includes('https://example.invalid/md/posts/'));
      assert.equal(
        Object.values(example.assets.filesById ?? {})[0]?.publicUrl,
        fixture.thumbnailUrl,
      );
      assert.ok(
        !/<!-- (?:paywall:|missing-paywall:|boutlet:block)/.test(example.markdown),
      );
      assert.equal(
        example.markdown.includes('![paywall-thumbnail](/docs/editor/observation.svg)'),
        id === 'paywall',
      );
      const heading = fixture.unlockedDocument.blocks[0];
      assert.equal(heading.type, 'heading');
      if (heading.type === 'heading') {
        const firstText = heading.content[0];
        assert.equal(firstText.type, 'text');
        if (firstText.type === 'text')
          assert.ok(!example.markdown.includes(firstText.text));
      }
    }
  }
});

test('editing shared card metadata invalidates its canonical Markdown snapshot', () => {
  const fixture = getEditorExampleFixture('en', 'paywall');
  const entry = { fixtureHash: editorExampleFixtureHash(fixture), markdown: 'Original' };
  fixture.paywallPreview.options[0].priceDisplay = '11';
  assert.throws(
    () => assertEditorExampleMarkdownEntry(fixture, entry),
    /stale or missing/,
  );
});

const serverDirectory =
  process.env.DOCS_EDITOR_SERVER_DIR ?? DEFAULT_EDITOR_EXAMPLE_SERVER_DIRECTORY;
test(
  'all committed examples match the real Server converter and file resolver byte for byte',
  {
    skip: !existsSync(resolve(serverDirectory, 'node_modules/tsx/dist/loader.mjs')),
  },
  () => {
    const current = buildEditorExampleMarkdownSnapshot(serverDirectory);
    assert.deepEqual(current, generatedMarkdown);
  },
);

test('fixture media is self-hosted and the MP4 is the small existing demo asset', () => {
  const video = readFileSync(resolve(projectDirectory, 'public/docs/editor/demo.mp4'));
  assert.ok(video.byteLength < 100_000);
  assert.equal(video.subarray(4, 8).toString(), 'ftyp');
});
