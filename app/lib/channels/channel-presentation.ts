import { uiLanguage } from '~/lib/i18n/translate';
import en from '~/locales/en/channels/categories.json';
import ja from '~/locales/ja/channels/categories.json';
import ko from '~/locales/ko/channels/categories.json';

const categoryLabels = { en, ja, ko } as const;

type LocalizableChannel = {
  name: string;
  i18n?: unknown;
};

type DescribedChannel = LocalizableChannel & {
  shortDescription?: string | null;
  description?: string | null;
};

function localizedChannelField(
  channel: LocalizableChannel,
  field: 'description' | 'name' | 'shortDescription',
  language: string,
) {
  if (!channel.i18n || typeof channel.i18n !== 'object') return null;
  const localized = (channel.i18n as Record<string, unknown>)[field];
  if (!localized || typeof localized !== 'object') return null;
  const value = (localized as Record<string, unknown>)[uiLanguage(language)];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function getLocalizedChannelName(channel: LocalizableChannel, language: string) {
  return localizedChannelField(channel, 'name', language) ?? channel.name;
}

export function getLocalizedChannelDescription(
  channel: DescribedChannel,
  language: string,
) {
  return (
    localizedChannelField(channel, 'shortDescription', language) ??
    localizedChannelField(channel, 'description', language) ??
    channel.shortDescription ??
    channel.description ??
    null
  );
}

/** Translate category codes, preserving unknown codes and the caller's localized fallback. */
export function getChannelCategoryLabels(
  categories: string[],
  fallback?: string,
  language = 'ko',
): string[] {
  const labelsByCode: Record<string, string> = categoryLabels[uiLanguage(language)];
  const labels = [
    ...new Set(categories.map((category) => labelsByCode[category] ?? category)),
  ];
  return labels.length ? labels : fallback ? [fallback] : [];
}
