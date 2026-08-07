export type PostI18nLocale = 'en' | 'ja' | 'ko';

export type PostDocumentI18nByBlockId = Record<
  string,
  Record<string, Partial<Record<PostI18nLocale, unknown>>>
>;

export function normalizePostI18nLocale(lang: string): PostI18nLocale | null {
  const base = lang.split('-')[0]?.toLowerCase();
  if (base === 'en' || base === 'ja' || base === 'ko') return base;
  return null;
}

export function resolveEffectiveI18nLocale(args: {
  postLang?: string | null;
  i18nLocale?: PostI18nLocale | null;
}): PostI18nLocale | null {
  const { postLang, i18nLocale } = args;
  if (!i18nLocale) return null;
  const postLocale = postLang ? normalizePostI18nLocale(postLang) : null;
  if (postLocale && postLocale === i18nLocale) return null;
  return i18nLocale;
}

export function readBlockI18nText(
  i18nByBlockId: unknown,
  blockId: string,
  key: string,
  locale: PostI18nLocale,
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

type PostTitleI18n = Partial<Record<PostI18nLocale, string>>;
type PostDescriptionI18n = Partial<Record<PostI18nLocale, string>>;

export function readPostTitleI18n(
  i18n: unknown,
  locale: PostI18nLocale,
): string | undefined {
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
  locale: PostI18nLocale,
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
  const locale = normalizePostI18nLocale(args.lang);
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
  const locale = normalizePostI18nLocale(args.lang);
  if (locale) {
    const fromI18n = readPostDescriptionI18n(args.i18n, locale);
    if (fromI18n) return fromI18n;
  }
  const t = args.fallbackDescription?.trim();
  return t && t.length > 0 ? t.substring(0, 160).trim() : null;
}
