import {
  getPostLocalization,
  normalizePostLocale,
  type PostLocalizationInput,
} from '~/common/utils/post-localization';
import { getPostPath } from '~/lib/utils';

/** Feed links select a complete translation; source content always uses the neutral URL. */
export function getLocalizedPostPath(
  post: PostLocalizationInput & { id: string },
  language?: string | null,
  options?: Parameters<typeof getPostLocalization>[1],
): string {
  const locale = normalizePostLocale(language);
  if (!locale) return getPostPath(post);
  const { sourceLocale, availableLocales, languageNeutral } = getPostLocalization(
    post,
    options,
  );
  return getPostPath(
    post,
    !languageNeutral && locale !== sourceLocale && availableLocales.includes(locale)
      ? locale
      : null,
  );
}
