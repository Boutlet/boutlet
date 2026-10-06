import type {
  getPostLocalization,
  PostLocalizationInput,
} from '~/common/utils/post-localization';
import { getPostPath } from '~/lib/utils';

/** UI links use the neutral entry; the detail loader negotiates its content language. */
export function getLocalizedPostPath(
  post: PostLocalizationInput & { id: string },
  _language?: string | null,
  _options?: Parameters<typeof getPostLocalization>[1],
): string {
  return getPostPath(post);
}
