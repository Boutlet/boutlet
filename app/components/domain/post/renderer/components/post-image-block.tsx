import { useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { cn } from 'tailwind-variants';

import type { ImageBlock, InlineNode } from '~/common/types/post-blocks-v1.types';
import { LazyImage, type LazyImageStatus } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { usePendingImageScan } from '../hooks/use-pending-image-scan';
import type { RenderFilesById } from '../types/post-renderer.types';
import { resolvePostImage, resolvePostMediaLayout } from '../utils/post-media';
import { PostImageLightbox } from './post-image-lightbox';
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

function PostImageAsset({
  src,
  srcSet,
  sizes,
  blurhash,
  cover,
  block,
  onRefreshFile,
  onImageFullscreen,
  fullscreenUrl,
}: Pick<PostImageBlockProps, 'block' | 'onRefreshFile' | 'onImageFullscreen'> & {
  src: string;
  srcSet?: string;
  sizes: string;
  blurhash?: string | null;
  cover: boolean;
  fullscreenUrl?: string;
}) {
  const ui = useUiTranslation();
  const [status, setStatus] = useState<LazyImageStatus>('loading');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  return (
    <>
      <LazyImage
        src={src}
        srcSet={srcSet}
        sizes={sizes}
        alt={block.alt ?? ''}
        draggable={false}
        placeholder={
          blurhash ? (
            <Blurhash hash={blurhash} width="100%" height="100%" punch={1} />
          ) : undefined
        }
        refreshUrl={onRefreshFile ? () => onRefreshFile(block.fileId) : undefined}
        onStatusChange={setStatus}
        className="h-full w-full"
        imageClassName={cn(
          'w-full select-none',
          cover ? 'h-full object-cover' : 'h-auto',
        )}
      />
      {status === 'error' ? (
        <div
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-muted p-4 text-center text-sm text-muted-foreground"
        >
          {ui('posts.weCouldnTLoadTheImage_7abce')}
        </div>
      ) : fullscreenUrl ? (
        <Button
          ref={triggerRef}
          appearance="ghost"
          tone="neutral"
          aria-label={
            block.alt
              ? ui('posts.enlargeImageValue_866a1', { p0: block.alt })
              : ui('posts.enlargeImage_77607')
          }
          className="absolute inset-0 h-full w-full cursor-zoom-in rounded-[inherit] border-0 p-0 hover:bg-transparent focus-visible:ring-inset active:translate-y-0 active:scale-100"
          onClick={(event) => {
            event.stopPropagation();
            event.preventDefault();
            if (onImageFullscreen) {
              onImageFullscreen({ url: fullscreenUrl, fileId: block.fileId });
            } else {
              setFullscreenOpen(true);
            }
          }}
        />
      ) : null}
      {fullscreenUrl && !onImageFullscreen && (
        <PostImageLightbox
          src={fullscreenUrl}
          alt={block.alt ?? ''}
          open={fullscreenOpen}
          onOpenChange={setFullscreenOpen}
          returnFocus={triggerRef}
        />
      )}
    </>
  );
}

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
  const ui = useUiTranslation();
  const meta = resolvePostImage(filesById?.[block.fileId]);
  const imageRef = usePendingImageScan({
    fileId: block.fileId,
    pending: !meta.isNsfwBlocked && meta.nsfwStatus === 'PENDING',
    onRefreshFile,
  });
  const layout = resolvePostMediaLayout({
    ...meta,
    requestedWidth: block.props?.width,
    maxHeight,
    fitWithinMaxHeight,
    stretch: block.align === 'stretch',
  });
  const src = (
    meta.sources.find((candidate) => candidate.width >= layout.targetWidth) ??
    meta.sources.at(-1)
  )?.url;
  const srcSet =
    meta.sources.map((candidate) => `${candidate.url} ${candidate.width}w`).join(', ') ||
    undefined;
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
        ref={imageRef}
        className={cn(
          'relative min-w-0 overflow-hidden rounded-xl bg-muted',
          !meta.width && 'min-h-24',
        )}
        style={{ ...layout.containerStyle, ...layout.frameStyle }}
      >
        {meta.isNsfwBlocked ? (
          <div
            data-post-image-blocked="nsfw"
            className="relative flex h-full min-h-24 items-center justify-center bg-muted"
          >
            {meta.blurhash && (
              <div aria-hidden="true" className="absolute inset-0">
                <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-0 bg-background/75" />
            <p
              role="status"
              className="relative p-4 text-center text-sm font-medium text-foreground"
            >
              {ui('posts.imageBlockedAdultContent')}
            </p>
          </div>
        ) : src ? (
          <PostImageAsset
            key={`${block.fileId}:${src}:${srcSet ?? ''}`}
            src={src}
            srcSet={srcSet}
            sizes={sizes}
            blurhash={meta.blurhash}
            cover={layout.cover}
            block={block}
            onRefreshFile={onRefreshFile}
            onImageFullscreen={onImageFullscreen}
            fullscreenUrl={meta.fullscreenUrl}
          />
        ) : (
          <div className="flex h-full min-h-24 items-center justify-center border border-border p-4 text-center text-sm text-muted-foreground">
            {ui('posts.weCouldnTLoadTheImage_7abce')}
          </div>
        )}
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
