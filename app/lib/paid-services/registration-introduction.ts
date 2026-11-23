import type { PostEditorInstance } from '~/components/domain/post/editor/schema/post-editor-schema';
import { assertEditorDocumentSupported } from '~/components/domain/post/editor/serialization/assert-editor-document';
import { hasPublishableContent } from '~/components/domain/post/editor/serialization/has-publishable-content';

import { registrationCopy } from './registration-copy';
import type { ServiceLocale } from './types';

export type IntroductionBlocks = PostEditorInstance['document'];
export const INTRODUCTION_MAX_BYTES = 192 * 1024;
const introductionBlockTypes = new Set([
  'paragraph',
  'heading',
  'quote',
  'bulletListItem',
  'numberedListItem',
  'checkListItem',
  'divider',
  'table',
  'image',
  'imageCarousel',
  'video',
  'codeBlock',
  'linkPreview',
  'youtubeEmbed',
  'xEmbed',
  'threadsEmbed',
  'instagramEmbed',
  'googleWorkspaceEmbed',
  'notionEmbed',
]);

export function isDraftIntroduction(value: unknown): value is IntroductionBlocks {
  const ids = new Set<string>();
  function visit(blocks: unknown, depth: number): boolean {
    return (
      Array.isArray(blocks) &&
      depth <= 16 &&
      blocks.every((block) => {
        if (
          !block ||
          typeof block.id !== 'string' ||
          !/^[\w-]{1,64}$/.test(block.id) ||
          ids.has(block.id) ||
          !introductionBlockTypes.has(block.type) ||
          !block.props ||
          typeof block.props !== 'object' ||
          Array.isArray(block.props) ||
          !Array.isArray(block.children)
        )
          return false;
        ids.add(block.id);
        return (
          ids.size <= 512 && (!block.children.length || visit(block.children, depth + 1))
        );
      })
    );
  }
  return visit(value, 0);
}

export function introductionTooLarge(blocks: IntroductionBlocks): boolean {
  return new TextEncoder().encode(JSON.stringify(blocks)).length > INTRODUCTION_MAX_BYTES;
}

export function introductionIssue(
  blocks: IntroductionBlocks | null,
  inherited: boolean,
  locale: ServiceLocale,
): string | null {
  const c = registrationCopy(locale);
  if (!blocks) return inherited ? null : c.missingIntroduction;
  if (introductionTooLarge(blocks)) return c.introductionTooLarge;
  try {
    if (!isDraftIntroduction(blocks)) return c.invalidIntroduction;
    assertEditorDocumentSupported(blocks);
    return hasPublishableContent(blocks) ? null : c.missingIntroduction;
  } catch (error) {
    return error instanceof Error ? error.message : c.invalidIntroduction;
  }
}
