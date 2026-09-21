import { useEffect, useMemo, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import { readBlockI18nText } from '~/components/domain/post/renderer/utils/post-document-i18n';
import { resolveInlineI18n } from '~/components/domain/post/renderer/utils/post-inline-i18n';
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
  const [richSource, setRichSource] = useState<typeof source>(null);
  const hasPlain = Boolean(
    source?.locale &&
    source.sources.some((field) =>
      readBlockI18nText(source.byBlockId, field.blockId, field.key, source.locale!),
    ),
  );
  useEffect(() => {
    if (!useDocument || hasPlain || !source?.locale) return;
    let cancelled = false;
    const check = async () => {
      for (const field of source.sources) {
        const resolved = await resolveInlineI18n({
          ...field,
          i18nByBlockId: source.byBlockId,
          locale: source.locale,
        });
        if (cancelled) return;
        if (resolved.localizedNodes || resolved.plainText) {
          setRichSource(source);
          return;
        }
      }
    };
    void check().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [source, useDocument, hasPlain]);
  const available = useDocument
    ? hasPlain || richSource === source
    : hasPostPreviewTranslation(post, language, mode === 'preview');
  return { ...view, available };
}
