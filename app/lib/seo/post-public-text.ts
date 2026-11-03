import type { SafePost } from '~/common/types/data.types';
import type {
  InlineNode,
  ListItem,
  PostBlock,
  PostDocumentV1,
} from '~/common/types/post-blocks-v1.types';
import {
  extractPostInlineText,
  normalizePostLocale,
  readPostInlineTranslation,
} from '~/common/utils/post-localization';
import type { RenderPaywallsByKey } from '~/components/domain/post/renderer/types/post-renderer.types';
import { resolveEffectiveI18nLocale } from '~/components/domain/post/renderer/utils/post-document-i18n';
import { applyI18nPlainTextToInlineNodes } from '~/components/domain/post/renderer/utils/post-inline-i18n';
import { normalizeLocale } from '~/lib/utils';

/** Only actual language codes, never infer the content language from the UI default. */
export function postSourceLanguage(value: string | null | undefined) {
  return normalizePostLocale(value) ?? undefined;
}

function inlineText(nodes: InlineNode[] = []): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return node.text;
        case 'link':
          return inlineText(node.children);
        case 'mention':
          return `@${node.handle}`;
        case 'br':
          return '\n';
        default:
          return '';
      }
    })
    .join('');
}

/**
 * Call with an anonymous-safe document/paywall map, never an entitlement-filtered
 * map. Uses the same synchronous rich source-hash validation as the renderer.
 */
export function getPostPublicText(
  post: SafePost,
  language: string,
  publicPaywalls: RenderPaywallsByKey,
) {
  const document = post.document?.structure as unknown as PostDocumentV1 | null;
  const locale = resolveEffectiveI18nLocale({
    postLang: post.lang,
    i18nLocale: normalizeLocale(language),
  });
  const original = postSourceLanguage(post.lang);
  const languages = new Set<string>();
  const parts: string[] = [];
  const add = (text: string, translated = false) => {
    const value = text.trim();
    if (!value) return;
    parts.push(value);
    const lang = translated ? locale : original;
    if (lang) languages.add(lang);
  };
  const field = (
    block: PostBlock,
    key: string,
    nodes: InlineNode[],
    i18nByBlockId: unknown,
  ) => {
    const translated = locale
      ? readPostInlineTranslation({
          i18nByBlockId,
          blockId: block.id,
          key,
          locale,
          sourceNodes: nodes,
        })
      : {};
    const resolved =
      translated.localizedNodes ??
      (translated.plainText
        ? applyI18nPlainTextToInlineNodes(nodes, translated.plainText)
        : null);
    // A mention-only field is intentionally preserved by the renderer.
    add(
      extractPostInlineText(resolved ?? nodes),
      !!resolved && !(nodes.length === 1 && nodes[0].type === 'mention'),
    );
  };
  const visiting = new Set<string>();
  const visit = (blocks: PostBlock[], i18nByBlockId: unknown) => {
    for (const block of blocks) {
      switch (block.type) {
        case 'paragraph':
        case 'heading':
        case 'quote':
          field(block, 'content', block.content, i18nByBlockId);
          if (block.type === 'quote' && block.cite) add(block.cite);
          break;
        case 'image':
        case 'video':
          if (block.caption?.length)
            field(block, 'caption', block.caption, i18nByBlockId);
          break;
        // Carousel captions are stored for Markdown compatibility but hidden in
        // the current post UI, so they are not visible public article text.
        case 'imageCarousel':
        case 'cryptoTicker':
          // Market quotes and asset labels are dynamic UI, never SEO article text.
          break;
        case 'list': {
          const items = (rows: ListItem[]) =>
            rows.forEach((item) => {
              field(block, `item:${item.id}`, item.content, i18nByBlockId);
              if (item.children) items(item.children);
            });
          items(block.items);
          break;
        }
        case 'table':
          block.headers?.forEach((cell) => add(inlineText(cell.content)));
          block.rows.forEach((row, r) =>
            row.cells.forEach((cell, c) =>
              field(block, `row:${r}:cell:${c}`, cell.content, i18nByBlockId),
            ),
          );
          if (block.caption) add(inlineText(block.caption));
          break;
        case 'code':
          add(block.code);
          break;
        case 'paywall': {
          const content = publicPaywalls[block.key]?.structure;
          if (content?.version === 1 && !visiting.has(block.key)) {
            visiting.add(block.key);
            visit(
              content.blocks,
              publicPaywalls[block.key].i18nByBlockId ?? i18nByBlockId,
            );
            visiting.delete(block.key);
          }
          // Locked previews are not the paid body; describe them via description.
          break;
        }
        // Third-party embeds/raw HTML are not trustworthy plain post text.
        default:
          break;
      }
    }
  };
  if (document?.version === 1 && Array.isArray(document.blocks))
    visit(document.blocks, post.document?.i18nByBlockId);
  return { text: parts.join('\n\n') || undefined, languages: [...languages] };
}
