import type { PostBlock, PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
const allowed = new Set([
  'paragraph',
  'heading',
  'quote',
  'code',
  'list',
  'table',
  'divider',
  'image',
  'imageCarousel',
  'video',
  'embed',
  'linkPreview',
  'cryptoTicker',
]);
export function serviceResultBlocks(value: unknown): PostBlock[] | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const document = value as PostDocumentV1;
  if (
    document.version !== 1 ||
    !Array.isArray(document.blocks) ||
    document.blocks.length > 1000
  )
    return null;
  if (
    document.blocks.some(
      (block) => !block || typeof block.id !== 'string' || !allowed.has(block.type),
    )
  )
    return null;
  return document.blocks;
}
