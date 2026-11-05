import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { ComponentType } from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

import { safeExternalMarketUrl } from '~/lib/markets/presentation';
import type { NewsArticle } from '~/lib/warehouse/types/news/news.types';

import { newsArticleFixture } from '../../../../../tests/fixtures/warehouse-news';
import { loadModule } from '../../../../../tests/helpers/load-module';

type ItemProps = { item: NewsArticle; language: string; layout: 'list' | 'masonry' };
const { MarketNewsItem } = loadModule<{ MarketNewsItem: ComponentType<ItemProps> }>(
  new URL('./market-news.tsx', import.meta.url),
  {
    'react/jsx-runtime': jsxRuntime,
    '@tanstack/react-query': {},
    'lucide-react': { ArrowUpRight: () => <svg data-external-link="true" /> },
    react: {},
    'tailwind-variants': {
      cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    },
    '~/components/data/virtual-masonry': {},
    '~/components/svg/ai/ai-fill.svg?react': { default: () => <svg data-ai="true" /> },
    '~/components/ui/patterns/lazy-image': {
      LazyImage: ({
        src,
        alt,
        className,
      }: {
        src: string;
        alt: string;
        className: string;
      }) => <img src={src} alt={alt} className={className} />,
    },
    '~/components/ui/primitives/button': {},
    '~/hooks/use-infinite-list-sentinel': {},
    '~/hooks/use-media-query': {},
    '~/lib/date': { getTimeAgo: () => 'a moment ago' },
    '~/lib/i18n': {},
    '~/lib/markets/presentation': { safeExternalMarketUrl },
    '~/stores/use-root-scroll-store': {},
    './market-controls': {},
    './use-market-stories': {},
  },
);
const render = (
  item = newsArticleFixture(),
  language = 'en',
  layout: ItemProps['layout'] = 'list',
) =>
  renderToStaticMarkup(
    <MarketNewsItem item={item} language={language} layout={layout} />,
  );

for (const [language, title, summary, provider] of [
  ['en-US', 'English article title', 'English article summary', 'Example News'],
  ['ko-KR', '한국어 기사 제목', '한국어 기사 요약', '예시 뉴스'],
  ['ja-JP', '日本語の記事タイトル', '日本語の記事要約', 'ニュースの例'],
]) {
  it(`renders flat Warehouse localized title, summary and provider in ${language}`, () => {
    const html = render(newsArticleFixture(), language);
    assert.match(html, new RegExp(title));
    assert.match(html, new RegExp(summary));
    assert.match(html, new RegExp(provider));
    assert.match(
      html,
      /href="https:\/\/news.example.com\/articles\/42\?lang=en&amp;ref=market"/,
    );
    assert.match(html, /target="_blank" rel="noopener noreferrer"/);
    assert.match(html, /datetime="2026-11-05T00:30:00.000Z"/i);
    assert.match(html, /src="https:\/\/images.example.com\/news-small.jpg"/);
    assert.doesNotMatch(html, /news-original.jpg/);
  });
}

it('keeps nullable articles readable and falls back to original fields without legacy containers', () => {
  const article = newsArticleFixture({
    titleEn: null,
    titleKo: null,
    titleJa: null,
    summaryEn: null,
    summaryKo: null,
    summaryJa: null,
    thumbnail: null,
    sourceLink: null,
  });
  article.provider.nameKo = null;
  article.provider.nameJa = null;
  const original = JSON.stringify(article);
  for (const language of ['en', 'ko', 'ja']) {
    const html = render(article, language, 'masonry');
    assert.match(html, /Original article title/);
    assert.match(html, /Original article summary/);
    assert.match(html, /Example News/);
    assert.doesNotMatch(html, /<a\b|<img\b/);
  }
  assert.equal(JSON.stringify(article), original);
  assert.match(render({ ...article, summary: null }), /Original preview/);
  assert.doesNotMatch(render({ ...article, summary: null, preview: null }), /data-ai/);
});

it('uses a safe original thumbnail when small is missing or unsafe, preserving both layouts', () => {
  for (const smallUrl of [null, '', 42, 'javascript:alert(1)']) {
    const article = newsArticleFixture({
      thumbnail: { smallUrl, originalUrl: 'https://images.example.com/original.jpg' },
    });
    assert.match(
      render(article, 'en', 'list'),
      /src="https:\/\/images.example.com\/original.jpg"[^>]+h-20 w-24/,
    );
    assert.match(
      render(article, 'en', 'masonry'),
      /src="https:\/\/images.example.com\/original.jpg"[^>]+h-16 w-20/,
    );
  }
});

it('rejects unsafe source links and malformed images while rendering escaped article text', () => {
  for (const sourceLink of [
    'javascript:alert(1)',
    'data:text/html,test',
    '/local-path',
    'bad url',
  ]) {
    const html = render(
      newsArticleFixture({
        sourceLink,
        thumbnail: { smallUrl: {}, originalUrl: 'data:image/svg+xml,test' },
        titleEn: '<script>unsafe</script>',
        summaryEn: '<img onerror="unsafe">',
      }),
    );
    assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
    assert.match(html, /&lt;img onerror=&quot;unsafe&quot;&gt;/);
    assert.doesNotMatch(html, /<a\b|<img\b|data-external-link/);
  }
});
