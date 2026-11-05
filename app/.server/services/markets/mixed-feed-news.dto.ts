import type { News } from '~/lib/warehouse/types/news/news.types';

/** Explicit public list projection: no article body, structure or crypto statistics. */
export function toMixedNewsListItem(article: News): News {
  const provider = article.provider;
  if (!provider || typeof provider.id !== 'string' || typeof provider.name !== 'string')
    throw new TypeError('Invalid public news provider');
  const thumbnail = article.thumbnail;
  return {
    id: article.id,
    lang: article.lang,
    title: article.title,
    titleEn: article.titleEn,
    titleKo: article.titleKo,
    titleJa: article.titleJa,
    preview: article.preview,
    summary: article.summary,
    summaryEn: article.summaryEn,
    summaryKo: article.summaryKo,
    summaryJa: article.summaryJa,
    sourceLink: article.sourceLink,
    thumbnail: thumbnail
      ? Object.fromEntries(
          ['smallUrl', 'originalUrl'].flatMap((key) =>
            typeof thumbnail[key] === 'string' ? [[key, thumbnail[key]]] : [],
          ),
        )
      : null,
    publishedAt: article.publishedAt,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
    visibility: article.visibility,
    status: article.status,
    isTranslated: article.isTranslated,
    symbols: article.symbols,
    exchanges: [],
    markets: [],
    keywords: [],
    categories: [],
    crypto: [],
    provider: {
      id: provider.id,
      slug: provider.slug,
      name: provider.name,
      nameKo: provider.nameKo,
      nameJa: provider.nameJa,
      categories: [],
      tags: [],
    },
  };
}
