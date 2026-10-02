import { useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { cn } from 'tailwind-variants';

import { LazyImage, type LazyImageStatus } from '~/components/ui/patterns/lazy-image';
import { Button } from '~/components/ui/primitives/button';
import { useUiTranslation } from '~/lib/i18n';

import { usePendingImageScan } from '../hooks/use-pending-image-scan';
import type { RenderFilesById } from '../types/post-renderer.types';
import { resolvePostImage } from '../utils/post-media';
import { PostImageLightbox } from './post-image-lightbox';

export type PostImageMediaProps = {
  image: { fileId: string; alt?: string };
  filesById?: RenderFilesById;
  targetWidth: number;
  sizes?: string;
  fit?: 'natural' | 'cover' | 'contain';
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  onImageFullscreen?: (
    image: { url: string; fileId: string },
    trigger: HTMLButtonElement,
  ) => void;
  allowFullscreen?: boolean;
  /** Only the selected slide polls for a pending moderation verdict. */
  active?: boolean;
  /** Distant slides retain a placeholder without requesting an image. */
  load?: boolean;
  lazy?: boolean;
  fullResolution?: boolean;
  className?: string;
};

function ImagePlaceholder({ blurhash }: { blurhash?: string | null }) {
  return blurhash ? (
    <Blurhash hash={blurhash} width="100%" height="100%" punch={1} />
  ) : null;
}

function PostImageAsset({
  image,
  src,
  srcSet,
  sizes,
  blurhash,
  fit,
  onRefreshFile,
  onImageFullscreen,
  fullscreenUrl,
  allowFullscreen,
  lazy,
}: Pick<
  PostImageMediaProps,
  | 'image'
  | 'sizes'
  | 'fit'
  | 'onRefreshFile'
  | 'onImageFullscreen'
  | 'allowFullscreen'
  | 'lazy'
> & {
  src: string;
  srcSet?: string;
  blurhash?: string | null;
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
        alt={image.alt ?? ''}
        lazy={lazy}
        draggable={false}
        placeholder={blurhash ? <ImagePlaceholder blurhash={blurhash} /> : undefined}
        refreshUrl={onRefreshFile ? () => onRefreshFile(image.fileId) : undefined}
        onStatusChange={setStatus}
        className="h-full w-full"
        imageClassName={cn(
          'w-full select-none',
          fit === 'natural' ? 'h-auto' : 'h-full',
          fit === 'cover' && 'object-cover',
          fit === 'contain' && 'object-contain',
        )}
      />
      {status === 'error' ? (
        <div
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-muted p-4 text-center text-sm text-muted-foreground"
        >
          {ui('posts.weCouldnTLoadTheImage_7abce')}
        </div>
      ) : allowFullscreen && fullscreenUrl ? (
        <Button
          ref={triggerRef}
          appearance="ghost"
          tone="neutral"
          aria-label={
            image.alt
              ? ui('posts.enlargeImageValue_866a1', { p0: image.alt })
              : ui('posts.enlargeImage_77607')
          }
          className="absolute inset-0 h-full w-full cursor-zoom-in rounded-[inherit] border-0 p-0 hover:bg-transparent focus-visible:ring-inset active:translate-y-0 active:scale-100 active:bg-transparent"
          onClick={(event) => {
            event.stopPropagation();
            event.preventDefault();
            if (onImageFullscreen) {
              onImageFullscreen(
                { url: fullscreenUrl, fileId: image.fileId },
                event.currentTarget,
              );
            } else {
              setFullscreenOpen(true);
            }
          }}
        />
      ) : null}
      {allowFullscreen && fullscreenUrl && !onImageFullscreen && (
        <PostImageLightbox
          src={fullscreenUrl}
          alt={image.alt ?? ''}
          open={fullscreenOpen}
          onOpenChange={setFullscreenOpen}
          returnFocus={triggerRef}
        />
      )}
    </>
  );
}

/** Shared image presentation for ordinary blocks, carousel slides and the editor. */
export function PostImageMedia({
  image,
  filesById,
  targetWidth,
  sizes = '(max-width: 768px) 100vw, 720px',
  fit = 'natural',
  onRefreshFile,
  onImageFullscreen,
  allowFullscreen = true,
  active = true,
  load = true,
  lazy,
  fullResolution = false,
  className,
}: PostImageMediaProps) {
  const ui = useUiTranslation();
  const meta = resolvePostImage(filesById?.[image.fileId]);
  const imageRef = usePendingImageScan({
    fileId: image.fileId,
    pending: active && !meta.isNsfwBlocked && meta.nsfwStatus === 'PENDING',
    onRefreshFile,
  });
  const src = fullResolution
    ? meta.fullscreenUrl
    : (
        meta.sources.find((candidate) => candidate.width >= targetWidth) ??
        meta.sources.at(-1)
      )?.url;
  const srcSet = fullResolution
    ? undefined
    : meta.sources
        .map((candidate) => `${candidate.url} ${candidate.width}w`)
        .join(', ') || undefined;

  return (
    <div ref={imageRef} className={cn('relative h-full w-full', className)}>
      {meta.isNsfwBlocked ? (
        <div
          data-post-image-blocked="nsfw"
          className="relative flex h-full min-h-24 items-center justify-center bg-muted"
        >
          {meta.blurhash && (
            <div aria-hidden="true" className="absolute inset-0">
              <ImagePlaceholder blurhash={meta.blurhash} />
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
      ) : !load ? (
        <div aria-hidden="true" className="h-full w-full bg-muted">
          <ImagePlaceholder blurhash={meta.blurhash} />
        </div>
      ) : src ? (
        <PostImageAsset
          key={`${image.fileId}:${src}:${srcSet ?? ''}`}
          image={image}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          blurhash={meta.blurhash}
          fit={fit}
          onRefreshFile={onRefreshFile}
          onImageFullscreen={onImageFullscreen}
          fullscreenUrl={meta.fullscreenUrl}
          allowFullscreen={allowFullscreen}
          lazy={lazy}
        />
      ) : (
        <div className="flex h-full min-h-24 items-center justify-center border border-border p-4 text-center text-sm text-muted-foreground">
          {ui('posts.weCouldnTLoadTheImage_7abce')}
        </div>
      )}
    </div>
  );
}
