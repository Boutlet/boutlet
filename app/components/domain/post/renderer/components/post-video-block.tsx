/* eslint-disable jsx-a11y/media-has-caption -- V1 video blocks do not contain timed caption tracks. */
import { useEffect, useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { cn } from 'tailwind-variants';

import type { InlineNode, VideoBlock } from '~/common/types/post-blocks-v1.types';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

import type { RenderFilesById } from '../types/post-renderer.types';
import { resolvePostMediaLayout, resolvePostVideo } from '../utils/post-media';
import { PostInlineRenderer } from './post-inline-renderer';

type PostVideoBlockProps = {
  block: VideoBlock;
  filesById?: RenderFilesById;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  maxHeight?: number;
  fitWithinMaxHeight?: boolean;
  autoPlayInViewport?: boolean;
  className?: string;
  captionLocalizedNodes?: InlineNode[] | null;
  captionPlainText?: string | null;
  userPostsType?: 'link' | 'none';
};

function PostVideoAsset({
  src,
  poster,
  blurhash,
  cover,
  block,
  onRefreshFile,
  autoPlayInViewport,
}: Pick<PostVideoBlockProps, 'block' | 'onRefreshFile'> & {
  src: string;
  poster?: string;
  blurhash?: string | null;
  cover: boolean;
  autoPlayInViewport: boolean;
}) {
  const ui = useUiTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const refreshAttempted = useRef(false);
  const refreshing = useRef(false);
  const mounted = useRef(false);
  const [snapshot, setSnapshot] = useState<{
    src: string;
    status: 'loaded' | 'error';
  } | null>(null);
  const loaded = snapshot?.src === src && snapshot.status === 'loaded';
  const failed = snapshot?.src === src && snapshot.status === 'error';

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const frame = requestAnimationFrame(() => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA)
        setSnapshot({ src, status: 'loaded' });
    });
    return () => cancelAnimationFrame(frame);
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !autoPlayInViewport || typeof IntersectionObserver === 'undefined')
      return;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    const updatePlayback = () => {
      if (visible && !motionPreference.matches) void video.play().catch(() => {});
      else video.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        updatePlayback();
      },
      { threshold: 0.5 },
    );
    observer.observe(video);
    video.addEventListener('canplay', updatePlayback);
    motionPreference.addEventListener('change', updatePlayback);
    return () => {
      observer.disconnect();
      video.removeEventListener('canplay', updatePlayback);
      motionPreference.removeEventListener('change', updatePlayback);
      video.pause();
    };
  }, [src, autoPlayInViewport]);

  const handleError = async () => {
    if (refreshing.current) return;
    if (!onRefreshFile || refreshAttempted.current) {
      setSnapshot({ src, status: 'error' });
      return;
    }
    refreshAttempted.current = true;
    refreshing.current = true;
    try {
      await onRefreshFile(block.fileId);
      requestAnimationFrame(() => {
        if (mounted.current) videoRef.current?.load();
      });
    } catch {
      if (mounted.current) setSnapshot({ src, status: 'error' });
    } finally {
      refreshing.current = false;
    }
  };

  return (
    <>
      {!loaded && !failed && (
        <div aria-hidden="true" className="absolute inset-0">
          {blurhash ? (
            <Blurhash hash={blurhash} width="100%" height="100%" punch={1} />
          ) : (
            <Skeleton className="h-full w-full" />
          )}
        </div>
      )}
      <video
        key={src}
        ref={videoRef}
        src={src}
        poster={poster}
        aria-label={ui('posts.postVideo_b3587')}
        aria-busy={(!loaded && !failed) || undefined}
        controls={block.controls ?? true}
        controlsList="nodownload"
        autoPlay={!autoPlayInViewport && !!block.autoplay}
        loop={block.loop}
        muted={autoPlayInViewport ? true : (block.muted ?? !!block.autoplay)}
        playsInline
        preload="metadata"
        onClick={(event) => event.stopPropagation()}
        onLoadedData={() => setSnapshot({ src, status: 'loaded' })}
        onCanPlay={() => setSnapshot({ src, status: 'loaded' })}
        onError={() => {
          void handleError();
        }}
        className={cn(
          'absolute inset-0 h-full w-full transition-opacity duration-300 motion-reduce:transition-none',
          loaded || !!poster ? 'opacity-100' : 'opacity-0',
          cover ? 'object-cover' : 'object-contain',
        )}
      />
      {failed && (
        <div
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-muted p-4 text-center text-sm text-muted-foreground"
        >
          {ui('posts.weCouldnTLoadTheVideo_22b5e')}
        </div>
      )}
    </>
  );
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
  userPostsType = 'link',
}: PostVideoBlockProps) {
  const ui = useUiTranslation();
  const file = filesById?.[block.fileId];
  const meta = resolvePostVideo(file);
  const layout = resolvePostMediaLayout({
    ...meta,
    requestedWidth: block.props?.width,
    maxHeight,
    fitWithinMaxHeight,
    fallbackAspectRatio: '16/9',
  });
  const hasCaption = !!(
    block.caption?.length ||
    captionLocalizedNodes ||
    captionPlainText?.trim()
  );

  return (
    <figure
      data-post-media="video"
      className={cn(
        'my-3 flex w-full flex-col',
        block.props?.textAlign === 'center' && 'items-center',
        block.props?.textAlign === 'right' && 'items-end',
        className,
      )}
    >
      <div
        className="relative min-w-0 overflow-hidden rounded-xl bg-muted"
        style={{ ...layout.containerStyle, ...layout.frameStyle }}
      >
        {meta.src ? (
          <PostVideoAsset
            key={block.fileId}
            src={meta.src}
            poster={meta.posterUrl}
            blurhash={meta.blurhash}
            cover={layout.cover}
            block={block}
            onRefreshFile={onRefreshFile}
            autoPlayInViewport={autoPlayInViewport}
          />
        ) : (
          <>
            {file && (
              <div aria-hidden="true" className="absolute inset-0">
                {meta.blurhash ? (
                  <Blurhash hash={meta.blurhash} width="100%" height="100%" punch={1} />
                ) : (
                  <Skeleton className="h-full w-full" />
                )}
              </div>
            )}
            <div
              role="status"
              aria-busy={!!file || undefined}
              className="absolute inset-0 flex items-center justify-center border border-border bg-muted/80 p-4 text-center text-sm text-muted-foreground"
            >
              {file
                ? ui('posts.processingVideo_458b1')
                : ui('posts.weCouldnTLoadTheVideo_22b5e')}
            </div>
          </>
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
