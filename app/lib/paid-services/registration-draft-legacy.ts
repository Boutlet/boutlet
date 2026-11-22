import { registrationEmbedPolicy, serviceRegistrationSource } from './registration';
import { readRegistrationDraft, type RegistrationDraftData } from './registration-draft';
import type { I18nText, ServiceLocale } from './types';

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function localizedText(value: unknown, locale: ServiceLocale): I18nText {
  if (typeof value === 'string') return { [locale]: value };
  const fields = record(value);
  const result: I18nText = {};
  for (const lang of ['en', 'ko', 'ja'] as const) {
    const text = fields?.[lang];
    if (typeof text === 'string') result[lang] = text;
  }
  return result;
}

export function readLegacyRegistrationDraft(
  value: unknown,
  locale: ServiceLocale,
  fallback: RegistrationDraftData,
) {
  const draft = record(value);
  if (!draft || (draft.version !== 1 && draft.version !== 2)) return null;
  const data = record(draft.data);
  if (!data) return null;
  const source = serviceRegistrationSource(
    {
      title: localizedText(data.title, locale),
      description: localizedText(data.description, locale),
    },
    locale,
  );
  const prices = Array.isArray(data.prices)
    ? data.prices
    : fallback.product.prices.map((price) => ({
        ...price,
        amount: typeof data.price === 'string' ? data.price : price.amount,
      }));
  return readRegistrationDraft({
    sourceLocale: source.sourceLocale,
    product: {
      ...data,
      title: source.title,
      description: source.description,
      prices,
      embed: registrationEmbedPolicy(
        data.embed === 'PUBLIC' || data.embed === 'DISABLED' ? data.embed : undefined,
      ),
    },
    thumbnail: Object.hasOwn(draft, 'thumbnail') ? draft.thumbnail : fallback.thumbnail,
    provider: draft.provider,
    schema: draft.schema,
    base: record(draft.base) ?? {},
    advanced: draft.advanced === true,
    advancedText: draft.advancedText,
    step: draft.step === 1 || draft.step === 2 ? draft.step : 0,
  });
}
