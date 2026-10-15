import type { PostPreviewI18n } from '~/common/types/post-bout-context.types';

import {
  normalizePostLocale,
  POST_TRANSLATION_LOCALES,
  type PostLocalizationInput,
} from './post-localization';

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
const normalizedText = (value: string) => value.replace(/\s+/gu, ' ').trim();
const timestamp = (value: string | Date | null | undefined) =>
  value ? new Date(value).getTime() || 0 : 0;

/** Project only current, public preview fields; never forward arbitrary Post i18n JSON. */
export function projectPostPreviewI18n(
  post: Pick<
    PostLocalizationInput,
    'i18n' | 'title' | 'previewText' | 'lang' | 'lastEditedAt' | 'lastLocalizedAt'
  >,
  { includePreviewText = true }: { includePreviewText?: boolean } = {},
): PostPreviewI18n | undefined {
  const i18n = record(post.i18n);
  if (!i18n) return undefined;
  const version = i18n.localizationVersion;
  if (
    (version !== undefined && (typeof version !== 'number' || version < 2)) ||
    timestamp(post.lastEditedAt) > timestamp(post.lastLocalizedAt)
  )
    return undefined;
  const sourceLocale = normalizePostLocale(post.lang);
  const result: PostPreviewI18n = {};
  for (const field of ['title', 'previewText'] as const) {
    if (field === 'previewText' && !includePreviewText) continue;
    const source = post[field];
    const translations = record(i18n[field]);
    if (!source?.trim() || !translations) continue;
    const original = sourceLocale ? translations[sourceLocale] : undefined;
    // A cached translation must describe the same source text being previewed.
    if (
      typeof original === 'string' &&
      original.trim() &&
      normalizedText(original) !== normalizedText(source)
    )
      continue;
    const values: NonNullable<PostPreviewI18n[typeof field]> = {};
    for (const locale of POST_TRANSLATION_LOCALES) {
      const value = translations[locale];
      if (typeof value === 'string' && value.trim()) values[locale] = value.trim();
    }
    if (Object.keys(values).length) result[field] = values;
  }
  return Object.keys(result).length ? result : undefined;
}
