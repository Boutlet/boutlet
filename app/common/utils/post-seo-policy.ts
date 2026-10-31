import {
  normalizePostLocale,
  type PostLocalizationInput,
  type PublicLocalizationPaywall,
} from './post-localization';
import { getPostLocalizationSeoModifiedAt } from './post-localization-seo';

type SeoPaywall = PublicLocalizationPaywall & {
  updatedAt?: string | Date | null;
};
type SeoPost = PostLocalizationInput & { publishedAt?: string | Date | null };

function timestamp(value: unknown): number | null {
  const parsed =
    value instanceof Date
      ? value.getTime()
      : typeof value === 'string'
        ? Date.parse(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/** One public-content date policy for HTML/JSON-LD and XML. Processing times and
 * generic updatedAt fields are not evidence that a translated page changed.
 */
export function getPostSeoModifiedAt(
  post: SeoPost,
  locale?: string | null,
  {
    paywallsByKey = {},
    now = Date.now(),
  }: {
    paywallsByKey?: Record<string, SeoPaywall>;
    now?: number;
  } = {},
): string | undefined {
  const sourceDates = [timestamp(post.publishedAt), timestamp(post.lastEditedAt)];
  for (const gate of Object.values(paywallsByKey)) {
    const unlockAt = timestamp(gate.freeUnlockAt);
    if (
      gate.deletedAt ||
      gate.freeUnlockEnabled !== true ||
      unlockAt === null ||
      unlockAt > now
    )
      continue;
    sourceDates.push(timestamp(gate.updatedAt), unlockAt);
  }
  const valid = sourceDates.filter(
    (value): value is number => value !== null && value <= now,
  );
  const sourceAt = valid.length ? Math.max(...valid) : null;
  const sourceLocale = normalizePostLocale(post.lang);
  if (
    !locale ||
    locale === 'und' ||
    (sourceLocale && normalizePostLocale(locale) === sourceLocale)
  )
    return sourceAt === null ? undefined : new Date(sourceAt).toISOString();
  const localizedAt = timestamp(
    getPostLocalizationSeoModifiedAt(post, locale, { paywallsByKey, now }),
  );
  // Historical translations stay indexable, but an unproven date is omitted.
  if (localizedAt === null || localizedAt > now) return undefined;
  return new Date(Math.max(sourceAt ?? localizedAt, localizedAt)).toISOString();
}
