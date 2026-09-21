import type { SafePost } from '~/common/types/data.types';
import { normalizeLocale } from '~/lib/utils';

export type PostI18nLocale = 'en' | 'ja' | 'ko';

export type PostDocumentI18nByBlockId = Record<
  string,
  Record<string, Partial<Record<PostI18nLocale, unknown>>>
>;

/** Share the requested content language between the body and its outline. */
export function getPostContentTranslation(
  post: Pick<SafePost, 'document' | 'lang'>,
  language: string,
  showOriginal = false,
) {
  return {
    byBlockId: post.document?.i18nByBlockId as
      | PostDocumentI18nByBlockId
      | null
      | undefined,
    postLang: post.lang,
    locale: showOriginal ? null : normalizeLocale(language),
  };
}

export function resolveEffectiveI18nLocale(args: {
  postLang?: string | null;
  i18nLocale?: PostI18nLocale | null;
}): PostI18nLocale | null {
  const { postLang, i18nLocale } = args;
  if (!i18nLocale) return null;
  const postLocale = postLang ? normalizeLocale(postLang) : null;
  if (postLocale && postLocale === i18nLocale) return null;
  return i18nLocale;
}

export function readBlockI18nText(
  i18nByBlockId: unknown,
  blockId: string,
  key: string,
  locale: string,
): string | undefined {
  if (!i18nByBlockId || typeof i18nByBlockId !== 'object') return undefined;
  const byBlock = (i18nByBlockId as Record<string, unknown>)[blockId];
  if (!byBlock || typeof byBlock !== 'object') return undefined;
  const byKey = (byBlock as Record<string, unknown>)[key];
  if (!byKey || typeof byKey !== 'object') return undefined;
  const raw = (byKey as Record<string, unknown>)[locale];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

type PostTitleI18n = Partial<Record<string, string>>;
type PostDescriptionI18n = Partial<Record<string, string>>;

export function readPostTitleI18n(i18n: unknown, locale: string): string | undefined {
  if (!i18n || typeof i18n !== 'object') return undefined;
  const title = (i18n as Record<string, unknown>).title;
  if (!title || typeof title !== 'object') return undefined;
  const raw = (title as PostTitleI18n)[locale];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function readPostDescriptionI18n(
  i18n: unknown,
  locale: string,
): string | undefined {
  if (!i18n || typeof i18n !== 'object') return undefined;
  const description = (i18n as Record<string, unknown>).previewText;
  if (!description || typeof description !== 'object') return undefined;
  const raw = (description as PostDescriptionI18n)[locale];
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function resolveLocalizedPostTitle(args: {
  i18n: unknown;
  fallbackTitle: string | null | undefined;
  lang: string;
}): string | null {
  const locale = normalizeLocale(args.lang);
  if (locale) {
    const fromI18n = readPostTitleI18n(args.i18n, locale);
    if (fromI18n) return fromI18n;
  }
  const t = args.fallbackTitle?.trim();
  return t && t.length > 0 ? t.substring(0, 60).trim() : null;
}

export function resolveLocalizedPostDescription(args: {
  i18n: unknown;
  fallbackDescription: string | null | undefined;
  lang: string;
}): string | null {
  const locale = normalizeLocale(args.lang);
  if (locale) {
    const fromI18n = readPostDescriptionI18n(args.i18n, locale);
    if (fromI18n) return fromI18n;
  }
  const t = args.fallbackDescription?.trim();
  return t && t.length > 0 ? t.substring(0, 160).trim() : null;
}
