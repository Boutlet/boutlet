import type { MarketStorySummary } from '~/lib/markets/types';

function localizedStrings(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/** Directory rows expose public previews, never a translated document or paywall. */
export function toMarketStorySummary(
  post: Omit<MarketStorySummary, 'publishedAt'> & { publishedAt: Date },
): MarketStorySummary {
  const translations = post.i18n;
  const i18n =
    translations && typeof translations === 'object' && !Array.isArray(translations)
      ? {
          title: localizedStrings((translations as Record<string, unknown>).title),
          previewText: localizedStrings(
            (translations as Record<string, unknown>).previewText,
          ),
        }
      : null;
  return {
    id: post.id,
    title: post.title,
    previewText: post.previewText,
    lang: post.lang,
    i18n,
    relatedAssets: post.relatedAssets,
    publishedAt: post.publishedAt.toISOString(),
  };
}
