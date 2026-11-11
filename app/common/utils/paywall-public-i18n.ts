import { POST_TRANSLATION_LOCALES } from './post-localization';

export type PaywallPublicLocale = (typeof POST_TRANSLATION_LOCALES)[number];
type PublicField = 'title' | 'description';
type PaywallPublicText = Record<PublicField, string | null>;
type PublicPaywall = Partial<PaywallPublicText> & { extra?: unknown };
export type PaywallPublicI18n = Partial<
  Record<PublicField, Partial<Record<PaywallPublicLocale, string>>>
>;

const maxLength = { title: 1024, description: 5000 } as const;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Read only authored public metadata, and discard translations of an older source. */
export function projectPaywallPublicI18n(
  paywall: PublicPaywall,
  sourceLanguage?: string | null,
): PaywallPublicI18n | null {
  const sourceLocale = sourceLanguage?.toLowerCase();
  const cache = record(record(paywall.extra)?.publicI18n);
  if (
    cache?.version !== 1 ||
    !POST_TRANSLATION_LOCALES.some((locale) => locale === sourceLocale) ||
    cache.sourceLanguage !== sourceLocale
  )
    return null;

  const result: PaywallPublicI18n = {};
  for (const field of ['title', 'description'] as const) {
    const source = paywall[field];
    const cachedField = record(cache[field]);
    if (!source?.trim() || cachedField?.source !== source) continue;
    const translations = record(cachedField.translations);
    for (const locale of POST_TRANSLATION_LOCALES) {
      if (locale === sourceLocale) continue;
      const translation = translations?.[locale];
      if (typeof translation !== 'string') continue;
      const value = translation.trim();
      if (value && value.length <= maxLength[field])
        (result[field] ??= {})[locale] = value;
    }
  }
  return Object.keys(result).length ? result : null;
}

export function localizePaywallPublicText(
  paywall: PublicPaywall,
  sourceLanguage?: string | null,
  locale?: string | null,
): PaywallPublicText {
  const language = POST_TRANSLATION_LOCALES.find((value) => value === locale);
  const translations = language
    ? projectPaywallPublicI18n(paywall, sourceLanguage)
    : null;
  return {
    title:
      (language ? translations?.title?.[language] : undefined) ?? paywall.title ?? null,
    description:
      (language ? translations?.description?.[language] : undefined) ??
      paywall.description ??
      null,
  };
}
