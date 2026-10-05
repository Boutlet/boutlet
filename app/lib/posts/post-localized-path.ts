import {
  getPostLocalization,
  normalizePostLocale,
  type PostLocalizationInput,
} from '~/common/utils/post-localization';
import { getPostPath } from '~/lib/utils';

export function getLocalizedPostPath(
  post: PostLocalizationInput & { id: string },
  language?: string | null,
  options?: Parameters<typeof getPostLocalization>[1],
): string {
  // Paid posts require the resource envelope to determine which bodies are public.
  if (
    (post.accessMode === 'PREMIUM' || post.accessMode === 'BLOCK_PAYWALL') &&
    !options?.paywallsByKey
  )
    return getPostPath(post);
  const { sourceLocale, availableLocales, languageNeutral } = getPostLocalization(
    post,
    options,
  );
  if (languageNeutral) return getPostPath(post);
  const preferred = normalizePostLocale(language);
  const locale =
    preferred && availableLocales.includes(preferred) ? preferred : sourceLocale;
  return getPostPath(post, locale);
}
