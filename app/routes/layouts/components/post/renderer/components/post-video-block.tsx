/* eslint-disable jsx-a11y/media-has-caption */
import type { VideoBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostInlineRenderer } from './post-inline-renderer';

function getVideoUrl(file?: RenderFilesById[string]) {
  return file?.renderCache?.original?.url || file?.publicUrl || null;
}

export function PostVideoBlock({
  block,
  filesById,
  className,
  captionPlainText,
}: {
  block: VideoBlock;
  filesById?: RenderFilesById;
  className?: string;
  captionPlainText?: string | null;
}) {
  const file = filesById?.[block.fileId];
  const src = getVideoUrl(file);

  if (!src) {
    return (
      <figure className={cn('my-4 rounded-lg border bg-muted/30 p-4', className)}>
        <div className="text-sm text-muted-foreground">Video not available</div>
      </figure>
    );
  }

  return (
    <figure className={cn('my-4', className)}>
      <video
        src={src}
        controls={block.controls ?? true}
        autoPlay={block.autoplay}
        loop={block.loop}
        muted={block.muted}
        className="w-full rounded-lg shadow"
      />
      {block.caption?.length || captionPlainText?.trim() ? (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          <PostInlineRenderer nodes={block.caption} plainText={captionPlainText} />
        </figcaption>
      ) : null}
    </figure>
  );
}
