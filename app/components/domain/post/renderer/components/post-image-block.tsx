import { cn } from 'tailwind-variants';

import type { ImageBlock, InlineNode } from '~/common/types/post-blocks-v1.types';

import type { RenderFilesById } from '../types/post-renderer.types';
import { resolvePostImage, resolvePostMediaLayout } from '../utils/post-media';
import { PostImageMedia } from './post-image-media';
import { PostInlineRenderer } from './post-inline-renderer';

type PostImageBlockProps = {
  block: ImageBlock;
  filesById?: RenderFilesById;
  onImageFullscreen?: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  maxHeight?: number;
  fitWithinMaxHeight?: boolean;
  className?: string;
  captionLocalizedNodes?: InlineNode[] | null;
  captionPlainText?: string | null;
  userPostsType?: 'link' | 'none';
};

export function PostImageBlock({
  block,
  filesById,
  onImageFullscreen,
  onRefreshFile,
  maxHeight,
  fitWithinMaxHeight = false,
  className,
  captionLocalizedNodes,
  captionPlainText,
  userPostsType = 'link',
}: PostImageBlockProps) {
  const meta = resolvePostImage(filesById?.[block.fileId]);
  const layout = resolvePostMediaLayout({
    ...meta,
    requestedWidth: block.props?.width,
    maxHeight,
    fitWithinMaxHeight,
    stretch: block.align === 'stretch',
  });
  const sizes =
    block.props?.width || fitWithinMaxHeight
      ? `${Math.round(layout.targetWidth)}px`
      : '(max-width: 768px) 100vw, 720px';
  const hasCaption = !!(
    block.caption?.length ||
    captionLocalizedNodes ||
    captionPlainText?.trim()
  );

  return (
    <figure
      data-post-media="image"
      className={cn(
        'my-3 flex w-full flex-col',
        block.align === 'center' && 'items-center',
        block.align === 'right' && 'items-end',
        className,
      )}
    >
      <div
        className={cn(
          'relative min-w-0 overflow-hidden rounded-xl bg-muted',
          !meta.width && 'min-h-24',
        )}
        style={{ ...layout.containerStyle, ...layout.frameStyle }}
      >
        <PostImageMedia
          image={block}
          filesById={filesById}
          targetWidth={layout.targetWidth}
          sizes={sizes}
          fit={layout.cover ? 'cover' : 'natural'}
          onRefreshFile={onRefreshFile}
          onImageFullscreen={onImageFullscreen}
        />
      </div>
      {hasCaption && (
        <figcaption
          style={layout.containerStyle}
          className="mt-1.5 min-w-0 text-center text-xs leading-relaxed wrap-break-word text-muted-foreground"
        >
          <PostInlineRenderer
            nodes={block.caption}
            localizedNodes={captionLocalizedNodes}
            plainText={captionPlainText}
            userPostsType={userPostsType}
          />
        </figcaption>
      )}
    </figure>
  );
}
