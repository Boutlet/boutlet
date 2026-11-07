import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { DOCS_LOCALES, type DocsLocale, resolveDocsLocale } from '~/lib/docs/locales';
import { docsPath, docsRawPath, docsSearchPath } from '~/lib/docs/paths';

import {
  compileDoc,
  compileDocsSources,
  searchIndexedDocs,
  summarizeDoc,
} from './docs-core';

function source(
  locale: DocsLocale,
  body: string,
  metadata: Record<string, unknown> = {},
) {
  return `<!-- docs: ${JSON.stringify({ id: 'overview', locale, updatedAt: '2026-10-17T05:24:32.000Z', ...metadata })} -->\n\n# Overview\n\n${body}\n`;
}

test('Markdown is the exact raw source and SSR includes safe GFM content and heading anchors', () => {
  const markdown = source(
    'en',
    'Introduction.\n\n## Posts\n\n| Action | Meaning |\n| --- | --- |\n| **Quote** | Add context |\n\n[Social](guides/social.md#quote)',
  );
  const { document } = compileDoc(markdown, 'en', 'overview');

  assert.equal(document.markdown, markdown);
  assert.equal(document.title, 'Overview');
  assert.equal(document.description, 'Introduction.');
  assert.match(document.html, /<h1 id="overview">Overview<\/h1>/);
  assert.match(document.html, /<table>/);
  assert.match(document.html, /<strong>Quote<\/strong>/);
  assert.match(document.html, /href="\/docs\/en\/guides\/social#quote"/);
  assert.deepEqual(document.toc, [{ id: 'posts', title: 'Posts', depth: 2 }]);
  assert.ok(!document.html.includes('<!-- docs:'));
});

test('persisted UTC content dates survive compilation, summaries and raw exports without inventing a publication date', () => {
  const markdown = source('ja', 'Published prose.', {
    updatedAt: '2026-10-17T05:24:32.000Z',
    publishedAt: '2026-10-16T00:00:00Z',
  });
  const { document } = compileDoc(markdown, 'ja', 'overview');
  assert.equal(document.updatedAt, '2026-10-17T05:24:32.000Z');
  assert.equal(summarizeDoc(document).publishedAt, '2026-10-16T00:00:00Z');
  assert.equal(document.markdown, markdown);
  assert.equal(
    Object.hasOwn(
      compileDoc(source('en', 'Body.'), 'en', 'overview').document,
      'publishedAt',
    ),
    false,
  );
});

test('content date validation requires real UTC ISO datetimes without replacing revision time with a later release time', () => {
  for (const updatedAt of [
    undefined,
    '2026-10-17',
    'not-a-date',
    '2026-02-30T00:00:00Z',
    '2026-10-17T14:24:32+09:00',
    '2026-10-17T05:24:32',
  ])
    assert.throws(
      () => compileDoc(source('en', 'Body.', { updatedAt }), 'en', 'overview'),
      /Invalid docs metadata/,
    );
  const { document } = compileDoc(
    source('en', 'Body.', { publishedAt: '2026-10-18T00:00:00Z' }),
    'en',
    'overview',
  );
  assert.equal(document.publishedAt, '2026-10-18T00:00:00Z');
  assert.equal(document.updatedAt, '2026-10-17T05:24:32.000Z');
});

test('translated documents share identity while preserving independent verified content revision dates', () => {
  const corpus = compileDocsSources({
    'content/en/overview.md': source('en', 'English', {
      updatedAt: '2026-10-16T00:00:00Z',
    }),
    'content/ja/overview.md': source('ja', '日本語', {
      updatedAt: '2026-10-17T00:00:00Z',
    }),
    'content/ko/overview.md': source('ko', '한국어', {
      updatedAt: '2026-10-18T00:00:00Z',
    }),
  });
  assert.equal(new Set(corpus.map(({ document }) => document.updatedAt)).size, 3);
  assert.equal(new Set(corpus.map(({ document }) => document.id)).size, 1);
});

test('preview and experimental metadata survive compilation and summaries while unmarked documents stay unchanged', () => {
  for (const status of ['preview', 'experimental']) {
    const markdown = source('en', 'Capabilities with a status marker.', { status });
    const { document } = compileDoc(markdown, 'en', 'overview');
    assert.equal(document.markdown, markdown);
    assert.equal(document.status, status);
    const summary = summarizeDoc(document);
    assert.equal(summary.status, status);
    assert.ok(!('html' in summary));
    assert.ok(!('markdown' in summary));
    assert.ok(!('toc' in summary));
  }
  assert.ok(
    !(
      'status' in compileDoc(source('en', 'Published guide.'), 'en', 'overview').document
    ),
  );
  assert.throws(
    () =>
      compileDoc(source('en', 'Guide.', { status: 'unrecognized' }), 'en', 'overview'),
    /Invalid docs metadata/,
  );
});

test('CJK emphasis next to particles preserves the supplied Markdown and renders searchable text', () => {
  const markdown = source(
    'ko',
    '## **시즌(Season)**은 운영 기간입니다\n\n**보상 모집(Bounty)**이 열립니다.',
  );
  const indexed = compileDoc(markdown, 'ko', 'overview');
  assert.equal(indexed.document.markdown, markdown);
  assert.ok(indexed.document.html.includes('<strong>시즌(Season)</strong>은'));
  assert.ok(indexed.document.html.includes('<strong>보상 모집(Bounty)</strong>이'));
  assert.equal(indexed.document.toc[0].title, '시즌(Season)은 운영 기간입니다');
  assert.ok(!indexed.document.html.includes('**'));
  assert.ok(searchIndexedDocs([indexed], 'ko', '보상 모집')[0]);

  const japanese = source('ja', '**報酬募集（Bounty）**があります。');
  const translated = compileDoc(japanese, 'ja', 'overview').document;
  assert.equal(translated.markdown, japanese);
  assert.ok(translated.html.includes('<strong>報酬募集（Bounty）</strong>があります。'));
});

test('heading ids remain unique across repeats, colliding names, punctuation and CJK', () => {
  const { document } = compileDoc(
    source(
      'ko',
      '## 참여와 보상\nOne\n\n## 참여와 보상\nTwo\n\n## 참여와 보상-1\nThree\n\n## !!!\nFour\n\n### !!!\nFive',
    ),
    'ko',
    'overview',
  );
  const ids = document.toc.map(({ id }) => id);

  assert.deepEqual(ids, [
    '참여와-보상',
    '참여와-보상-1',
    '참여와-보상-1-1',
    'section',
    'section-1',
  ]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(document.html.includes(`id="${id}"`));
});

test('unsafe HTML and URL schemes cannot create active HTML; Markdown code stays escaped', () => {
  const { document } = compileDoc(
    source(
      'en',
      '<script>alert("unsafe")</script>\n\n<iframe src="https://example.com"></iframe>\n\n[Unsafe](javascript:alert%281%29)\n\n![Unsafe](data:image/svg+xml,evil)\n\n```html\n<script>escaped</script>\n```',
    ),
    'en',
    'overview',
  );

  assert.ok(!document.html.includes('<script>'));
  assert.ok(!document.html.includes('<iframe'));
  assert.ok(!document.html.includes('javascript:'));
  assert.ok(!document.html.includes('data:image'));
  assert.ok(document.html.includes('&lt;script&gt;escaped&lt;/script&gt;'));
});

test('unsupported HTML components and author comments do not enter SSR or search text', () => {
  const indexed = compileDoc(
    source(
      'en',
      'Visible prose.\n\n<SpecialWidget secret="hiddenphrase" />\n\n<!-- private-search-word -->',
    ),
    'en',
    'overview',
  );

  assert.ok(!indexed.document.html.includes('SpecialWidget'));
  assert.deepEqual(searchIndexedDocs([indexed], 'en', 'hiddenphrase'), []);
  assert.deepEqual(searchIndexedDocs([indexed], 'en', 'private-search-word'), []);
  assert.equal(searchIndexedDocs([indexed], 'en', 'Visible').length, 1);
});

test('relative Markdown links resolve from nested documents without escaping docs', () => {
  const { document } = compileDoc(
    source(
      'en',
      '[Overview](../overview.md) [Anchor](#posts) [Escape](../../../secret.md) [External](https://example.com/file.md) [Raw](/docs/en/raw/overview.md) [Download](/downloads/example.md)',
    ),
    'en',
    'guides/social',
  );

  assert.match(document.html, /href="\/docs\/en\/overview"/);
  assert.match(document.html, /href="#posts"/);
  assert.ok(!document.html.includes('href="../../../secret.md"'));
  assert.match(document.html, /href="https:\/\/example.com\/file.md"/);
  assert.match(document.html, /href="\/docs\/en\/raw\/overview.md"/);
  assert.match(document.html, /href="\/downloads\/example.md"/);
});

test('wrong locale, missing or malformed metadata, unsupported source paths and invalid headings fail validation', () => {
  assert.throws(
    () => compileDoc(source('en', 'Body.'), 'ko', 'overview'),
    /locale does not match/,
  );
  assert.throws(
    () => compileDoc('# Overview', 'en', 'overview'),
    /Missing docs metadata/,
  );
  assert.throws(
    () => compileDoc('<!-- docs: nope -->\n# Overview', 'en', 'overview'),
    /Invalid docs metadata/,
  );
  assert.throws(
    () => compileDocsSources({ 'content/fr/overview.md': source('en', 'Body.') }),
    /Unsupported document source/,
  );
  assert.throws(
    () => compileDoc(source('en', '# Another title'), 'en', 'overview'),
    /exactly one H1/,
  );
  assert.throws(
    () => compileDoc(source('en', 'Body.'), 'en', '../secret'),
    /Invalid or reserved/,
  );
});

test('locale registry and docs paths support region preferences and encode query and path segments', () => {
  assert.equal(resolveDocsLocale('ko-KR'), 'ko');
  assert.equal(resolveDocsLocale('JA_jp'), 'ja');
  assert.equal(resolveDocsLocale('fr'), 'en');
  assert.equal(docsPath('ko', 'guides/posts'), '/docs/ko/guides/posts');
  assert.equal(docsRawPath('ja', 'guides/posts'), '/docs/ja/raw/guides/posts.md');
  assert.equal(
    docsSearchPath('en', 'post & comment'),
    '/docs/en/search?q=post+%26+comment',
  );
});

test('translation availability comes from actual documents and rejects inconsistent ids and slugs', () => {
  const corpus = compileDocsSources({
    'content/en/overview.md': source('en', 'English.'),
    'content/ko/overview.md': source('ko', '한국어.'),
  });
  assert.deepEqual(corpus[0].document.availableLanguages, ['en', 'ko']);
  const summary = summarizeDoc(corpus[0].document);
  assert.ok(!('html' in summary));
  assert.ok(!('markdown' in summary));
  assert.ok(!('toc' in summary));
  assert.throws(
    () =>
      compileDocsSources({
        'content/en/overview.md': source('en', 'English.'),
        'content/ko/other.md': source('ko', '한국어.'),
      }),
    /slugs must match/,
  );
  assert.throws(
    () =>
      compileDocsSources({
        'content/en/overview.md': source('en', 'English.'),
        'content/ko/overview.md': source('ko', '한국어.', { id: 'another-id' }),
      }),
    /ids must match/,
  );
});

test('search ranks document titles ahead of section headings and body matches', () => {
  const corpus = [
    compileDoc(
      source('en', 'Words.', { id: 'a', title: 'Signals', order: 20 }),
      'en',
      'signals',
    ),
    compileDoc(
      source('en', '## Signals\nContribute signals.', {
        id: 'b',
        order: 10,
        aliases: ['signals'],
      }),
      'en',
      'participation',
    ),
    compileDoc(
      source('en', 'Body mentions signals.', {
        id: 'c',
        order: 0,
        keywords: ['signals'],
      }),
      'en',
      'social',
    ),
  ];
  const results = searchIndexedDocs(corpus, 'en', 'SIGNALS');

  assert.deepEqual(
    results.map(({ document }) => document.slug),
    ['signals', 'participation', 'social'],
  );
  assert.equal(results[0].sectionId, null);
  assert.equal(results[1].sectionTitle, 'Signals');
  assert.equal(results[1].href, '/docs/en/participation#signals');
});

test('search uses localized body text, titles and keywords with Unicode normalization', () => {
  const corpus = [
    compileDoc(
      source('ko', '## 참여 안내\n미션을 확인하고 시그널을 제출하세요.', {
        keywords: ['리액션', '보상'],
      }),
      'ko',
      'overview',
    ),
    compileDoc(
      source('ja', '## 参加の流れ\nミッションを確認してシグナルを投稿します。'),
      'ja',
      'overview',
    ),
    compileDoc(
      source('en', '## Mission\nSubmit a signal.', { aliases: ['SDK'] }),
      'en',
      'overview',
    ),
  ];

  assert.equal(searchIndexedDocs(corpus, 'ko', '미션')[0]?.sectionTitle, '참여 안내');
  assert.equal(searchIndexedDocs(corpus, 'ko', '보상')[0]?.document.locale, 'ko');
  assert.equal(
    searchIndexedDocs(corpus, 'ja', 'ミッション')[0]?.sectionTitle,
    '参加の流れ',
  );
  assert.equal(searchIndexedDocs(corpus, 'en', 'ＳＤＫ')[0]?.document.locale, 'en');
  assert.deepEqual(searchIndexedDocs(corpus, 'en', '미션'), []);
  assert.deepEqual(searchIndexedDocs(corpus, 'ko', 'ミッション'), []);
});

test('search requires every term, returns useful section excerpts and handles blank and missing results', () => {
  const indexed = compileDoc(
    source(
      'en',
      'Introduction.\n\n## Participation\nRead mission requirements and submit a signal to participate.',
    ),
    'en',
    'overview',
  );
  const result = searchIndexedDocs([indexed], 'en', 'mission signal')[0];

  assert.ok(result.excerpt.includes('mission requirements'));
  assert.equal(result.href, '/docs/en/overview#participation');
  assert.deepEqual(searchIndexedDocs([indexed], 'en', 'mission nonexistent'), []);
  assert.deepEqual(searchIndexedDocs([indexed], 'en', ' \n\t '), []);
});

test('all shipped Overview translations compile, expose matching translations and support localized title/body searches', () => {
  const sources = Object.fromEntries(
    DOCS_LOCALES.map(({ code }) => [
      `content/${code}/overview.md`,
      readFileSync(
        new URL(`../../../docs/content/${code}/overview.md`, import.meta.url),
        'utf8',
      ),
    ]),
  );
  const corpus = compileDocsSources(sources);
  assert.equal(corpus.length, 3);
  const queries = { en: 'private keys', ja: '秘密鍵', ko: '비밀 키' };
  for (const { code } of DOCS_LOCALES) {
    const indexed = corpus.find(({ document }) => document.locale === code);
    assert.ok(indexed);
    assert.deepEqual(indexed.document.availableLanguages, ['en', 'ja', 'ko']);
    assert.ok(indexed.document.html.includes('<table>'));
    assert.equal(
      searchIndexedDocs(corpus, code, indexed.document.title)[0]?.document.locale,
      code,
    );
    assert.equal(
      searchIndexedDocs(corpus, code, queries[code])[0]?.document.locale,
      code,
    );
  }
});
