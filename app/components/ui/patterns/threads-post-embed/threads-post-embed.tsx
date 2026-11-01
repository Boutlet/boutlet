import { ExternalLinkIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { parseThreadsPostUrl, type ThreadsPost } from '~/common/utils/threads-post-url';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useUiTranslation } from '~/lib/i18n';

import { observeEmbedLoad } from '../iframe-embed/embed-loading';
import { useEmbedRetention } from '../iframe-embed/use-embed-retention';
import type {
  SocialEmbedPreview,
  SocialEmbedPreviewState,
} from '../social-embed/social-embed.types';
import {
  observeSocialEmbedLayout,
  setSocialFrameInteractive,
  type SocialEmbedLayout,
} from '../social-embed/social-embed-layout';
import { createThreadsPostWidget, loadThreadsWidgets } from './threads-widgets-loader';

export type ThreadsPostPreviewState = SocialEmbedPreviewState;
export type ThreadsPostEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  lazy?: boolean;
  className?: string;
  /** A collapsed feed preview. Omit to keep the complete interactive widget. */
  preview?: SocialEmbedPreview;
  onPreviewStateChange?: (state: ThreadsPostPreviewState) => void;
};

/** Official URL-based Threads SDK widget shared by post rendering and editing. */
export function ThreadsPostEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
  lazy = true,
  className,
  preview,
  onPreviewStateChange,
}: ThreadsPostEmbedProps) {
  const ui = useUiTranslation();
  const [theme] = useTheme();
  const post = parseThreadsPostUrl(url);
  const widgetTheme = theme === Theme.dark ? 'dark' : 'light';
  const label = title || ui('threadsEmbed.post');
  if (!post)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('threadsEmbed.invalidLink')}
      </p>
    );
  // Only SDK rendering inputs own a generation; labels and expansion retain the iframe.
  return (
    <ThreadsPostEmbedInstance
      key={`${post.url}:${widgetTheme}`}
      post={post}
      widgetTheme={widgetTheme}
      label={label}
      sourceLinkPosition={sourceLinkPosition}
      lazy={lazy}
      className={className}
      preview={preview}
      onPreviewStateChange={onPreviewStateChange}
    />
  );
}

function ThreadsPostEmbedInstance({
  post,
  widgetTheme,
  label,
  sourceLinkPosition,
  lazy,
  className,
  preview,
  onPreviewStateChange,
}: {
  post: ThreadsPost;
  widgetTheme: 'light' | 'dark';
  label: string;
  sourceLinkPosition: ThreadsPostEmbedProps['sourceLinkPosition'];
  lazy: boolean;
  className?: string;
  preview?: SocialEmbedPreview;
  onPreviewStateChange?: ThreadsPostEmbedProps['onPreviewStateChange'];
}) {
  const ui = useUiTranslation();
  const targetRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const observerRef = useRef<ReturnType<typeof observeSocialEmbedLayout> | null>(null);
  const callbackRef = useRef(onPreviewStateChange);
  const labelRef = useRef(label);
  const lazyRef = useRef(lazy);
  const [attempt, setAttempt] = useState(0);
  const [viewerStarted, setViewerStarted] = useState(false);
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending');
  const [layout, setLayout] = useState<SocialEmbedLayout>({ previewHeight: 400 });
  useEmbedRetention(viewportRef, viewerStarted && status !== 'failed');
  const pending = status === 'pending';
  const truncated = Boolean(
    preview &&
    status === 'ready' &&
    layout.naturalHeight &&
    layout.naturalHeight > layout.previewHeight + 1,
  );
  const interactive = status === 'ready' && !truncated;

  useLayoutEffect(() => {
    labelRef.current = label;
    frameRef.current?.setAttribute('title', label);
  }, [label]);

  useLayoutEffect(() => {
    callbackRef.current = onPreviewStateChange;
  }, [onPreviewStateChange]);
  useEffect(() => {
    // A parent establishes its document scope before passive widget state publication.
    callbackRef.current?.({ pending, truncated });
  }, [pending, truncated, onPreviewStateChange]);
  useLayoutEffect(() => {
    const target = targetRef.current;
    const viewport = viewportRef.current;
    if (!target || !viewport) return;
    const observer = observeSocialEmbedLayout(
      target,
      viewport,
      {
        provider: 'threads',
        postId: post.shortcode,
        language: 'und',
        theme: widgetTheme,
      },
      setLayout,
      window,
      '--threads-preview-height',
    );
    observerRef.current = observer;
    return () => {
      observer.dispose();
      observerRef.current = null;
    };
  }, [post.shortcode, widgetTheme]);
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame) return setSocialFrameInteractive(frame, interactive);
  }, [interactive, status]);
  useEffect(() => {
    observerRef.current?.refresh();
  }, [preview?.maxHeight]);

  useEffect(() => {
    const root = targetRef.current;
    if (!root) return;
    const controller = new AbortController();
    const mount = document.createElement('div');
    mount.className = 'w-full';
    root.replaceChildren(mount);
    const failed = () => {
      if (controller.signal.aborted) return;
      frameRef.current = null;
      mount.replaceChildren();
      setStatus('failed');
    };
    const start = async (signal: AbortSignal) => {
      if (signal.aborted || controller.signal.aborted) return;
      setViewerStarted(true);
      try {
        const widgets = await loadThreadsWidgets();
        if (signal.aborted || controller.signal.aborted) return;
        const frame = await createThreadsPostWidget(
          widgets,
          post.url,
          mount,
          { theme: widgetTheme, title: labelRef.current },
          signal,
        );
        if (signal.aborted || controller.signal.aborted) return;
        frame.setAttribute('title', labelRef.current);
        frameRef.current = frame;
        observerRef.current?.ready(frame);
        setStatus('ready');
      } catch {
        if (signal.aborted || controller.signal.aborted) return;
        failed();
      }
    };
    const stop = observeEmbedLoad(viewportRef.current ?? root, start, window, {
      lazy: lazyRef.current,
      kind: 'social',
      warmup: () => loadThreadsWidgets(),
      onError: failed,
    });
    return () => {
      controller.abort();
      stop();
      frameRef.current = null;
      mount.remove();
    };
  }, [post.url, widgetTheme, attempt]);

  const sourceLink = (
    <a
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('threadsEmbed.viewOnThreads')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );
  const maxHeight = preview?.maxHeight;
  const viewportStyle = {
    '--threads-preview-height':
      maxHeight && Number.isFinite(maxHeight) && maxHeight > 0
        ? `${maxHeight}px`
        : undefined,
    '--threads-reserved-height': layout.reservedHeight
      ? `${layout.reservedHeight}px`
      : undefined,
    height: preview
      ? 'min(var(--threads-reserved-height, var(--threads-preview-height)), var(--threads-preview-height))'
      : 'var(--threads-reserved-height, var(--threads-preview-height))',
  } as CSSProperties;
  return (
    <figure
      data-threads-post-embed
      data-no-post-open
      data-threads-preview={preview ? '' : undefined}
      className={cn('mx-auto w-full max-w-137.5 min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div
        ref={viewportRef}
        data-threads-widget-viewport
        data-threads-truncated={truncated ? '' : undefined}
        aria-busy={pending}
        className={cn(
          'relative overflow-hidden [--threads-preview-height:400px] t:[--threads-preview-height:480px]',
          truncated &&
            'mask-[linear-gradient(to_bottom,black_calc(100%-64px),transparent)]',
        )}
        style={viewportStyle}
      >
        <div
          ref={targetRef}
          data-threads-widget-target
          aria-label={label}
          aria-hidden={!interactive || undefined}
          inert={!interactive}
          className={cn(
            'absolute top-0 left-0 w-full [&_iframe]:block [&_iframe]:rounded-xl [&_iframe]:bg-transparent [&_iframe]:scheme-light',
            !interactive && 'pointer-events-none',
          )}
        />
        {status === 'failed' && (
          <div
            role="status"
            data-threads-widget-fallback
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-neutral-soft p-4 text-center"
          >
            <p className="text-sm text-muted-foreground">
              {ui('threadsEmbed.unavailable')}
            </p>
            <Button
              appearance="outline"
              size="sm"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setViewerStarted(false);
                setStatus('pending');
                setAttempt((value) => value + 1);
              }}
            >
              {ui('posts.tryAgain_0c767')}
            </Button>
          </div>
        )}
        {pending && (
          <Skeleton
            motion="pulse"
            className="pointer-events-none absolute inset-0 z-10 rounded-xl"
          />
        )}
        {truncated && preview?.onExpand && (
          <Button
            appearance="ghost"
            aria-label={ui('posts.readMore_5eec8')}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              preview.onExpand?.();
            }}
            className="absolute inset-0 z-10 h-full w-full rounded-xl bg-transparent hover:bg-transparent focus-visible:ring-inset active:translate-y-0 active:scale-100 active:bg-transparent"
          >
            <span className="sr-only">{ui('posts.readMore_5eec8')}</span>
          </Button>
        )}
      </div>
      {(sourceLinkPosition === 'below' ||
        (sourceLinkPosition === 'hidden' && status === 'failed')) && (
        <figcaption>{sourceLink}</figcaption>
      )}
    </figure>
  );
}
