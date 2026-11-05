import type { NewsArticle } from '~/lib/warehouse/types/news/news.types';

/** Flat Warehouse list response, including PostgreSQL nullable columns. */
export function newsArticleFixture(overrides: Partial<NewsArticle> = {}): NewsArticle {
  return {
    id: 'cmh4qn6ao000001i80q8z9u0f',
    lang: 'en',
    authorName: null,
    title: 'Original article title',
    titleEn: 'English article title',
    titleKo: '한국어 기사 제목',
    titleJa: '日本語の記事タイトル',
    preview: 'Original preview',
    content: null,
    thumbnail: {
      smallUrl: 'https://images.example.com/news-small.jpg',
      originalUrl: 'https://images.example.com/news-original.jpg',
    },
    sourceItemId: 'source-42',
    sourceBaseUrl: 'https://news.example.com',
    sourceLink: 'https://news.example.com/articles/42?lang=en&ref=market',
    exchanges: ['binance'],
    symbols: ['BTC'],
    markets: ['crypto'],
    urgency: null,
    keywords: ['bitcoin'],
    categories: ['goodNews'],
    articleType: null,
    lengthType: null,
    summary: 'Original article summary',
    summaryEn: 'English article summary',
    summaryKo: '한국어 기사 요약',
    summaryJa: '日本語の記事要約',
    visibility: true,
    isTranslated: true,
    status: 'published',
    publishedAt: '2026-11-05T00:30:00.000Z',
    createdAt: '2026-11-05T00:31:00.000Z',
    updatedAt: '2026-11-05T00:32:00.000Z',
    provider: {
      id: 'cmh4qn6ao000101i80q8z9u0g',
      slug: 'example-news',
      name: 'Example News',
      nameKo: '예시 뉴스',
      nameJa: 'ニュースの例',
      baseUrl: null,
      categories: ['crypto'],
      tags: ['news'],
      logoSvg: null,
      logoDarkSvg: null,
    },
    crypto: [
      {
        slug: 'bitcoin',
        symbol: 'BTC',
        name: 'Bitcoin',
        types: ['coin'],
        networks: ['bitcoin'],
        categories: [],
        tags: [],
        stats: null,
      },
    ],
    ...overrides,
  };
}

// Opaque to clients: PostgreSQL search cursors contain a tagged Date and CUID.
export const newsCursorFixture =
  'eyJwdWJsaXNoZWRBdCI6eyIkdHlwZSI6IkRhdGUiLCJ2YWx1ZSI6MTc5MzgzODYwMDAwMH0sImlkIjoiY21oNHFuNmFvMDAwMDAxaTgwcTh6OXUwZiJ9';
