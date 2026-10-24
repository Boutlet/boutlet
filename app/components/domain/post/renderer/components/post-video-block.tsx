/* eslint-disable jsx-a11y/media-has-caption -- V1 video blocks do not contain timed caption tracks. */
import { Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Blurhash } from 'react-blurhash';
import { cn } from 'tailwind-variants';

import type { InlineNode, VideoBlock } from '~/common/types/post-blocks-v1.types';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

import type { RenderFilesById } from '../types/post-renderer.types';
import { resolvePostMediaLayout, resolvePostVideo } from '../utils/post-media';
import { PostInlineRenderer } from './post-inline-renderer';

/** Native clips shorter than this replay from the start. YouTube is a separate embed. */
const SHORT_CLIP_LOOP_SECONDS = 60;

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
  const playbackRef = useRef<{ src: string; play: () => void } | null>(null);
  const pendingControlsFocusSrc = useRef<string | null>(null);
  const [manualPlaySrc, setManualPlaySrc] = useState<string | null>(null);
  const [shortClipSrc, setShortClipSrc] = useState<string | null>(null);
  const [controlsState, setControlsState] = useState({ src, revealed: false });
  const [audioState, setAudioState] = useState({ src, interacted: false });
  const [snapshot, setSnapshot] = useState<{
    src: string;
    status: 'loaded' | 'error';
  } | null>(null);
  const loaded = snapshot?.src === src && snapshot.status === 'loaded';
  const failed = snapshot?.src === src && snapshot.status === 'error';
  const needsManualPlay = manualPlaySrc === src;
  const controlsEnabled = block.controls ?? true;
  const automaticPlayback = autoPlayInViewport || !!block.autoplay;
  const controlsVisible =
    controlsEnabled &&
    (!automaticPlayback || (controlsState.src === src && controlsState.revealed));
  const quietPlayback = automaticPlayback && !controlsVisible;
  const initiallyMuted = autoPlayInViewport ? true : (block.muted ?? !!block.autoplay);
  const hasInteracted = audioState.src === src && audioState.interacted;
  // Reset before committing a replacement source, including A -> B -> A.
  // Keep the video mounted so revealing controls preserves its playback position.
  if (controlsState.src !== src) setControlsState({ src, revealed: false });
  if (audioState.src !== src) setAudioState({ src, interacted: false });

  const enableAudioOnFirstInteraction = () => {
    const video = videoRef.current;
    if (!video || hasInteracted) return;
    // Unmute synchronously inside the completed click/tap (also keyboard button
    // activation), before play(): mobile browsers require this user gesture.
    // Consume it once per source so a later native mute choice survives loops,
    // ordinary renders and viewport re-entry. Preserve the user's volume level.
    if (initiallyMuted) video.muted = false;
    setAudioState({ src, interacted: true });
  };

  useEffect(() => {
    const focusSrc = pendingControlsFocusSrc.current;
    pendingControlsFocusSrc.current = null;
    if (focusSrc === src && controlsVisible)
      videoRef.current?.focus({ preventScroll: true });
  }, [src, controlsVisible]);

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
    if (!video || !autoPlayInViewport) return;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = true;
    let visible = false;
    let manuallyPlaying = false;
    let attempt = 0;
    const play = (fromGesture = false) => {
      const currentAttempt = ++attempt;
      if (fromGesture) manuallyPlaying = true;
      void video.play().then(
        () => {
          if (active && currentAttempt === attempt)
            setManualPlaySrc((current) => (current === src ? null : current));
        },
        (error: unknown) => {
          // A pause, replaced source or unmount can reject an older play request.
          if (!active || currentAttempt !== attempt) return;
          if (
            typeof error === 'object' &&
            error !== null &&
            'name' in error &&
            error.name === 'NotAllowedError'
          ) {
            manuallyPlaying = false;
            setManualPlaySrc(src);
          }
        },
      );
    };
    const playback = { src, play: () => play(true) };
    playbackRef.current = playback;
    const updatePlayback = () => {
      if (!active) return;
      if (!visible) {
        ++attempt;
        manuallyPlaying = false;
        video.pause();
        setControlsState((current) =>
          current.src === src && current.revealed ? { src, revealed: false } : current,
        );
      } else if (motionPreference.matches) {
        // A deliberate tap may play even when automatic motion is disabled.
        if (!manuallyPlaying) {
          ++attempt;
          video.pause();
          setManualPlaySrc(src);
        }
      } else if (video.paused) {
        // Loop seeks may emit canplay again. A running clip needs no new play()
        // request, which can wake browser-owned media affordances each cycle.
        play();
      }
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              visible = entry.isIntersecting;
              updatePlayback();
            },
            { threshold: 0.5 },
          );
    observer?.observe(video);
    if (observer) {
      video.addEventListener('canplay', updatePlayback);
      motionPreference.addEventListener('change', updatePlayback);
    }
    const frame = requestAnimationFrame(() => {
      if (active && !manuallyPlaying && (!observer || motionPreference.matches))
        setManualPlaySrc(src);
    });
    return () => {
      active = false;
      ++attempt;
      if (playbackRef.current === playback) playbackRef.current = null;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      video.removeEventListener('canplay', updatePlayback);
      motionPreference.removeEventListener('change', updatePlayback);
      video.pause();
    };
  }, [src, autoPlayInViewport]);

  const rememberShortClip = () => {
    const duration = videoRef.current?.duration;
    const short =
      typeof duration === 'number' &&
      Number.isFinite(duration) &&
      duration > 0 &&
      duration < SHORT_CLIP_LOOP_SECONDS;
    setShortClipSrc((current) => {
      if (short) return src;
      return current === src ? null : current;
    });
  };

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
        controls={controlsVisible}
        data-post-video-quiet={quietPlayback ? '' : undefined}
        controlsList={quietPlayback ? 'nodownload noremoteplayback' : 'nodownload'}
        disablePictureInPicture={quietPlayback}
        disableRemotePlayback={quietPlayback}
        autoPlay={!autoPlayInViewport && !!block.autoplay}
        loop={!!block.loop || shortClipSrc === src}
        onLoadedMetadata={rememberShortClip}
        onDurationChange={rememberShortClip}
        muted={initiallyMuted && !hasInteracted}
        playsInline
        preload="metadata"
        onClick={(event) => {
          event.stopPropagation();
          enableAudioOnFirstInteraction();
        }}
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
      {controlsEnabled &&
        automaticPlayback &&
        !controlsVisible &&
        !failed &&
        (loaded || !!poster) && (
          <Button
            type="button"
            appearance="ghost"
            tone="neutral"
            aria-label={ui('posts.showVideoControls')}
            className="absolute inset-0 h-full w-full rounded-[inherit] border-0 p-0 hover:bg-transparent focus-visible:ring-inset active:translate-y-0 active:scale-100 active:bg-transparent"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              enableAudioOnFirstInteraction();
              pendingControlsFocusSrc.current = event.detail === 0 ? src : null;
              setControlsState({ src, revealed: true });
            }}
          />
        )}
      {needsManualPlay && !failed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Button
            appearance="solid"
            className="pointer-events-auto"
            onClick={(event) => {
              event.stopPropagation();
              enableAudioOnFirstInteraction();
              pendingControlsFocusSrc.current =
                controlsEnabled && event.detail === 0 ? src : null;
              setControlsState({ src, revealed: true });
              // Keep play() directly inside the tap's user-activation scope.
              if (playbackRef.current?.src === src) playbackRef.current.play();
            }}
          >
            <Play aria-hidden="true" className="size-5" />
            {ui('posts.playVideo_66de8')}
          </Button>
        </div>
      )}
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
