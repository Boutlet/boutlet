import type { SafePost } from '~/common/types/data.types';
import type {
  InlineNode,
  ListItem,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import {
  getPostContentTranslation,
  type PostDocumentI18nByBlockId,
  resolveEffectiveI18nLocale,
} from '~/components/domain/post/renderer/utils/post-document-i18n';
import {
  buildRenderBlockI18nMaps,
  buildRenderUnits,
  flattenBlocksForClamp,
} from '~/components/domain/post/renderer/utils/post-render-units';
import { normalizeLocale } from '~/lib/utils';

import { localizedText } from './post-article-preview';

export function hasPostPreviewTranslation(
  post: Pick<SafePost, 'i18n' | 'lang'>,
  language: string,
  title = true,
) {
  const locale = resolveEffectiveI18nLocale({
    postLang: post.lang,
    i18nLocale: normalizeLocale(language),
  });
  if (!locale) return false;
  return Boolean(
    (title && localizedText(post.i18n?.title, language)) ||
    localizedText(post.i18n?.previewText, language),
  );
}

/** Only fields actually rendered from accessible blocks can mark a post as translated. */
export function getPostTranslationSources(
  post: Pick<SafePost, 'document' | 'lang'>,
  language: string,
  paywallsByKey?: RenderPaywallsByKey,
) {
  const translation = getPostContentTranslation(post, language);
  const locale = resolveEffectiveI18nLocale({
    postLang: post.lang,
    i18nLocale: translation.locale,
  });
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  const sources: {
    blockId: string;
    key: string;
    sourceNodes: InlineNode[];
    i18nByBlockId?: PostDocumentI18nByBlockId | null;
  }[] = [];
  if (locale && document?.version === 1 && Array.isArray(document.blocks)) {
    const units = buildRenderUnits({ document, paywallsByKey });
    const maps = buildRenderBlockI18nMaps(units, translation.byBlockId);
    for (const block of flattenBlocksForClamp(units)) {
      const add = (key: string, sourceNodes: InlineNode[]) =>
        sources.push({
          blockId: block.id,
          key,
          sourceNodes,
          i18nByBlockId: maps.get(block),
        });
      switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'quote':
          add('content', block.content);
          break;
        case 'image':
        case 'video':
          if (block.caption?.length) add('caption', block.caption);
          break;
        // Captions remain in the document format but are hidden by the carousel UI.
        case 'imageCarousel':
          break;
        case 'list': {
          const visit = (items: ListItem[]) =>
            items.forEach((item) => {
              add('item:' + item.id, item.content);
              if (item.children) visit(item.children);
            });
          visit(block.items);
          break;
        }
        case 'table':
          block.rows.forEach((row, r) =>
            row.cells.forEach((cell, c) => add('row:' + r + ':cell:' + c, cell.content)),
          );
          break;
      }
    }
  }
  return { sources, locale, byBlockId: translation.byBlockId };
}
