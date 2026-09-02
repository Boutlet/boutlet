/* eslint-disable jsx-a11y/media-has-caption */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Blurhash } from 'react-blurhash';
import { cn } from 'tailwind-variants';

import type { InlineNode, VideoBlock } from '~/common/types/post-blocks-v1.types';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import useRootLoaderData from '~/hooks/use-root-loader-data';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostInlineRenderer } from './post-inline-renderer';

const VIDEO_VARIANT_LABEL = '720p';
const VIDEO_FALLBACK_ASPECT_RATIO = '16/9';

function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}

function resolveVideoSrc(file?: RenderFilesById[string]): string | null {
  return (
    (file?.renderCache as any)?.videoVariants?.[VIDEO_VARIANT_LABEL]?.url ||
    file?.renderCache?.original?.url ||
    file?.publicUrl ||
    null
  );
}

function resolveVideoMeta(file?: RenderFilesById[string]) {
  const variant = (file?.renderCache as any)?.videoVariants?.[VIDEO_VARIANT_LABEL];
  const original = file?.renderCache?.original;
  const preview = file?.renderCache?.preview;
  const poster = file?.renderCache?.thumbnail?.md;

  return {
    width:
      variant?.width ??
      original?.width ??
      preview?.width ??
      poster?.width ??
      file?.width ??
      null,
    height:
      variant?.height ??
      original?.height ??
      preview?.height ??
      poster?.height ??
      file?.height ??
      null,
    blurhash: original?.blurhash ?? file?.blurhash ?? null,
    posterUrl: preview?.url || poster?.url || null,
  };
}

function getTextAlignClass(textAlign?: string) {
  switch (textAlign) {
    case 'center':
      return 'justify-center';
    case 'right':
      return 'justify-end';
    default:
      return undefined;
  }
}

function isVideoReady(video: HTMLVideoElement) {
  return video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
}

export function PostVideoBlock({
  block,
  filesById,
  onRefreshFile,
  maxHeight,
  fitWithinMaxHeight = true,
  autoPlayInViewport = true,
  className,
  captionLocalizedNodes,
  captionPlainText,
}: {
  block: VideoBlock;
  filesById?: RenderFilesById;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  maxHeight?: number;
  fitWithinMaxHeight?: boolean;
  autoPlayInViewport?: boolean;
  className?: string;
  captionLocalizedNodes?: InlineNode[] | null;
  captionPlainText?: string | null;
}) {
  const { t } = useRootLoaderData();
  const file = filesById?.[block.fileId];

  const wrapperRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const isInViewportRef = useRef(false);

  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [showControls, setShowControls] = useState(false);

  const src = useMemo(() => resolveVideoSrc(file), [file]);
  const meta = useMemo(() => resolveVideoMeta(file), [file]);

  const showVideoControls = autoPlayInViewport ? showControls : (block.controls ?? true);

  const revealControls = useCallback(() => {
    if (autoPlayInViewport) {
      setShowControls(true);
    }
  }, [autoPlayInViewport]);

  const handleVideoClick = useCallback(
    (e: React.MouseEvent<HTMLVideoElement>) => {
      e.stopPropagation();
      e.preventDefault();
      revealControls();
    },
    [revealControls],
  );

  useEffect(() => {
    setShowControls(false);
  }, [src]);

  const tryPlay = useCallback(() => {
    if (!autoPlayInViewport || !isInViewportRef.current) return;

    const video = videoRef.current;
    if (!video || !src) return;

    void video.play().catch(() => {
      // 브라우저 autoplay 정책 차단 시 무시 (controls로 수동 재생 가능)
    });
  }, [autoPlayInViewport, src]);

  useEffect(() => {
    if (!autoPlayInViewport || !src) return;

    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInViewportRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          tryPlay();
        } else {
          videoRef.current?.pause();
        }
      },
      {
        root: null,
        threshold: 0.5,
        rootMargin: '0px',
      },
    );

    observer.observe(wrapper);
    return () => {
      isInViewportRef.current = false;
      observer.disconnect();
    };
  }, [autoPlayInViewport, src, tryPlay]);

  const handleVideoReady = useCallback(() => {
    setLoaded(true);
    tryPlay();
  }, [tryPlay]);

  const syncCachedVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isVideoReady(video)) return false;
    handleVideoReady();
    return true;
  }, [handleVideoReady]);

  useLayoutEffect(() => {
    if (!src) {
      setLoaded(false);
      return;
    }
    if (syncCachedVideoReady()) return;
    setLoaded(false);

    const raf = requestAnimationFrame(() => {
      syncCachedVideoReady();
    });
    return () => cancelAnimationFrame(raf);
  }, [src, syncCachedVideoReady]);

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

  const fittedTargetW =
    exceedsMaxHeight && fitWithinMaxHeight && hasRatioMeta
      ? Math.max(1, Math.floor(maxHeight! / ratio!))
      : baseTargetW;

  const targetW = fittedTargetW;
  const shouldCover = exceedsMaxHeight && !fitWithinMaxHeight;

  const containerStyle: React.CSSProperties = {
    width: `${targetW}px`,
    maxWidth: '100%',
  };

  const wrapperStyle: React.CSSProperties = {
    ...(shouldCover
      ? { height: `${maxHeight}px` }
      : hasRatioMeta
        ? { aspectRatio: `${meta.width}/${meta.height}` }
        : { aspectRatio: VIDEO_FALLBACK_ASPECT_RATIO }),
  };

  if (!src) {
    const message = file
      ? t.sideBar.feed.media.videoProcessing
      : t.sideBar.feed.media.videoNotAvailable;

    return (
      <figure
        className={cn(
          'my-3 flex w-full',
          getTextAlignClass(block.props?.textAlign),
          className,
        )}
      >
        <div className="max-w-full min-w-0" style={containerStyle}>
          <div
            className="relative w-full overflow-hidden rounded-lg border bg-muted/30"
            style={wrapperStyle}
          >
            <div className="absolute inset-0">
              {meta.blurhash ? (
                <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
            <div className="absolute inset-0 z-1 flex items-center justify-center p-4">
              <p className="text-center text-sm text-muted-foreground">{message}</p>
            </div>
          </div>
        </div>
      </figure>
    );
  }

  return (
    <figure
      className={cn(
        'my-3 flex w-full',
        getTextAlignClass(block.props?.textAlign),
        className,
      )}
    >
      <div className="max-w-full min-w-0" style={containerStyle}>
        <div
          ref={wrapperRef}
          className={cn(
            'relative w-full overflow-hidden rounded-lg',
            !shouldCover && !hasRatioMeta && 'bg-muted',
          )}
          style={wrapperStyle}
        >
          {!loaded && (
            <div className="absolute inset-0 z-0">
              {meta.blurhash ? (
                <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
          )}

          <video
            ref={videoRef}
            src={src}
            poster={meta.posterUrl ?? undefined}
            controls={showVideoControls}
            autoPlay={!autoPlayInViewport && !!block.autoplay}
            loop={block.loop}
            muted={autoPlayInViewport ? true : (block.muted ?? !!block.autoplay)}
            playsInline
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            preload="metadata"
            onClick={handleVideoClick}
            onMouseEnter={revealControls}
            onEnded={revealControls}
            onLoadedData={handleVideoReady}
            onCanPlay={handleVideoReady}
            onError={async () => {
              if (refreshing) return setLoaded(true);
              if (retryCount >= 1) return setLoaded(true);
              if (!file?.id || !onRefreshFile) return setLoaded(true);
              try {
                setRefreshing(true);
                await onRefreshFile(file.id);
                setRetryCount((prev) => prev + 1);
                setLoaded(false);
              } catch (error) {
                console.error('Failed to refresh signed file url:', error);
                setLoaded(true);
              } finally {
                setRefreshing(false);
              }
            }}
            className={cn(
              'absolute inset-0 z-10 h-full w-full transition-opacity duration-300',
              loaded ? 'opacity-100' : 'opacity-0',
              shouldCover ? 'object-cover object-center' : 'object-contain',
            )}
          />
        </div>

        {block.caption?.length || captionLocalizedNodes || captionPlainText?.trim() ? (
          <figcaption className="mt-1.5 min-w-0 text-center text-[13px] wrap-break-word text-muted-foreground">
            <PostInlineRenderer
              nodes={block.caption}
              localizedNodes={captionLocalizedNodes}
              plainText={captionPlainText}
            />
          </figcaption>
        ) : null}
      </div>
    </figure>
  );
}
