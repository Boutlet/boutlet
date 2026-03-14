/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import { useMemo, useState } from 'react';
import { Blurhash } from 'react-blurhash';

import type { ImageBlock } from '~/common/types/post-blocks-v1.types';
import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostInlineRenderer } from './post-inline-renderer';

type ImgCandidate = {
  url: string;
  w: number;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

function getImageCandidates(file?: RenderFilesById[string]): ImgCandidate[] {
  const out: ImgCandidate[] = [];

  const variants = file?.renderCache?.imageVariants;
  const original = file?.renderCache?.original;

  if (variants?.small?.url) {
    out.push({
      url: variants.small.url,
      w: variants.small.width ?? 360,
    });
  }

  if (variants?.medium?.url) {
    out.push({
      url: variants.medium.url,
      w: variants.medium.width ?? 720,
    });
  }

  if (variants?.large?.url) {
    out.push({
      url: variants.large.url,
      w: variants.large.width ?? 1200,
    });
  }

  if (variants?.xlarge?.url) {
    out.push({
      url: variants.xlarge.url,
      w: variants.xlarge.width ?? 1920,
    });
  }

  if (original?.url || file?.publicUrl) {
    out.push({
      url: original?.url || file?.publicUrl || '',
      w: original?.width ?? 2000,
    });
  }

  const deduped = new Map<string, ImgCandidate>();
  for (const item of out) {
    if (!item.url) continue;
    const prev = deduped.get(item.url);
    if (!prev || item.w > prev.w) {
      deduped.set(item.url, item);
    }
  }

  return Array.from(deduped.values()).sort((a, b) => a.w - b.w);
}

function pickBestSrc(candidates: ImgCandidate[], targetW: number) {
  if (candidates.length === 0) return '';
  const over = candidates.find((item) => item.w >= targetW);
  return (over ?? candidates[candidates.length - 1])?.url ?? '';
}

function buildSizes(targetW?: number) {
  if (targetW && targetW > 0) {
    return `${Math.round(targetW)}px`;
  }
  return '(max-width: 768px) 100vw, 720px';
}

function resolveImageMeta(file?: RenderFilesById[string]) {
  const original = file?.renderCache?.original;
  const variants = file?.renderCache?.imageVariants;

  return {
    originalUrl: original?.url || file?.publicUrl || null,
    blurhash: original?.blurhash || null,
    width:
      original?.width ||
      variants?.xlarge?.width ||
      variants?.large?.width ||
      variants?.medium?.width ||
      variants?.small?.width ||
      null,
    height:
      original?.height ||
      variants?.xlarge?.height ||
      variants?.large?.height ||
      variants?.medium?.height ||
      variants?.small?.height ||
      null,
  };
}

export function PostImageBlock({
  block,
  filesById,
  onImageFullscreen,
  maxHeight,
  fitWithinMaxHeight = false,
  className,
}: {
  block: ImageBlock;
  filesById?: RenderFilesById;
  onImageFullscreen?: (url: string) => void;
  maxHeight?: number;
  fitWithinMaxHeight?: boolean;
  className?: string;
}) {
  const file = filesById?.[block.fileId];
  const [loaded, setLoaded] = useState(false);

  const candidates = useMemo(() => getImageCandidates(file), [file]);
  const meta = useMemo(() => resolveImageMeta(file), [file]);

  const hasRatioMeta =
    typeof meta.width === 'number' &&
    typeof meta.height === 'number' &&
    meta.width > 0 &&
    meta.height > 0;

  const requestedW = block.props?.width || meta.width || 720;
  const baseTargetW = clamp(requestedW, 1, Math.max(requestedW, 1));

  const ratio = hasRatioMeta ? meta.height! / meta.width! : undefined;
  const naturalH = ratio ? baseTargetW * ratio : undefined;

  const exceedsMaxHeight =
    typeof maxHeight === 'number' &&
    maxHeight > 0 &&
    typeof naturalH === 'number' &&
    naturalH > maxHeight;

  // maxHeight를 넘고, fitWithinMaxHeight=true면 높이에 맞춰 width까지 축소
  const fittedTargetW =
    exceedsMaxHeight && fitWithinMaxHeight && hasRatioMeta
      ? Math.max(1, Math.floor(maxHeight! / ratio!))
      : baseTargetW;

  const targetW = fittedTargetW;

  const shouldCover = exceedsMaxHeight && !fitWithinMaxHeight;

  const src = pickBestSrc(candidates, targetW);
  const srcSet =
    candidates.length > 0
      ? candidates.map((item) => `${item.url} ${item.w}w`).join(', ')
      : undefined;
  const sizes = buildSizes(
    block.props?.width || (fitWithinMaxHeight ? targetW : undefined),
  );

  const fullscreenSrc =
    meta.originalUrl || candidates[candidates.length - 1]?.url || src || null;

  if (!src) {
    return (
      <figure className={cn('my-3 rounded-lg border bg-muted/30 p-4', className)}>
        <div className="text-sm text-muted-foreground">Image not available</div>
      </figure>
    );
  }

  const wrapperStyle: React.CSSProperties = {
    width: block.align === 'stretch' && !fitWithinMaxHeight ? '100%' : `${targetW}px`,
    maxWidth: '100%',
    ...(shouldCover
      ? { height: `${maxHeight}px` }
      : hasRatioMeta
        ? { aspectRatio: `${meta.width}/${meta.height}` }
        : {}),
  };

  return (
    <figure
      className={cn(
        'my-3 flex w-full',
        {
          'justify-center': block.align === 'center',
          'justify-end': block.align === 'right',
        },
        className,
      )}
    >
      <div
        className={cn(
          block.align === 'stretch' && !fitWithinMaxHeight ? 'w-full' : 'max-w-full',
        )}
      >
        <div
          className={cn(
            'relative overflow-hidden rounded-lg',
            !shouldCover && !hasRatioMeta && 'bg-muted',
            fullscreenSrc && onImageFullscreen && 'cursor-zoom-in',
          )}
          style={wrapperStyle}
          onClick={() => {
            if (fullscreenSrc && onImageFullscreen) {
              onImageFullscreen(fullscreenSrc);
            }
          }}
        >
          {!loaded && (
            <div className="absolute inset-0">
              {meta.blurhash ? (
                <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
          )}

          <img
            src={src}
            srcSet={srcSet}
            sizes={srcSet ? sizes : undefined}
            alt={block.alt ?? ''}
            loading="lazy"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
            className={cn(
              'relative z-1 block w-full transition-opacity duration-300 select-none',
              loaded ? 'opacity-100' : 'opacity-0',
              shouldCover ? 'h-full object-cover object-center' : 'h-auto',
            )}
          />
        </div>

        {block.caption?.length ? (
          <figcaption className="mt-1.5 text-center text-[13px] text-muted-foreground">
            <PostInlineRenderer nodes={block.caption} />
          </figcaption>
        ) : null}
      </div>
    </figure>
  );
}
