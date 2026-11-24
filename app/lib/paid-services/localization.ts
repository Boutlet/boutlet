import { uiLanguage } from '~/lib/i18n/translate';

import type { I18nText, ServiceDto } from './types';

/** Resolve buyer-facing copy independently from the schema and execution locale. */
export function getServiceContent(
  service: Pick<
    ServiceDto,
    'title' | 'description' | 'i18n' | 'introduction' | 'inputFieldTranslations'
  >,
  language: string,
  showOriginal = false,
) {
  const locale = uiLanguage(language);
  const introduction = service.introduction;
  const sourceLocale = service.i18n?.sourceLocale ?? introduction?.sourceLocale;
  const deliverables = service.i18n?.deliverables;
  const policy = service.i18n?.postCompletionRefundPolicy;
  const inputFields = service.inputFieldTranslations?.[locale];
  const hasDetailsTranslation =
    !!sourceLocale &&
    sourceLocale !== locale &&
    (Boolean(
      service.title[locale]?.trim() ||
      service.description[locale]?.trim() ||
      deliverables?.[locale]?.trim() ||
      policy?.[locale]?.trim(),
    ) ||
      Object.values(inputFields ?? {}).some((field) => field.title || field.description));
  const hasIntroductionTranslation = Boolean(
    introduction &&
    introduction.sourceLocale !== locale &&
    introduction.structure.blocks.some(({ id }) =>
      Object.values(introduction.i18nByBlockId?.[id] ?? {}).some(
        (field) => field[locale],
      ),
    ),
  );
  const contentLocale = showOriginal && sourceLocale ? sourceLocale : locale;
  const text = (value: I18nText = {}) =>
    value[contentLocale] ??
    (sourceLocale && value[sourceLocale]) ??
    value.en ??
    value.ko ??
    value.ja ??
    '';

  return {
    sourceLocale: hasDetailsTranslation
      ? sourceLocale
      : (introduction?.sourceLocale ?? sourceLocale),
    hasTranslation: hasDetailsTranslation || hasIntroductionTranslation,
    title: text(service.title),
    description: text(service.description),
    deliverables: text(deliverables),
    ...(policy && { postCompletionRefundPolicy: text(policy) }),
    inputFields: showOriginal || locale === sourceLocale ? undefined : inputFields,
  };
}
