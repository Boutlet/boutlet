import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';

export function collectFileIdsFromStructure(structure?: PostDocumentV1 | null) {
  if (!structure?.blocks?.length) return [];

  const fileIds: string[] = [];

  for (const block of structure.blocks) {
    if (block.type === 'image' || block.type === 'video') {
      if (block.fileId) fileIds.push(block.fileId);
    }
  }

  return fileIds;
}
