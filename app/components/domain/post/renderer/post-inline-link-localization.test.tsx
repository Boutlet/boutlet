/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';

import type { InlineNode, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { postInlineSourceHash } from '~/common/utils/post-localization';
import { UiLocaleProvider } from '~/lib/i18n';

import { PostDocumentRenderer } from './post-document-renderer';
import type {
  PostContentTranslation,
  PostDocumentI18nByBlockId,
  PostI18nLocale,
} from './types/post-renderer.types';

const labels = {
  ko: { before: '관련 자료: ', link: '원문 링크', after: ' 참고' },
  en: { before: 'Related reading: ', link: 'Translated link', after: ' reference' },
  ja: { before: '参考資料: ', link: '翻訳されたリンク', after: ' を参照' },
};
const surfaces = ['paragraph', 'list', 'table', 'caption'] as const;

function inlineNodes(surface: string, locale: PostI18nLocale): InlineNode[] {
  return [
    { type: 'text', text: `${labels[locale].before}${surface} ` },
    {
      type: 'link',
      href: `https://example.com/${surface}?fixed=1`,
      title: `Original ${surface}`,
      children: [
        {
          type: 'text',
          text: labels[locale].link,
          marks: { bold: true, italic: true, underline: true, strike: true },
          style: { textColor: 'red', backgroundColor: 'yellow' },
        },
        { type: 'text', text: ' readPost()', marks: { code: true } },
      ],
    },
    { type: 'text', text: labels[locale].after },
    { type: 'br' },
    { type: 'text', text: 'const source = true;', marks: { code: true } },
    { type: 'mention', handle: 'boutlet', userId: 'original-user', label: 'Boutlet' },
  ];
}

const document: PostDocumentV1 = {
  version: 1,
  blocks: [
    { id: 'paragraph', type: 'paragraph', content: inlineNodes('paragraph', 'ko') },
    {
      id: 'list',
      type: 'list',
      kind: 'bullet',
      items: [{ id: 'entry', content: inlineNodes('list', 'ko') }],
    },
    {
      id: 'table',
      type: 'table',
      rows: [{ cells: [{ content: inlineNodes('table', 'ko') }] }],
    },
    {
      id: 'caption',
      type: 'image',
      fileId: 'fixture-image',
      caption: inlineNodes('caption', 'ko'),
    },
  ],
};

function translations(): PostDocumentI18nByBlockId {
  return Object.fromEntries(
    surfaces.map((surface) => {
      const key =
        surface === 'list'
          ? 'item:entry'
          : surface === 'table'
            ? 'row:0:cell:0'
            : surface === 'caption'
              ? 'caption'
              : 'content';
      return [
        surface,
        {
          [`$inline:${key}`]: Object.fromEntries(
            (['en', 'ja'] as const).map((locale) => [
              locale,
              {
                version: 1,
                sourceHash: postInlineSourceHash(inlineNodes(surface, 'ko')),
                nodes: inlineNodes(surface, locale),
              },
            ]),
          ),
        },
      ];
    }),
  );
}

function renderDocument({
  locale,
  variant = 'article',
  byBlockId = translations(),
  content = document,
}: {
  locale?: PostI18nLocale | null;
  variant?: 'article' | 'feed';
  byBlockId?: PostContentTranslation['byBlockId'];
  content?: PostDocumentV1;
}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <UiLocaleProvider language={locale ?? 'en'}>
        <PostDocumentRenderer
          document={content}
          assets={{
            filesById: {
              'fixture-image': {
                id: 'fixture-image',
                mimeType: 'image/png',
                renderCache: null,
                publicUrl: '/fixture.png',
                width: 800,
                height: 600,
              },
            },
          }}
          translation={{ byBlockId, postLang: 'ko-KR', locale }}
          presentation={{ variant }}
          clamp={false}
        />
      </UiLocaleProvider>
    </MemoryRouter>,
  );
}

function sourceLinks(markup: string) {
  return Array.from(
    markup.matchAll(
      /<a\b[^>]*href="(https:\/\/example\.com\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g,
    ),
  );
}

describe('translated inline links in server-rendered post documents', () => {
  for (const variant of ['article', 'feed'] as const) {
    for (const locale of ['ko', 'en', 'ja'] as const) {
      it(`renders ${locale} link labels and original destinations in ${variant} paragraph, list, table, and caption`, () => {
        const original = structuredClone(document);
        const markup = renderDocument({ locale, variant });
        const links = sourceLinks(markup);

        assert.equal(links.length, surfaces.length);
        for (const [index, surface] of surfaces.entries()) {
          const [anchor, href, body] = links[index];
          assert.equal(href, `https://example.com/${surface}?fixed=1`);
          assert.match(anchor, new RegExp(`title="Original ${surface}"`));
          assert.match(anchor, /target="_blank" rel="noreferrer noopener"/);
          assert.match(body, new RegExp(`lang="${locale}"`));
          assert.ok(body.includes(labels[locale].link));
          assert.match(body, /<s><u><em><strong>/);
          assert.match(body, /text-red-700 dark:text-red-300/);
          assert.match(body, /bg-yellow-100 dark:bg-yellow-950\/60/);
          assert.match(body, /<code\b[^>]*><span> readPost\(\)<\/span><\/code>/);
        }
        assert.equal((markup.match(/const source = true;/g) ?? []).length, 4);
        assert.equal(
          (markup.match(/data-mention-user-id="original-user"/g) ?? []).length,
          4,
        );
        assert.equal((markup.match(/data-mention-handle="boutlet"/g) ?? []).length, 4);
        assert.equal((markup.match(/<br\/>/g) ?? []).length, 4);
        if (locale !== 'ko') assert.ok(!markup.includes(labels.ko.link));
        assert.deepEqual(document, original);
      });
    }
  }

  it('renders the source language when showing original text or the locale is absent', () => {
    for (const locale of [null, undefined]) {
      const markup = renderDocument({ locale });
      assert.equal(sourceLinks(markup).length, 4);
      assert.equal(
        (markup.match(/原文リンク|Translated link|翻訳されたリンク/g) ?? []).length,
        0,
      );
      assert.equal((markup.match(/원문 링크/g) ?? []).length, 4);
      assert.equal((markup.match(/lang="ko"/g) ?? []).length, 8);
    }
  });

  it('keeps source labels and language when the requested locale has no translation', () => {
    const markup = renderDocument({ locale: 'ja', byBlockId: {} });
    assert.equal(sourceLinks(markup).length, 4);
    assert.equal((markup.match(/원문 링크/g) ?? []).length, 4);
    assert.equal((markup.match(/lang="ko"/g) ?? []).length, 8);
    assert.doesNotMatch(markup, /lang="ja"/);
  });

  it('uses a plain fallback as the label while retaining the original URL and link styles', () => {
    const source: InlineNode[] = [
      {
        type: 'link',
        href: 'https://example.com/original',
        title: 'Original title',
        children: [{ type: 'text', text: '원문 링크', marks: { bold: true } }],
      },
    ];
    const markup = renderDocument({
      locale: 'en',
      content: {
        version: 1,
        blocks: [{ id: 'legacy', type: 'paragraph', content: source }],
      },
      byBlockId: { legacy: { content: { en: 'https://example.org/translated-label' } } },
    });
    assert.match(
      markup,
      /href="https:\/\/example\.com\/original" title="Original title"/,
    );
    assert.match(
      markup,
      /<strong><span>https:\/\/example\.org\/translated-label<\/span><\/strong>/,
    );
    assert.doesNotMatch(markup, /href="https:\/\/example\.org\/translated-label"/);
  });
});
