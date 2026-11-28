import assert from 'node:assert/strict';
import test from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';

import type { SafePost } from '~/common/types/data.types';
import { PostSeo } from '~/components/domain/post/post-seo';
import { buildPageJsonLd, type JsonLdNode } from '~/lib/seo/json-ld';
import { createMobileAppMeta, isApplicationHomeUrl } from '~/lib/seo/mobile-app';
import { buildPostSeoData } from '~/lib/seo/post-seo';

import { PageSeo } from './page-seo';

test('renders alternate locales, hreflang links, image details and article metadata', () => {
  const html = renderToStaticMarkup(
    <PageSeo
      title="English title"
      description="English description"
      canonicalUrl="https://www.boutlet.io/posts/post/en"
      locale="en"
      ogLocale="en_US"
      ogAlternateLocales={['ko_KR']}
      alternateUrls={[
        {
          hrefLang: 'x-default',
          href: 'https://www.boutlet.io/posts/post',
        },
        {
          hrefLang: 'en',
          href: 'https://www.boutlet.io/posts/post/en',
        },
      ]}
      imageUrl="https://cdn.boutlet.io/public/cover.jpg"
      imageAlt="English title"
      imageType="image/jpeg"
      imageWidth={1200}
      imageHeight={630}
      type="article"
      article={{
        author: 'https://www.boutlet.io/@alice',
        publishedTime: '2026-09-20T01:02:03.000Z',
        modifiedTime: '2026-09-21T04:05:06.000Z',
        section: 'Research',
        tags: ['AI', 'Web3'],
      }}
    />,
  );

  assert.match(html, /rel="canonical"/);
  assert.match(html, /hrefLang="x-default"/);
  assert.match(html, /property="og:locale:alternate" content="ko_KR"/);
  assert.match(html, /property="og:image:type" content="image\/jpeg"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="article:author"/);
  assert.equal((html.match(/property="article:tag"/g) ?? []).length, 2);
});

test('maps a Japanese page locale to the Japanese Open Graph locale', () => {
  const html = renderToStaticMarkup(
    <PageSeo title="チャンネル" description="説明" locale="ja-JP" />,
  );

  assert.match(html, /property="og:locale" content="ja_JP"/);
});

test('neutral public metadata keeps the same canonical across UI languages', () => {
  for (const locale of ['en', 'ja', 'ko']) {
    const html = renderToStaticMarkup(
      <PageSeo
        title="Explore"
        description="Explore posts"
        canonicalUrl="https://www.boutlet.io/explore"
        locale={locale}
      />,
    );
    assert.match(html, /rel="canonical" href="https:\/\/www.boutlet.io\/explore"/);
    assert.match(html, /property="og:url" content="https:\/\/www.boutlet.io\/explore"/);
    assert.equal((html.match(/rel="alternate"/g) ?? []).length, 4);
    assert.match(
      html,
      new RegExp(`hrefLang="${locale}" href="https://www.boutlet.io/${locale}/explore"`),
    );
    assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
  }
});

test('noindex metadata suppresses even caller-provided language alternatives', () => {
  const html = renderToStaticMarkup(
    <PageSeo
      title="Search"
      description="Search"
      canonicalUrl="https://www.boutlet.io/explore"
      locale="ja"
      robots="noindex,follow"
      alternateUrls={[{ hrefLang: 'en', href: 'https://www.boutlet.io/en/explore' }]}
    />,
  );
  assert.equal(html.includes('rel="alternate"'), false);
  assert.match(html, /rel="canonical" href="https:\/\/www.boutlet.io\/explore"/);
});

const homeAlternates = [
  { hrefLang: 'en', href: 'https://www.boutlet.io/en' },
  { hrefLang: 'ja', href: 'https://www.boutlet.io/ja' },
  { hrefLang: 'ko', href: 'https://www.boutlet.io/ko' },
  { hrefLang: 'x-default', href: 'https://www.boutlet.io/en' },
];

function assertHomeMetadata(
  html: string,
  graph: JsonLdNode,
  expectedUrl: string,
  language: string,
  ogLocale: string,
) {
  const canonicalUrl = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(canonicalUrl, expectedUrl);
  assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
  assert.equal(html.match(/property="og:url" content="([^"]+)"/)?.[1], expectedUrl);
  assert.equal(html.match(/name="twitter:url" content="([^"]+)"/)?.[1], expectedUrl);
  assert.equal(html.match(/property="og:locale" content="([^"]+)"/)?.[1], ogLocale);
  assert.deepEqual(
    Array.from(
      html.matchAll(/rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g),
      ([, hrefLang, href]) => ({ hrefLang, href }),
    ),
    homeAlternates,
  );
  assert.deepEqual(
    Array.from(
      html.matchAll(/property="og:locale:alternate" content="([^"]+)"/g),
      ([, locale]) => locale,
    ),
    ['en_US', 'ja_JP', 'ko_KR'].filter((locale) => locale !== ogLocale),
  );
  const page = (graph['@graph'] as JsonLdNode[]).find(
    (node) => node['@type'] === 'CollectionPage',
  );
  assert.ok(page);
  assert.equal(page.url, canonicalUrl);
  assert.equal(page['@id'], `${canonicalUrl}#webpage`);
  assert.equal(page.inLanguage, language);
}

test('home entry metadata resolves to the negotiated locale with matching graph and social URLs', () => {
  for (const [language, ogLocale] of [
    ['en', 'en_US'],
    ['ja', 'ja_JP'],
    ['ko', 'ko_KR'],
  ]) {
    const url = 'https://www.boutlet.io/?sort=recent#feed';
    const html = renderToStaticMarkup(
      <PageSeo
        title="Home"
        description="Home feed"
        canonicalUrl={url}
        locale={language}
      />,
    );
    const graph = buildPageJsonLd({
      url,
      name: 'Home',
      language,
      type: 'CollectionPage',
    });
    assertHomeMetadata(
      html,
      graph,
      `https://www.boutlet.io/${language}`,
      language,
      ogLocale,
    );
  }
});

test('explicit locale homes override UI preferences and share canonical-only reciprocal alternates', () => {
  for (const [language, preference, ogLocale] of [
    ['en', 'ko-KR', 'en_US'],
    ['ja', 'en-US', 'ja_JP'],
    ['ko', 'ja-JP', 'ko_KR'],
  ]) {
    const url = `https://www.boutlet.io/${language}/?sort=recent#feed`;
    const html = renderToStaticMarkup(
      <PageSeo
        title="Home"
        description="Home feed"
        canonicalUrl={url}
        locale={preference}
      />,
    );
    const graph = buildPageJsonLd({
      url,
      name: 'Home',
      language: preference,
      type: 'CollectionPage',
    });
    assertHomeMetadata(
      html,
      graph,
      `https://www.boutlet.io/${language}`,
      language,
      ogLocale,
    );
  }
});

test('localized homes advertise one native launch with their own web fallback', () => {
  for (const path of ['/', '/en', '/ja', '/ko']) {
    const url = `https://www.boutlet.io${path}`;
    const html = renderToStaticMarkup(
      <PageSeo title="Boutlet" description="Community" canonicalUrl={url} locale="ko" />,
    );
    assert.equal((html.match(/name="apple-itunes-app"/g) ?? []).length, 1);
    assert.match(html, /name="apple-itunes-app" content="app-id=6809626044"/);
    assert.match(html, /name="application-name" content="Boutlet"/);
    assert.match(html, /property="al:ios:url" content="boutlet:\/\/"/);
    assert.match(html, /property="al:android:package" content="io.boutlet.app"/);
    const fallback = path === '/' ? 'https://www.boutlet.io/ko' : url;
    assert.ok(html.includes(`property="al:web:url" content="${fallback}"`));
    assert.equal((html.match(/rel="apple-touch-icon"/g) ?? []).length, 1);
    assert.match(html, /href="\/apple-touch-icon.png"/);
    assert.doesNotMatch(html, /app-argument/);
  }
});

test('public posts retain content sharing and do not advertise unsupported app content routes', () => {
  const html = renderToStaticMarkup(
    <PageSeo
      title="Original post"
      description="Public post text"
      canonicalUrl="https://www.boutlet.io/posts/post/ja"
      locale="ja"
      imageUrl="https://cdn.boutlet.io/post.jpg"
      type="article"
      article={{ author: 'https://www.boutlet.io/@alice' }}
    />,
  );
  assert.match(html, /name="apple-itunes-app" content="app-id=6809626044"/);
  assert.doesNotMatch(html, /property="al:|app-argument/);
  assert.match(html, /rel="canonical" href="https:\/\/www.boutlet.io\/posts\/post\/ja"/);
  assert.match(html, /property="og:image" content="https:\/\/cdn.boutlet.io\/post.jpg"/);
  assert.match(
    html,
    /property="article:author" content="https:\/\/www.boutlet.io\/@alice"/,
  );
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
});

test('noindex results and private pages cannot inherit app promotion metadata', () => {
  for (const [path, robots] of [
    ['/explore', 'noindex,follow'],
    ['/markets', 'noindex,follow'],
    ['/', 'noindex,nofollow'],
    ['/admin', 'noindex,nofollow,noarchive'],
    ['/register', 'noindex,nofollow'],
    ['/compose', 'noindex,nofollow'],
    ['/posts/post/edit', 'noindex,nofollow'],
    ['/@alice/accounts', 'noindex,nofollow'],
  ]) {
    const html = renderToStaticMarkup(
      <PageSeo
        title="Private"
        description="Private"
        canonicalUrl={`https://www.boutlet.io${path}`}
        locale="en"
        robots={robots}
      />,
    );
    assert.doesNotMatch(
      html,
      /apple-itunes-app|application-name|property="al:|apple-touch-icon/,
      path,
    );
    assert.doesNotMatch(html, /rel="alternate"/, path);
  }
});

test('unknown and off-site URLs do not produce app tags even with the default robots setting', () => {
  for (const url of [
    undefined,
    'https://www.boutlet.app/',
    'https://example.com/',
    'https://www.boutlet.io/admin',
    'https://www.boutlet.io/posts/post/edit',
    'https://www.boutlet.io/@alice/accounts',
    'https://www.boutlet.io/missing',
  ]) {
    const html = renderToStaticMarkup(
      <PageSeo title="Page" description="Page" canonicalUrl={url} locale="en" />,
    );
    assert.doesNotMatch(
      html,
      /apple-itunes-app|application-name|property="al:|apple-touch-icon/,
    );
  }
});

test('native home links require an exact trusted home URL and omit transient web state', () => {
  for (const url of ['/', '/en/', '/ja', '/ko?sort=latest#feed']) {
    assert.equal(isApplicationHomeUrl(url), true, url);
  }
  for (const url of [
    'https://www.boutlet.io//',
    '/en/markets',
    '/posts/post/ko',
    'https://boutlet.io/ko',
    'https://www.boutlet.io.example.com/ko',
    'https://user@www.boutlet.io/ko',
    'https://example.com/ko',
  ]) {
    assert.equal(isApplicationHomeUrl(url), false, url);
  }
  const descriptors = createMobileAppMeta({
    url: 'https://www.boutlet.io/ko?sort=latest#feed',
    indexable: true,
  });
  assert.deepEqual(
    descriptors.find(
      (descriptor) => 'property' in descriptor && descriptor.property === 'al:web:url',
    ),
    { property: 'al:web:url', content: 'https://www.boutlet.io/ko' },
  );
  for (const url of [
    'https://www.boutlet.io.example.com/ko',
    'https://user@www.boutlet.io/ko',
  ]) {
    assert.deepEqual(createMobileAppMeta({ url, indexable: true }), []);
  }
});

const postIdentityFixture = {
  id: 'post/id',
  type: 'ARTICLE',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  accessMode: 'FREE',
  lang: 'KO',
  title: '원문 제목',
  previewText: '원문 소개',
  publishedAt: '2026-10-01T00:00:00Z',
  i18n: { title: { en: 'English title' }, previewText: { en: 'English preview' } },
  author: { id: 'author', handle: 'author', displayName: 'Author' },
} as unknown as SafePost;
function postMetadata(post = postIdentityFixture, urlLanguage?: string) {
  const seo = buildPostSeoData({ post, language: 'ja', urlLanguage });
  const html = renderToStaticMarkup(
    <PostSeo
      post={post}
      filesById={{}}
      paywallsByKey={undefined}
      lockedPaywallsByKey={undefined}
      evaluatedAt={Date.parse('2026-10-31T00:00:00Z')}
      language="ja"
      urlLanguage={urlLanguage}
    />,
  );
  return { seo, html };
}

test('actual post metadata emits one canonical matching social and graph identities and canonical-only alternatives', () => {
  const base = 'https://www.boutlet.io/posts/post%2Fid';
  for (const [urlLanguage, expectedUrl, contentLocale] of [
    [undefined, base, 'ko'],
    ['ko', base, 'ko'],
    ['en', `${base}/en`, 'en'],
  ]) {
    const { seo, html } = postMetadata(postIdentityFixture, urlLanguage);
    assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
    assert.equal(html.match(/rel="canonical" href="([^"]+)"/)?.[1], expectedUrl);
    assert.equal(html.match(/property="og:url" content="([^"]+)"/)?.[1], expectedUrl);
    assert.equal(html.match(/name="twitter:url" content="([^"]+)"/)?.[1], expectedUrl);
    assert.deepEqual(
      Array.from(
        html.matchAll(/rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g),
        ([, locale, href]) => ({ locale, href }),
      ),
      [
        { locale: 'x-default', href: base },
        { locale: 'ko', href: base },
        { locale: 'en', href: `${base}/en` },
      ],
    );
    assert.doesNotMatch(html, /href="[^"]*\/ko"/);
    const graph = seo.jsonLd!['@graph'] as Record<string, unknown>[];
    const page = graph.find((node) => node['@type'] === 'WebPage')!;
    const work = graph.find((node) => node['@type'] === 'Article')!;
    assert.equal(page.url, expectedUrl);
    assert.equal(page['@id'], `${expectedUrl}#webpage`);
    assert.equal(work['@id'], `${expectedUrl}#post`);
    assert.equal(work.url, expectedUrl);
    assert.equal(work.inLanguage, contentLocale);
    assert.deepEqual(work.mainEntityOfPage, { '@id': `${expectedUrl}#webpage` });
    assert.deepEqual(page.mainEntity, { '@id': `${expectedUrl}#post` });
    if (urlLanguage === 'en') {
      assert.deepEqual(work.translationOfWork, {
        '@type': 'CreativeWork',
        '@id': `${base}#post`,
        url: base,
        inLanguage: 'ko',
      });
      assert.equal(work.workTranslation, undefined);
    } else {
      assert.equal(work.translationOfWork, undefined);
      assert.deepEqual(work.workTranslation, [
        {
          '@type': 'CreativeWork',
          '@id': `${base}/en#post`,
          url: `${base}/en`,
          inLanguage: 'en',
        },
      ]);
    }
    // Route Meta owns JSON-LD; PostSeo must not create a second script.
    assert.doesNotMatch(html, /application\/ld\+json/);
  }
});

test('source-only, unknown and neutral posts do not invent alternatives or unknown OG locales', () => {
  const originalOnly = { ...postIdentityFixture, i18n: null } as SafePost;
  const unknown = { ...originalOnly, lang: 'UNKNOWN' } as unknown as SafePost;
  const neutral = {
    ...originalOnly,
    title: null,
    previewText: null,
    document: {
      structure: {
        version: 1,
        blocks: [{ id: 'image', type: 'image', fileId: 'image' }],
      },
    },
  } as unknown as SafePost;
  for (const post of [originalOnly, unknown, neutral]) {
    const { seo, html } = postMetadata(post);
    assert.doesNotMatch(html, /rel="alternate"|property="og:locale:alternate"/);
    assert.deepEqual(seo.alternateUrls, []);
    if (post !== originalOnly) {
      assert.doesNotMatch(html, /property="og:locale"/);
      const graph = seo.jsonLd!['@graph'] as Record<string, unknown>[];
      for (const type of ['WebPage', 'Article']) {
        const node = graph.find((item) => item['@type'] === type)!;
        assert.equal(node.inLanguage, undefined);
        assert.equal(node.translationOfWork, undefined);
        assert.equal(node.workTranslation, undefined);
      }
    } else assert.match(html, /property="og:locale" content="ko_KR"/);
  }
  // Other site pages keep their existing locale fallback when the prop is omitted.
  const html = renderToStaticMarkup(
    <PageSeo title="Home" description="Home" locale="ja" />,
  );
  assert.match(html, /property="og:locale" content="ja_JP"/);
});

test('non-indexable post metadata has no alternatives or content graph even when translations exist', () => {
  for (const post of [
    { ...postIdentityFixture, visibility: 'UNLISTED' },
    { ...postIdentityFixture, visibility: 'PRIVATE' },
    { ...postIdentityFixture, publicIndexable: false },
  ] as SafePost[]) {
    const { seo, html } = postMetadata(post, 'en');
    assert.match(html, /name="robots" content="noindex,/);
    assert.doesNotMatch(html, /rel="alternate"|property="og:locale:alternate"/);
    assert.equal(seo.jsonLd, null);
    assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
  }
});
