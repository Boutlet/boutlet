import { useMemo } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import { resolveInlineI18nSync } from '~/components/domain/post/renderer/utils/post-inline-i18n';
import { usePostOriginal } from '~/stores/use-post-translation-view';

import {
  getPostTranslationSources,
  hasPostPreviewTranslation,
} from '../utils/post-translation';

export function usePostTranslation(
  post: SafePost,
  language: string,
  mode: 'preview' | 'document',
  paywallsByKey?: RenderPaywallsByKey,
) {
  const view = usePostOriginal(post.id, language);
  const document = post.document?.structure as {
    version?: number;
    blocks?: unknown;
  } | null;
  const hasDocument = document?.version === 1 && Array.isArray(document.blocks);
  const useDocument = mode === 'document' && hasDocument;
  const source = useMemo(
    () => (useDocument ? getPostTranslationSources(post, language, paywallsByKey) : null),
    [post, language, paywallsByKey, useDocument],
  );
  const available = useDocument
    ? Boolean(
        source?.locale &&
        source.sources.some((field) => {
          const translated = resolveInlineI18nSync({
            ...field,
            i18nByBlockId: field.i18nByBlockId ?? source.byBlockId,
            locale: source.locale,
          });
          return translated.localizedNodes || translated.plainText;
        }),
      )
    : hasPostPreviewTranslation(post, language, mode === 'preview');
  return { ...view, available };
}
