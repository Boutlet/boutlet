import { ExternalLinkIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import {
  type InstagramPost,
  parseInstagramPostUrl,
} from '~/common/utils/instagram-post-url';
import { useVirtualItemRetention } from '~/components/data/virtual-masonry';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import type {
  SocialEmbedPreview,
  SocialEmbedPreviewState,
} from '../social-embed/social-embed.types';
import {
  observeSocialEmbedLayout,
  setSocialFrameInteractive,
  type SocialEmbedLayout,
} from '../social-embed/social-embed-layout';
import {
  createInstagramPostWidget,
  loadInstagramWidgets,
} from './instagram-widgets-loader';

export type InstagramPostPreviewState = SocialEmbedPreviewState;
export type InstagramPostEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  lazy?: boolean;
  className?: string;
  /** A collapsed feed preview. Omit to keep the complete interactive widget. */
  preview?: SocialEmbedPreview;
  onPreviewStateChange?: (state: InstagramPostPreviewState) => void;
};

/** Official URL-based Instagram SDK widget shared by post rendering and editing. */
export function InstagramPostEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
  lazy = true,
  className,
  preview,
  onPreviewStateChange,
}: InstagramPostEmbedProps) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [theme] = useTheme();
  const post = parseInstagramPostUrl(url);
  const widgetTheme = theme === Theme.dark ? 'dark' : 'light';
  const label = title || ui('instagramEmbed.post');
  if (!post)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('instagramEmbed.invalidLink')}
      </p>
    );
  // New URL/theme/language owns a new generation; expansion only changes the viewport.
  return (
    <InstagramPostEmbedInstance
      key={`${post.url}:${widgetTheme}:${language}:${lazy}:${label}`}
      post={post}
      widgetTheme={widgetTheme}
      language={language}
      label={label}
      sourceLinkPosition={sourceLinkPosition}
      lazy={lazy}
      className={className}
      preview={preview}
      onPreviewStateChange={onPreviewStateChange}
    />
  );
}

function InstagramPostEmbedInstance({
  post,
  widgetTheme,
  language,
  label,
  sourceLinkPosition,
  lazy,
  className,
  preview,
  onPreviewStateChange,
}: {
  post: InstagramPost;
  widgetTheme: 'light' | 'dark';
  language: string;
  label: string;
  sourceLinkPosition: InstagramPostEmbedProps['sourceLinkPosition'];
  lazy: boolean;
  className?: string;
  preview?: SocialEmbedPreview;
  onPreviewStateChange?: InstagramPostEmbedProps['onPreviewStateChange'];
}) {
  const ui = useUiTranslation();
  const targetRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const observerRef = useRef<ReturnType<typeof observeSocialEmbedLayout> | null>(null);
  const callbackRef = useRef(onPreviewStateChange);
  const [viewerStarted, setViewerStarted] = useState(false);
  useVirtualItemRetention(viewerStarted);
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending');
  const [layout, setLayout] = useState<SocialEmbedLayout>({ previewHeight: 400 });
  const pending = status === 'pending';
  const truncated = Boolean(
    preview &&
    status === 'ready' &&
    layout.naturalHeight &&
    layout.naturalHeight > layout.previewHeight + 1,
  );
  const interactive = !pending && !truncated;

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
      { provider: 'instagram', postId: post.shortcode, language, theme: widgetTheme },
      setLayout,
      window,
      '--instagram-preview-height',
    );
    observerRef.current = observer;
    return () => {
      observer.dispose();
      observerRef.current = null;
    };
  }, [post.shortcode, language, widgetTheme]);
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
    let started = false;
    let visibilityObserver: IntersectionObserver | undefined;
    const start = async () => {
      if (started || controller.signal.aborted) return;
      started = true;
      setViewerStarted(true);
      visibilityObserver?.disconnect();
      try {
        const widgets = await loadInstagramWidgets();
        if (controller.signal.aborted) return;
        const frame = await createInstagramPostWidget(
          widgets,
          post.url,
          mount,
          { title: label },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        frameRef.current = frame;
        observerRef.current?.ready(frame);
        setStatus('ready');
      } catch {
        if (controller.signal.aborted) return;
        mount.remove();
        setStatus('failed');
      }
    };
    if (lazy && typeof IntersectionObserver !== 'undefined') {
      visibilityObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) void start();
        },
        { rootMargin: '800px' },
      );
      visibilityObserver.observe(viewportRef.current ?? root);
    } else void start();
    return () => {
      visibilityObserver?.disconnect();
      controller.abort();
      frameRef.current = null;
      mount.remove();
    };
  }, [post.url, widgetTheme, lazy, label]);

  const sourceLink = (
    <a
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('instagramEmbed.viewOnInstagram')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );
  const maxHeight = preview?.maxHeight;
  const viewportStyle = {
    '--instagram-preview-height':
      maxHeight && Number.isFinite(maxHeight) && maxHeight > 0
        ? `${maxHeight}px`
        : undefined,
    '--instagram-reserved-height': layout.reservedHeight
      ? `${layout.reservedHeight}px`
      : undefined,
    height: preview
      ? 'min(var(--instagram-reserved-height, var(--instagram-preview-height)), var(--instagram-preview-height))'
      : 'var(--instagram-reserved-height, var(--instagram-preview-height))',
  } as CSSProperties;
  return (
    <figure
      data-instagram-post-embed
      data-no-post-open
      data-instagram-preview={preview ? '' : undefined}
      className={cn('mx-auto w-full max-w-[658px] min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div
        ref={viewportRef}
        data-instagram-widget-viewport
        data-instagram-truncated={truncated ? '' : undefined}
        aria-busy={pending}
        className={cn(
          'relative overflow-hidden [--instagram-preview-height:400px] t:[--instagram-preview-height:480px]',
          status === 'failed' && 'hidden',
          truncated &&
            'mask-[linear-gradient(to_bottom,black_calc(100%-64px),transparent)]',
        )}
        style={viewportStyle}
      >
        <div
          ref={targetRef}
          data-instagram-widget-target
          aria-label={label}
          aria-hidden={!interactive || undefined}
          inert={!interactive}
          className={cn(
            'absolute top-0 left-0 w-full [&_iframe]:block [&_iframe]:rounded-xl [&_iframe]:bg-transparent [&_iframe]:scheme-light',
            !interactive && 'pointer-events-none',
          )}
        />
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
      {status === 'failed' && (
        <p role="status" className="text-xs text-muted-foreground">
          {ui('instagramEmbed.unavailable')}
        </p>
      )}
      {(sourceLinkPosition === 'below' ||
        (sourceLinkPosition === 'hidden' && status === 'failed')) && (
        <figcaption>{sourceLink}</figcaption>
      )}
    </figure>
  );
}
