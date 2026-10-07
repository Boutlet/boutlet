import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import {
  getPostLocalization,
  normalizePostLocale,
  postInlineSourceHash,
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

test('protected code, links, mentions, bare URLs and numeric-only fields do not block prose translation', () => {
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
          children: text('Original link label'),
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

test('real source languages outside the UI set keep their own routes and never invent English', () => {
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
    { contentLocale: 'es', canonicalPath: '/posts/id/es', notFound: false },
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
    { contentLocale: 'ko', canonicalPath: '/posts/id/ko', notFound: false },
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
