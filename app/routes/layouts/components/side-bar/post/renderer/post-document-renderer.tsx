import { cn } from '~/lib/utils';

import { PostBlockRenderer } from './post-block-renderer';
import type { PostDocumentRendererProps } from './types/post-renderer.types';

export function PostDocumentRenderer({
  document,
  filesById,
  onImageFullscreen,
  className,
}: PostDocumentRendererProps) {
  if (!document?.blocks?.length) return null;

  return (
    <div className={cn('space-y-1', className)}>
      {document.blocks.map((block) => (
        <PostBlockRenderer
          key={block.id}
          block={block}
          filesById={filesById}
          onImageFullscreen={onImageFullscreen}
        />
      ))}
    </div>
  );
}
