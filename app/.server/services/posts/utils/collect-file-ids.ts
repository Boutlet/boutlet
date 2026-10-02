import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

export function collectFileIdsFromStructure(structure?: PostDocumentV1 | null): string[] {
  if (!structure) return [];

  const ids = new Set<string>();

  for (const block of structure.blocks) {
    switch (block.type) {
      case 'imageCarousel':
        for (const item of block.items) {
          if (item.fileId) ids.add(item.fileId);
        }
        break;
      case 'image':
      case 'video':
        if (block.fileId) {
          ids.add(block.fileId);
        }
        break;
      default:
        break;
    }
  }

  return [...ids];
}
