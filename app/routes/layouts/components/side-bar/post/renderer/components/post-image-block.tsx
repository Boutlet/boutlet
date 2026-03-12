/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import type { ImageBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostInlineRenderer } from './post-inline-renderer';

function getImageUrls(file?: RenderFilesById[string]) {
  const original = file?.renderCache?.original?.url || file?.publicUrl || null;
  const variants = file?.renderCache?.imageVariants;

  return {
    src:
      variants?.large?.url ||
      variants?.medium?.url ||
      variants?.small?.url ||
      variants?.xlarge?.url ||
      original,
    fullscreenSrc:
      original ||
      variants?.xlarge?.url ||
      variants?.large?.url ||
      variants?.medium?.url ||
      variants?.small?.url ||
      null,
    blurhash: file?.renderCache?.original?.blurhash || null,
  };
}

export function PostImageBlock({
  block,
  filesById,
  onImageFullscreen,
  className,
}: {
  block: ImageBlock;
  filesById?: RenderFilesById;
  onImageFullscreen?: (url: string) => void;
  className?: string;
}) {
  const file = filesById?.[block.fileId];
  const { src, fullscreenSrc } = getImageUrls(file);

  if (!src) {
    return (
      <figure className={cn('my-4 rounded-lg border bg-muted/30 p-4', className)}>
        <div className="text-sm text-muted-foreground">Image not available</div>
      </figure>
    );
  }

  return (
    <figure
      className={cn(
        'my-4 flex w-full',
        {
          'justify-center': block.align === 'center',
          'justify-end': block.align === 'right',
        },
        className,
      )}
    >
      <div className={cn(block.align === 'stretch' ? 'w-full' : 'max-w-full')}>
        <img
          src={src}
          alt={block.alt ?? ''}
          className={cn(
            'block max-w-full rounded-lg',
            block.align === 'stretch' ? 'w-full' : 'h-auto w-auto',
            onImageFullscreen && fullscreenSrc && 'cursor-zoom-in',
          )}
          onClick={() => {
            if (fullscreenSrc && onImageFullscreen) onImageFullscreen(fullscreenSrc);
          }}
        />

        {block.caption?.length ? (
          <figcaption className="mt-2 text-center text-sm text-muted-foreground">
            <PostInlineRenderer nodes={block.caption} />
          </figcaption>
        ) : null}
      </div>
    </figure>
  );
}
