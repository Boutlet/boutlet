import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import {
  getPostCanonicalPath,
  getPostCanonicalVariants,
  getPostLocalization,
  normalizePostLocale,
  postInlineSourceHash,
  readPostInlineTranslation,
  resolvePostLocaleRoute,
} from './post-localization';

const text = (value: string) => [{ type: 'text', text: value }];
const paragraph = (id: string, value: string) => ({
  id,
  type: 'paragraph',
  content: text(value),
});
const base = {
  lang: 'KO',
  accessMode: 'FREE',
  title: '원문 제목',
  previewText: '원문 요약',
  i18n: {
    title: { ko: '원문 제목', en: 'English title' },
    previewText: { ko: '원문 요약', en: 'English summary' },
  },
  document: {
    structure: {
      version: 1,
      blocks: [paragraph('one', '첫 문단'), paragraph('two', '둘째 문단')],
    },
    i18nByBlockId: {
      one: { content: { ko: '첫 문단', en: 'First paragraph' } },
      two: { content: { ko: '둘째 문단', en: 'Second paragraph' } },
    },
  },
};

test('only complete public translations become independent language routes', () => {
  assert.deepEqual(getPostLocalization(base), {
    sourceLocale: 'ko',
    availableLocales: ['ko', 'en'],
  });
  const partial = {
    ...base,
    document: {
      ...base.document,
      i18nByBlockId: { one: base.document.i18nByBlockId.one },
    },
  };
  assert.deepEqual(getPostLocalization(partial).availableLocales, ['ko']);
  assert.deepEqual(
    getPostLocalization({ ...base, i18n: { title: base.i18n.title } }).availableLocales,
    ['ko'],
  );
});

test('valid rich-only translations are eligible, while stale hashes or metadata changes are not', () => {
  const source = base.document.structure.blocks[0].content;
  const payload = {
    version: 1,
    sourceHash: postInlineSourceHash(source),
    nodes: text('First rich paragraph'),
  };
  const map = {
    one: { '$inline:content': { en: payload } },
    two: base.document.i18nByBlockId.two,
  };
  const post = { ...base, document: { ...base.document, i18nByBlockId: map } };
  assert.deepEqual(getPostLocalization(post).availableLocales, ['ko', 'en']);
  for (const invalid of [
    { ...payload, sourceHash: '0'.repeat(64) },
    {
      ...payload,
      nodes: [{ type: 'text', text: 'Changed formatting', marks: { bold: true } }],
    },
    { ...payload, version: 2 },
  ])
    assert.deepEqual(
      getPostLocalization({
        ...post,
        document: {
          ...post.document,
          i18nByBlockId: { ...map, one: { '$inline:content': { en: invalid } } },
        },
      }).availableLocales,
      ['ko'],
    );
});

test('hashes use the localization worker canonical JSON and Node SHA-256 encoding', () => {
  const nodes = [
    { type: 'text', text: '다국어 😀', marks: { italic: true, bold: true } },
  ];
  const canonical =
    '[{"marks":{"bold":true,"italic":true},"text":"다국어 😀","type":"text"}]';
  assert.equal(
    postInlineSourceHash(nodes),
    createHash('sha256').update(canonical).digest('hex'),
  );
});

test('protected code, URL-only links, mentions, bare URLs and numeric-only fields do not block prose translation', () => {
  const protectedBlocks = [
    { id: 'code', type: 'code', code: 'const untranslated = true;' },
    {
      id: 'inline-code',
      type: 'paragraph',
      content: [{ type: 'text', text: 'untranslated.code', marks: { code: true } }],
    },
    {
      id: 'link',
      type: 'paragraph',
      content: [
        {
          type: 'link',
          href: 'https://example.com',
          children: text('https://example.com'),
        },
      ],
    },
    {
      id: 'mention',
      type: 'paragraph',
      content: [{ type: 'mention', handle: 'author' }],
    },
    paragraph('url', 'https://example.com/path'),
    paragraph('numbers', '123.45'),
  ];
  assert.deepEqual(
    getPostLocalization({
      ...base,
      document: {
        ...base.document,
        structure: {
          version: 1,
          blocks: [...base.document.structure.blocks, ...protectedBlocks],
        },
      },
    }).availableLocales,
    ['ko', 'en'],
  );
});

test('nested list and table cell prose must also be fully translated', () => {
  const post = {
    ...base,
    title: null,
    previewText: null,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'list',
            type: 'list',
            items: [
              {
                id: 'parent',
                content: text('부모'),
                children: [{ id: 'child', content: text('자식') }],
              },
            ],
          },
          { id: 'table', type: 'table', rows: [{ cells: [{ content: text('값') }] }] },
        ],
      },
      i18nByBlockId: {
        list: { 'item:parent': { en: 'Parent' }, 'item:child': { en: 'Child' } },
        table: { 'row:0:cell:0': { en: 'Value' } },
      },
    },
  };
  assert.deepEqual(getPostLocalization(post).availableLocales, ['ko', 'en']);
  assert.deepEqual(
    getPostLocalization({
      ...post,
      document: {
        ...post.document,
        i18nByBlockId: { list: { 'item:parent': { en: 'Parent' } } },
      },
    }).availableLocales,
    ['ko'],
  );
});

test('edited source maps, known outdated localization versions and stale jobs are not advertised', () => {
  assert.deepEqual(
    getPostLocalization({ ...base, title: '수정된 제목' }).availableLocales,
    ['ko'],
  );
  assert.deepEqual(
    getPostLocalization({
      ...base,
      document: {
        ...base.document,
        structure: {
          version: 1,
          blocks: [paragraph('one', '수정된 문단'), base.document.structure.blocks[1]],
        },
      },
    }).availableLocales,
    ['ko'],
  );
  assert.deepEqual(
    getPostLocalization({ ...base, i18n: { ...base.i18n, localizationVersion: 1 } })
      .availableLocales,
    ['ko'],
  );
  assert.deepEqual(
    getPostLocalization({
      ...base,
      lastEditedAt: '2026-10-05T01:00:00Z',
      lastLocalizedAt: '2026-10-05T00:00:00Z',
    }).availableLocales,
    ['ko'],
  );
  assert.deepEqual(
    getPostLocalization({ ...base, lastEditedAt: '2026-10-05T01:00:00Z' })
      .availableLocales,
    ['ko', 'en'],
  );
});

test('paid-only text and translations do not change publicly eligible languages for buyers', () => {
  const post = {
    ...base,
    accessMode: 'BLOCK_PAYWALL',
    document: {
      ...base.document,
      structure: {
        version: 1,
        blocks: [
          ...base.document.structure.blocks,
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
    },
  };
  const paywall = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-10-06T00:00:00Z',
    structure: { version: 1, blocks: [paragraph('secret', '번역되지 않은 유료 내용')] },
  };
  assert.deepEqual(
    getPostLocalization(post, {
      paywallsByKey: { paid: paywall },
      now: Date.parse('2026-10-05T00:00:00Z'),
    }).availableLocales,
    ['ko', 'en'],
  );
  assert.deepEqual(
    getPostLocalization(post, {
      paywallsByKey: { paid: paywall },
      now: Date.parse('2026-10-06T00:00:00Z'),
    }).availableLocales,
    ['ko'],
  );
  assert.deepEqual(
    getPostLocalization({
      ...base,
      accessMode: 'PREMIUM',
      document: {
        structure: { version: 1, blocks: [paragraph('secret', '비공개 내용')] },
      },
    }).availableLocales,
    ['ko', 'en'],
  );
});

test('real source languages outside the UI set redirect to the original base without inventing English', () => {
  const source = {
    ...base,
    lang: 'ES',
    i18n: null,
    title: 'Título',
    previewText: 'Descripción',
    document: null,
  };
  assert.deepEqual(getPostLocalization(source), {
    sourceLocale: 'es',
    availableLocales: ['es'],
  });
  assert.deepEqual(
    resolvePostLocaleRoute({
      postId: 'id',
      requestedLocale: 'es',
      preferredLocale: 'en',
      localization: getPostLocalization(source),
    }),
    {
      contentLocale: 'es',
      canonicalPath: '/posts/id',
      notFound: false,
      redirect: { status: 302, path: '/posts/id' },
    },
  );
  assert.equal(normalizePostLocale('ES-es'), 'es');
  assert.equal(normalizePostLocale('en_US'), null);
  assert.equal(normalizePostLocale('UNKNOWN'), null);
});

test('base requests always use the source even when a preferred translation is available', () => {
  const localization = getPostLocalization(base);
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'post/id', preferredLocale: 'en-US', localization }),
    { contentLocale: 'ko', canonicalPath: '/posts/post%2Fid', notFound: false },
  );
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', preferredLocale: 'ja', localization }),
    { contentLocale: 'ko', canonicalPath: '/posts/id', notFound: false },
  );
  assert.deepEqual(
    resolvePostLocaleRoute({
      postId: 'id',
      requestedLocale: 'ko',
      preferredLocale: 'en',
      localization,
    }),
    {
      contentLocale: 'ko',
      canonicalPath: '/posts/id',
      notFound: false,
      redirect: { status: 302, path: '/posts/id' },
    },
  );
});

test('missing translations redirect temporarily, supported aliases permanently, and unrelated languages 404', () => {
  const localization = getPostLocalization(base);
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'ja', localization })
      .redirect,
    { status: 302, path: '/posts/id' },
  );
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'EN-us', localization })
      .redirect,
    { status: 308, path: '/posts/id/en' },
  );
  for (const requestedLocale of ['fr', 'es', 'xx', 'en_US', '../en'])
    assert.equal(
      resolvePostLocaleRoute({ postId: 'id', requestedLocale, localization }).notFound,
      true,
    );
});

test('unknown original languages remain at the base URL without false English routes or redirect loops', () => {
  const localization = getPostLocalization({
    lang: 'UNKNOWN',
    title: '원문',
    i18n: null,
  });
  assert.deepEqual(localization, { sourceLocale: null, availableLocales: [] });
  const baseRoute = resolvePostLocaleRoute({
    postId: 'id',
    preferredLocale: 'en',
    localization,
  });
  assert.equal(baseRoute.canonicalPath, '/posts/id');
  assert.equal(baseRoute.redirect, undefined);
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'en', localization })
      .redirect,
    { status: 302, path: '/posts/id' },
  );
});

const mediaOnly = {
  lang: 'KO',
  accessMode: 'FREE',
  title: null,
  previewText: null,
  document: {
    structure: {
      version: 1,
      blocks: [{ id: 'image', type: 'image', fileId: 'image-file', alt: 'photo.jpg' }],
    },
  },
};

test('complete media-only documents use one neutral URL without changing their stored source language', () => {
  for (const lang of ['KO', 'ES', 'UNKNOWN']) {
    const post = { ...mediaOnly, lang };
    const localization = getPostLocalization(post);
    assert.equal(localization.languageNeutral, true);
    assert.equal(localization.sourceLocale, normalizePostLocale(lang));
    assert.deepEqual(localization.availableLocales, []);
    assert.equal(post.lang, lang);
    for (const preferredLocale of ['en', 'ko', 'ja'])
      assert.deepEqual(
        resolvePostLocaleRoute({ postId: 'media/id', preferredLocale, localization }),
        {
          contentLocale: null,
          canonicalPath: '/posts/media%2Fid',
          notFound: false,
        },
      );
    for (const requestedLocale of [
      'en',
      'ko',
      'ja',
      'EN-us',
      ...(lang === 'ES' ? ['es'] : []),
    ])
      assert.deepEqual(
        resolvePostLocaleRoute({ postId: 'media/id', requestedLocale, localization }),
        {
          contentLocale: null,
          canonicalPath: '/posts/media%2Fid',
          notFound: false,
          redirect: { status: 302, path: '/posts/media%2Fid' },
        },
      );
    for (const requestedLocale of ['xx', 'en_US', '../en', 'fr'])
      assert.equal(
        resolvePostLocaleRoute({ postId: 'media/id', requestedLocale, localization })
          .notFound,
        true,
      );
  }
});

test('emoji, numbers, URL-only labels and official external widgets do not invent an authored language', () => {
  const blocks = [
    ...mediaOnly.document.structure.blocks,
    paragraph('emoji', '📷 123.45'),
    {
      id: 'url',
      type: 'paragraph',
      content: [
        {
          type: 'link',
          href: 'https://example.com',
          children: text('https://example.com'),
        },
      ],
    },
    {
      id: 'mention',
      type: 'paragraph',
      content: [{ type: 'mention', handle: 'author' }],
    },
    {
      id: 'external',
      type: 'embed',
      provider: 'youtube',
      videoId: 'video',
      title: 'Generated YouTube title',
    },
    {
      id: 'preview',
      type: 'linkPreview',
      url: 'https://example.com',
      title: 'External fetched title',
    },
  ];
  assert.equal(
    getPostLocalization({ ...mediaOnly, document: { structure: { version: 1, blocks } } })
      .languageNeutral,
    true,
  );
});

test('visible authored title, preview, captions, headings, table labels and link labels prevent neutral URLs', () => {
  for (const field of ['title', 'previewText'])
    assert.equal(
      getPostLocalization({ ...mediaOnly, [field]: '설명' }).languageNeutral,
      undefined,
    );
  const blocks = [
    { id: 'image', type: 'image', fileId: 'file', caption: text('사진 설명') },
    { id: 'video', type: 'video', fileId: 'file', caption: text('영상 설명') },
    { id: 'heading', type: 'heading', content: text('제목') },
    { id: 'quote', type: 'quote', content: [], cite: '인용 출처' },
    {
      id: 'list',
      type: 'list',
      items: [
        { id: 'parent', content: [], children: [{ id: 'child', content: text('내용') }] },
      ],
    },
    { id: 'table', type: 'table', headers: [{ content: text('항목') }], rows: [] },
    { id: 'table-caption', type: 'table', caption: text('표 설명'), rows: [] },
    {
      id: 'link-label',
      type: 'paragraph',
      content: [
        { type: 'link', href: 'https://example.com', children: text('설명 링크') },
      ],
    },
    {
      id: 'preview',
      type: 'linkPreview',
      url: 'https://example.com',
      edited: true,
      title: '사용자 작성 제목',
    },
  ];
  for (const block of blocks)
    assert.equal(
      getPostLocalization({
        ...mediaOnly,
        document: { structure: { version: 1, blocks: [block] } },
      }).languageNeutral,
      undefined,
      block.id,
    );
});

test('hidden carousel captions remain structural metadata rather than visible post language', () => {
  const post = {
    ...mediaOnly,
    document: {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'gallery',
            type: 'imageCarousel',
            items: [
              { id: 'one', fileId: 'file', caption: text('마크다운에만 남기는 캡션') },
            ],
          },
        ],
      },
    },
  };
  assert.equal(getPostLocalization(post).languageNeutral, true);
});

test('thin, malformed and unsupported documents never prove language neutrality', () => {
  for (const document of [
    undefined,
    null,
    {},
    { structure: null },
    { structure: { version: 2, blocks: [] } },
    { structure: { version: 1, blocks: [{ id: 'unknown', type: 'future-block' }] } },
    {
      structure: {
        version: 1,
        blocks: [
          {
            id: 'raw-html',
            type: 'html',
            html: '<img src="https://example.com/image.jpg">',
          },
        ],
      },
    },
  ]) {
    const localization = getPostLocalization({ ...mediaOnly, document });
    assert.equal(localization.languageNeutral, undefined);
    assert.deepEqual(localization.availableLocales, ['ko']);
  }
});

test('premium bodies remain language-specific until every POST gate is publicly free and the full document is known', () => {
  const now = Date.parse('2026-10-05T00:00:00Z');
  const open = {
    scope: 'POST',
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-10-04T00:00:00Z',
  };
  const premium = { ...mediaOnly, accessMode: 'PREMIUM' };
  for (const paywallsByKey of [
    {},
    { gate: { ...open, freeUnlockEnabled: false } },
    { gate: { ...open, freeUnlockAt: '2026-10-06T00:00:00Z' } },
    { gate: open, locked: { scope: 'POST' } },
  ])
    assert.equal(
      getPostLocalization(premium, { now, paywallsByKey }).languageNeutral,
      undefined,
    );
  assert.equal(
    getPostLocalization(premium, { now, paywallsByKey: { gate: open } }).languageNeutral,
    true,
  );
  assert.equal(
    getPostLocalization(
      { ...premium, document: null },
      { now, paywallsByKey: { gate: open } },
    ).languageNeutral,
    undefined,
  );
});

test('missing, locked, unknown and newly public block paywalls cannot hide authored prose behind a neutral URL', () => {
  const now = Date.parse('2026-10-05T00:00:00Z');
  const post = {
    ...mediaOnly,
    accessMode: 'BLOCK_PAYWALL',
    document: {
      structure: {
        version: 1,
        blocks: [
          ...mediaOnly.document.structure.blocks,
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
    },
  };
  const freeGate = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-10-04T00:00:00Z',
    structure: mediaOnly.document.structure,
  };
  for (const paywallsByKey of [
    {},
    { paid: { ...freeGate, freeUnlockEnabled: false } },
    { paid: { ...freeGate, freeUnlockAt: '2026-10-06T00:00:00Z' } },
    { paid: { ...freeGate, structure: undefined } },
    {
      paid: {
        ...freeGate,
        structure: { version: 1, blocks: [paragraph('paid', '유료 본문')] },
      },
    },
  ])
    assert.equal(
      getPostLocalization(post, { now, paywallsByKey }).languageNeutral,
      undefined,
    );
  assert.equal(
    getPostLocalization(post, { now, paywallsByKey: { paid: freeGate } }).languageNeutral,
    true,
  );
});

test('an unknown source never adopts an available translation on the base URL', () => {
  const localization = getPostLocalization({ ...base, lang: 'UNKNOWN' });
  assert.equal(localization.sourceLocale, null);
  assert.ok(localization.availableLocales.includes('en'));
  const source = resolvePostLocaleRoute({
    postId: 'id',
    preferredLocale: 'en',
    localization,
  });
  assert.deepEqual(source, {
    contentLocale: null,
    canonicalPath: '/posts/id',
    notFound: false,
  });
  assert.equal(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'en', localization })
      .contentLocale,
    'en',
  );
});

test('rich translations allow nested link labels while preserving all metadata and protected leaves', () => {
  const source = [
    { type: 'text', text: '본문 ', marks: { bold: true } },
    {
      type: 'link',
      href: 'https://example.com/guide?q=original#part',
      title: 'Original tooltip',
      children: [
        { type: 'text', text: '안내 ', marks: { italic: true } },
        {
          type: 'link',
          href: 'https://example.com/nested',
          title: 'Nested tooltip',
          children: [
            { type: 'text', text: '자세히', marks: { underline: true } },
            { type: 'text', text: 'literal.code', marks: { code: true } },
            { type: 'mention', handle: 'author', label: 'Original author' },
            { type: 'br' },
          ],
        },
      ],
    },
  ];
  const translated = structuredClone(source);
  translated[0].text = 'Body ';
  translated[1].children![0].text = 'Guide ';
  translated[1].children![1].children![0].text = 'Details';
  const payload = {
    version: 1,
    sourceHash: postInlineSourceHash(source),
    nodes: translated,
  };
  const read = (value: unknown) =>
    readPostInlineTranslation({
      i18nByBlockId: {
        block: {
          '$inline:content': { en: value },
          content: { en: '  Safe plain fallback  ' },
        },
      },
      blockId: 'block',
      key: 'content',
      locale: 'en',
      sourceNodes: source,
    });
  assert.deepEqual(read(payload), { localizedNodes: translated });
  const originalSource = structuredClone(source);
  const originalTranslated = structuredClone(translated);
  type MutableNode = {
    type?: string;
    text?: unknown;
    href?: string;
    title?: string;
    handle?: string;
    label?: string;
    marks?: Record<string, unknown>;
    children?: MutableNode[];
    unexpected?: boolean;
  };
  const changes: [string, (nodes: MutableNode[]) => void][] = [
    ['top-level count', (nodes) => nodes.pop()],
    ['child added', (nodes) => nodes[1].children!.push({ type: 'br' })],
    ['child removed', (nodes) => nodes[1].children!.pop()],
    ['child order', (nodes) => nodes[1].children!.reverse()],
    ['outer href', (nodes) => (nodes[1].href = 'https://evil.example')],
    ['outer title', (nodes) => (nodes[1].title = 'Translated tooltip')],
    ['link metadata added', (nodes) => (nodes[1].unexpected = true)],
    ['link metadata removed', (nodes) => delete nodes[1].title],
    ['leaf marks removed', (nodes) => delete nodes[1].children![0].marks],
    ['leaf marks added', (nodes) => (nodes[1].children![0].marks!.bold = true)],
    ['leaf metadata added', (nodes) => (nodes[1].children![0].unexpected = true)],
    ['invalid text', (nodes) => (nodes[1].children![0].text = 42)],
    ['nested href', (nodes) => (nodes[1].children![1].href = 'https://evil.example')],
    ['nested title', (nodes) => (nodes[1].children![1].title = 'Changed tooltip')],
    ['nested child count', (nodes) => nodes[1].children![1].children!.pop()],
    ['code text', (nodes) => (nodes[1].children![1].children![1].text = 'modified.code')],
    ['code mark', (nodes) => delete nodes[1].children![1].children![1].marks!.code],
    ['mention handle', (nodes) => (nodes[1].children![1].children![2].handle = 'other')],
    [
      'mention label',
      (nodes) => (nodes[1].children![1].children![2].label = 'Translated author'),
    ],
    ['break type', (nodes) => (nodes[1].children![1].children![3].type = 'future')],
    ['break metadata', (nodes) => (nodes[1].children![1].children![3].unexpected = true)],
  ];
  for (const [name, change] of changes) {
    const nodes = structuredClone(translated) as MutableNode[];
    change(nodes);
    assert.deepEqual(
      read({ ...payload, nodes }),
      { plainText: 'Safe plain fallback' },
      name,
    );
  }
  for (const invalid of [
    { ...payload, version: 2 },
    { ...payload, sourceHash: '0'.repeat(64) },
    { ...payload, nodes: [{ ...translated[1], children: null }] },
  ])
    assert.deepEqual(read(invalid), { plainText: 'Safe plain fallback' });
  assert.deepEqual(source, originalSource);
  assert.deepEqual(translated, originalTranslated);
});

test('rich source hashes retain link URLs, titles, nested labels, marks and protected nodes', () => {
  const source = [
    {
      type: 'link',
      href: 'https://example.com',
      title: 'Original title',
      children: [
        { type: 'text', text: '안내 😀', marks: { italic: true, bold: true } },
        { type: 'mention', handle: 'author', label: 'Author' },
      ],
    },
  ];
  const canonical =
    '[{"children":[{"marks":{"bold":true,"italic":true},"text":"안내 😀","type":"text"},{"handle":"author","label":"Author","type":"mention"}],"href":"https://example.com","title":"Original title","type":"link"}]';
  const sourceHash = createHash('sha256').update(canonical).digest('hex');
  assert.equal(postInlineSourceHash(source), sourceHash);
  const changed = [
    [{ ...source[0], href: 'https://example.com/changed' }],
    [{ ...source[0], title: 'Changed title' }],
    [{ ...source[0], children: text('변경된 안내') }],
    [
      {
        ...source[0],
        children: [{ type: 'text', text: '안내 😀' }, source[0].children[1]],
      },
    ],
    [
      {
        ...source[0],
        children: [source[0].children[0], { type: 'mention', handle: 'other' }],
      },
    ],
  ];
  for (const nodes of changed) assert.notEqual(postInlineSourceHash(nodes), sourceHash);
});

test('authored link labels are required recursively in every public translated field', () => {
  const label = (value: string) => [
    {
      type: 'link',
      href: 'https://example.com/outer',
      title: 'Protected tooltip',
      children: [
        {
          type: 'link',
          href: 'https://example.com/inner',
          children: text(value),
        },
      ],
    },
  ];
  const source = label('원문 링크');
  const payload = (value: string) => ({
    version: 1,
    sourceHash: postInlineSourceHash(source),
    nodes: label(value),
  });
  const translatedField = () => ({
    en: payload('English link'),
    ja: payload('日本語のリンク'),
  });
  const post = {
    lang: 'KO',
    accessMode: 'FREE',
    i18n: { localizationVersion: 3 },
    document: {
      structure: {
        version: 1,
        blocks: [
          { id: 'paragraph', type: 'paragraph', content: source },
          { id: 'heading', type: 'heading', content: source },
          { id: 'quote', type: 'quote', content: source },
          { id: 'image', type: 'image', fileId: 'image', caption: source },
          { id: 'video', type: 'video', fileId: 'video', caption: source },
          {
            id: 'list',
            type: 'list',
            items: [
              { id: 'parent', content: [], children: [{ id: 'child', content: source }] },
            ],
          },
          { id: 'table', type: 'table', rows: [{ cells: [{ content: source }] }] },
        ],
      },
      i18nByBlockId: {
        paragraph: { '$inline:content': translatedField() },
        heading: { '$inline:content': translatedField() },
        quote: { '$inline:content': translatedField() },
        image: { '$inline:caption': translatedField() },
        video: { '$inline:caption': translatedField() },
        list: { '$inline:item:child': translatedField() },
        table: { '$inline:row:0:cell:0': translatedField() },
      },
    },
  };
  assert.deepEqual(getPostLocalization(post).availableLocales, ['ko', 'en', 'ja']);
  assert.equal(getPostLocalization(post).languageNeutral, undefined);
  for (const [blockId, fields] of Object.entries(post.document.i18nByBlockId)) {
    const key = Object.keys(fields)[0];
    const missing = {
      ...post,
      document: {
        ...post.document,
        i18nByBlockId: {
          ...post.document.i18nByBlockId,
          [blockId]: { [key]: { ja: payload('日本語のリンク') } },
        },
      },
    };
    assert.deepEqual(
      getPostLocalization(missing).availableLocales,
      ['ko', 'ja'],
      blockId,
    );
    const tampered = {
      ...post,
      document: {
        ...post.document,
        i18nByBlockId: {
          ...post.document.i18nByBlockId,
          [blockId]: {
            [key]: { en: { ...payload('English link'), sourceHash: 'stale' } },
          },
        },
      },
    };
    assert.deepEqual(getPostLocalization(tampered).availableLocales, ['ko'], blockId);
  }
});

test('incomplete authored link labels exclude legacy routes while plain v2 prose remains complete', () => {
  const source = [
    {
      type: 'link',
      href: 'https://example.com',
      children: text('원문 링크'),
    },
  ];
  const linkOnly = {
    lang: 'KO',
    i18n: { localizationVersion: 2 },
    document: {
      structure: {
        version: 1,
        blocks: [{ id: 'link', type: 'paragraph', content: source }],
      },
      i18nByBlockId: { link: { content: { ko: '원문 링크', en: '원문 링크' } } },
    },
  };
  assert.deepEqual(getPostLocalization(linkOnly).availableLocales, ['ko']);
  const withTitle = {
    ...linkOnly,
    title: '원문 제목',
    i18n: { localizationVersion: 2, title: { ko: '원문 제목', en: 'English title' } },
  };
  assert.deepEqual(getPostLocalization(withTitle).availableLocales, ['ko']);
  const mixed = {
    ...linkOnly,
    document: {
      structure: {
        version: 1,
        blocks: [
          { id: 'link', type: 'paragraph', content: [...text('본문 '), ...source] },
        ],
      },
      i18nByBlockId: {
        link: { content: { ko: '본문 원문 링크', en: 'Body 원문 링크' } },
      },
    },
  };
  assert.deepEqual(getPostLocalization(mixed).availableLocales, ['ko']);
  // Compatibility readers may still show legacy prose while leaving link text
  // protected. That readable fallback does not make the full page translated.
  assert.deepEqual(
    readPostInlineTranslation({
      i18nByBlockId: mixed.document.i18nByBlockId,
      blockId: 'link',
      key: 'content',
      locale: 'en',
      sourceNodes: mixed.document.structure.blocks[0].content,
    }),
    { plainText: 'Body 원문 링크' },
  );
  for (const localizationVersion of [2, 3])
    assert.deepEqual(
      getPostLocalization({ ...base, i18n: { ...base.i18n, localizationVersion } })
        .availableLocales,
      ['ko', 'en'],
    );
  const missingV3 = {
    ...withTitle,
    i18n: { ...withTitle.i18n, localizationVersion: 3 },
    document: { ...withTitle.document, i18nByBlockId: {} },
  };
  assert.deepEqual(getPostLocalization(missingV3).availableLocales, ['ko']);
  assert.deepEqual(
    getPostLocalization({
      ...missingV3,
      document: {
        ...missingV3.document,
        i18nByBlockId: {
          link: {
            '$inline:content': {
              en: {
                version: 1,
                sourceHash: postInlineSourceHash(source),
                nodes: [{ ...source[0], children: text('English link') }],
              },
            },
          },
        },
      },
    }).availableLocales,
    ['ko', 'en'],
  );
});

test('URL-only link labels stay neutral when their URL is split across styled leaves', () => {
  const labels = [
    { href: 'https://example.com/', parts: ['example.', 'com'] },
    { href: 'https://example.com/', parts: ['http://exam', 'ple.com'] },
    { href: 'https://example.com/path', parts: ['https://exam', 'ple.com/path'] },
    { href: 'https://elsewhere.example', parts: ['www.exam', 'ple.com/path'] },
    { href: 'https://elsewhere.example', parts: ['other.', 'example/path'] },
    { href: 'https://elsewhere.example', parts: ['mailto:user', '@example.com'] },
  ];
  for (const { href, parts } of labels) {
    const nodes = [
      {
        type: 'link',
        href,
        children: parts.map((value, index) => ({
          type: 'text',
          text: value,
          marks: { bold: index === 0 },
        })),
      },
    ];
    const post = {
      lang: 'KO',
      i18n: { localizationVersion: 3 },
      document: {
        structure: {
          version: 1,
          blocks: [{ id: 'url', type: 'paragraph', content: nodes }],
        },
      },
    };
    assert.deepEqual(getPostLocalization(post), {
      sourceLocale: 'ko',
      availableLocales: [],
      languageNeutral: true,
    });
    assert.deepEqual(
      getPostLocalization({
        ...base,
        i18n: { ...base.i18n, localizationVersion: 3 },
        document: {
          ...base.document,
          structure: {
            version: 1,
            blocks: [
              ...base.document.structure.blocks,
              ...post.document.structure.blocks,
            ],
          },
        },
      }).availableLocales,
      ['ko', 'en'],
    );
  }
});

test('newly public paywalls require translations of their authored link labels', () => {
  const nodes = [
    { type: 'link', href: 'https://example.com', children: text('유료 안내') },
  ];
  const post = {
    ...base,
    accessMode: 'BLOCK_PAYWALL',
    i18n: { ...base.i18n, localizationVersion: 3 },
    document: {
      ...base.document,
      structure: {
        version: 1,
        blocks: [
          ...base.document.structure.blocks,
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
    },
  };
  const paywall = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: '2026-10-28T00:00:00Z',
    structure: {
      version: 1,
      blocks: [{ id: 'secret', type: 'paragraph', content: nodes }],
    },
  };
  assert.deepEqual(
    getPostLocalization(post, {
      paywallsByKey: { paid: paywall },
      now: Date.parse('2026-10-27T00:00:00Z'),
    }).availableLocales,
    ['ko', 'en'],
  );
  const options = {
    paywallsByKey: { paid: paywall },
    now: Date.parse('2026-10-28T00:00:00Z'),
  };
  assert.deepEqual(getPostLocalization(post, options).availableLocales, ['ko']);
  assert.deepEqual(
    getPostLocalization(post, {
      ...options,
      paywallsByKey: {
        paid: {
          ...paywall,
          i18nByBlockId: {
            secret: {
              '$inline:content': {
                en: {
                  version: 1,
                  sourceHash: postInlineSourceHash(nodes),
                  nodes: [{ ...nodes[0], children: text('Paid guide') }],
                },
              },
            },
          },
        },
      },
    }).availableLocales,
    ['ko', 'en'],
  );
});

test('canonical variants contain the original base and only complete translation URLs', () => {
  const localization = {
    sourceLocale: 'ko',
    availableLocales: ['ko', 'en', 'ja', 'en', 'es'],
  };
  assert.deepEqual(getPostCanonicalVariants('post/id', localization), [
    { locale: 'ko', path: '/posts/post%2Fid' },
    { locale: 'en', path: '/posts/post%2Fid/en' },
    { locale: 'ja', path: '/posts/post%2Fid/ja' },
  ]);
  for (const [locale, expected] of [
    [null, '/posts/post%2Fid'],
    [undefined, '/posts/post%2Fid'],
    ['KO-kr', '/posts/post%2Fid'],
    ['EN-us', '/posts/post%2Fid/en'],
    ['ja', '/posts/post%2Fid/ja'],
    ['es', '/posts/post%2Fid'],
    ['xx', '/posts/post%2Fid'],
  ] as const)
    assert.equal(getPostCanonicalPath('post/id', locale, localization), expected);
  for (const variant of getPostCanonicalVariants('post/id', localization)) {
    const policy = resolvePostLocaleRoute({
      postId: 'post/id',
      localization,
      requestedLocale: variant.path === '/posts/post%2Fid' ? undefined : variant.locale,
    });
    assert.equal(policy.notFound, false);
    assert.equal(policy.redirect, undefined);
    assert.equal(policy.canonicalPath, variant.path);
  }
});

test('unknown and neutral originals never invent language routes or hide actual translations', () => {
  const unknown = {
    sourceLocale: null,
    availableLocales: ['en', 'ko', 'ja'],
  };
  assert.deepEqual(getPostCanonicalVariants('id', unknown), [
    { locale: null, path: '/posts/id' },
    { locale: 'en', path: '/posts/id/en' },
    { locale: 'ja', path: '/posts/id/ja' },
    { locale: 'ko', path: '/posts/id/ko' },
  ]);
  assert.deepEqual(
    getPostCanonicalVariants('id', {
      ...unknown,
      sourceLocale: 'es',
      languageNeutral: true,
    }),
    [{ locale: null, path: '/posts/id' }],
  );
  assert.deepEqual(
    getPostCanonicalVariants('id', {
      sourceLocale: 'es',
      availableLocales: ['es', 'en'],
    }),
    [
      { locale: 'es', path: '/posts/id' },
      { locale: 'en', path: '/posts/id/en' },
    ],
  );
  assert.deepEqual(
    resolvePostLocaleRoute({
      postId: 'id',
      requestedLocale: 'und',
      localization: unknown,
    }),
    { contentLocale: null, canonicalPath: '/posts/id', notFound: true },
  );
});

test('source and unavailable aliases stay temporary while only complete translation aliases use 308', () => {
  for (const sourceLocale of ['en', 'es', 'ko', 'ja', 'fr', 'de', 'ru', 'zh']) {
    const localization = {
      sourceLocale,
      availableLocales: [sourceLocale, 'en', 'ja', 'ko'],
    };
    for (const requestedLocale of [sourceLocale, `${sourceLocale.toUpperCase()}-US`])
      assert.deepEqual(
        resolvePostLocaleRoute({ postId: 'id', requestedLocale, localization }),
        {
          contentLocale: sourceLocale,
          canonicalPath: '/posts/id',
          notFound: false,
          redirect: { status: 302, path: '/posts/id' },
        },
      );
  }
  const localization = { sourceLocale: 'ko', availableLocales: ['ko', 'en'] };
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'JA-jp', localization })
      .redirect,
    { status: 302, path: '/posts/id' },
  );
  assert.deepEqual(
    resolvePostLocaleRoute({ postId: 'id', requestedLocale: 'EN-us', localization }),
    {
      contentLocale: 'en',
      canonicalPath: '/posts/id/en',
      notFound: false,
      redirect: { status: 308, path: '/posts/id/en' },
    },
  );
  for (const requestedLocale of ['xx', 'en_US', '../en', 'en-'])
    assert.deepEqual(
      resolvePostLocaleRoute({ postId: 'id', requestedLocale, localization }),
      { contentLocale: 'ko', canonicalPath: '/posts/id', notFound: true },
    );
});

test('v2 rich link translations can be complete but a stale rich payload cannot fall back into indexability', () => {
  const sourceNodes = [
    ...text('본문 '),
    { type: 'link', href: 'https://example.com', children: text('자세히') },
  ];
  const localizedNodes = [
    ...text('Body '),
    { type: 'link', href: 'https://example.com', children: text('Details') },
  ];
  const payload = {
    version: 1,
    sourceHash: postInlineSourceHash(sourceNodes),
    nodes: localizedNodes,
  };
  const post = {
    lang: 'KO',
    i18n: { localizationVersion: 2 },
    document: {
      structure: {
        version: 1,
        blocks: [{ id: 'one', type: 'paragraph', content: sourceNodes }],
      },
      i18nByBlockId: {
        one: {
          '$inline:content': { en: payload },
          content: { en: 'Body 자세히' },
        },
      },
    },
  };
  assert.deepEqual(getPostLocalization(post).availableLocales, ['ko', 'en']);
  const staleMap = {
    one: {
      ...post.document.i18nByBlockId.one,
      '$inline:content': { en: { ...payload, sourceHash: 'stale' } },
    },
  };
  const stale = getPostLocalization({
    ...post,
    document: { ...post.document, i18nByBlockId: staleMap },
  });
  assert.deepEqual(stale.availableLocales, ['ko']);
  assert.deepEqual(getPostCanonicalVariants('id', stale), [
    { locale: 'ko', path: '/posts/id' },
  ]);
  assert.deepEqual(
    readPostInlineTranslation({
      i18nByBlockId: staleMap,
      blockId: 'one',
      key: 'content',
      locale: 'en',
      sourceNodes,
    }),
    { plainText: 'Body 자세히' },
  );
});

test('publicly unlocked paywalls use their own current map even when public block IDs collide', () => {
  const now = Date.parse('2026-11-25T00:00:00Z');
  const post = {
    lang: 'KO',
    accessMode: 'BLOCK_PAYWALL',
    i18n: { localizationVersion: 2 },
    document: {
      structure: {
        version: 1,
        blocks: [
          paragraph('shared', '공개 내용'),
          { id: 'gate', type: 'paywall', key: 'paid' },
        ],
      },
      i18nByBlockId: { shared: { content: { en: 'Public content' } } },
    },
  };
  const paywall = {
    scope: 'BLOCK',
    freeUnlockEnabled: true,
    freeUnlockAt: new Date(0),
    contentHash: 'current',
    structure: { version: 1, blocks: [paragraph('shared', '공개된 유료 내용')] },
  };
  assert.deepEqual(
    getPostLocalization(post, { now, paywallsByKey: { paid: paywall } }).availableLocales,
    ['ko'],
  );
  const i18nByBlockId = {
    shared: { content: { en: 'Released paid content' } },
    __bodyLocalization: {
      version: 1,
      status: 'SUCCEEDED',
      sourceLanguage: 'ko',
      contentHash: 'current',
    },
  };
  assert.deepEqual(
    getPostLocalization(post, {
      now,
      paywallsByKey: { paid: { ...paywall, i18nByBlockId } },
    }).availableLocales,
    ['ko', 'en'],
  );
  assert.deepEqual(
    getPostLocalization(post, {
      now,
      paywallsByKey: { paid: { ...paywall, contentHash: 'edited', i18nByBlockId } },
    }).availableLocales,
    ['ko'],
  );
});
