import { ExternalLinkIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { parseXPostUrl, type XPost } from '~/common/utils/x-post-url';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import { observeEmbedLoad } from '../iframe-embed/embed-loading';
import { useEmbedRetention } from '../iframe-embed/use-embed-retention';
import {
  observeXPostLayout,
  setXFrameInteractive,
  type XPostLayout,
} from './x-post-layout';
import { createXPostWidget, loadXWidgets } from './x-widgets-loader';

export type XPostPreviewState = { pending: boolean; truncated: boolean };
export type XPostEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  hideConversation?: boolean;
  lazy?: boolean;
  className?: string;
  /** A collapsed feed preview. Omitting this shows the complete interactive widget. */
  preview?: { maxHeight?: number; onExpand?: () => void };
  onPreviewStateChange?: (state: XPostPreviewState) => void;
};

/** Official X widget shared by the editor and post renderer. */
export function XPostEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
  hideConversation = true,
  lazy = true,
  className,
  preview,
  onPreviewStateChange,
}: XPostEmbedProps) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const [theme] = useTheme();
  const post = parseXPostUrl(url);
  const widgetTheme = theme === Theme.dark ? 'dark' : 'light';
  const label = title || ui('xEmbed.post');
  if (!post)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('xEmbed.invalidLink')}
      </p>
    );
  // Preview state/callbacks never change the generation: expanding retains the iframe.
  const key = `${post.statusId}:${widgetTheme}:${language}:${hideConversation}`;
  return (
    <XPostEmbedInstance
      key={key}
      post={post}
      widgetTheme={widgetTheme}
      language={language}
      label={label}
      sourceLinkPosition={sourceLinkPosition}
      hideConversation={hideConversation}
      lazy={lazy}
      className={className}
      preview={preview}
      onPreviewStateChange={onPreviewStateChange}
    />
  );
}

function XPostEmbedInstance({
  post,
  widgetTheme,
  language,
  label,
  sourceLinkPosition,
  hideConversation,
  lazy,
  className,
  preview,
  onPreviewStateChange,
}: {
  post: XPost;
  widgetTheme: 'light' | 'dark';
  language: string;
  label: string;
  sourceLinkPosition: XPostEmbedProps['sourceLinkPosition'];
  hideConversation: boolean;
  lazy: boolean;
  className?: string;
  preview?: XPostEmbedProps['preview'];
  onPreviewStateChange?: XPostEmbedProps['onPreviewStateChange'];
}) {
  const ui = useUiTranslation();
  const statusId = post.statusId;
  const targetRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const layoutObserverRef = useRef<ReturnType<typeof observeXPostLayout> | null>(null);
  const previewCallbackRef = useRef(onPreviewStateChange);
  const labelRef = useRef(label);
  const lazyRef = useRef(lazy);
  const [attempt, setAttempt] = useState(0);
  const [viewerStarted, setViewerStarted] = useState(false);
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending');
  const [layout, setLayout] = useState<XPostLayout>({ previewHeight: 400 });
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
    iframeRef.current?.setAttribute('title', label);
  }, [label]);

  useLayoutEffect(() => {
    previewCallbackRef.current = onPreviewStateChange;
  }, [onPreviewStateChange]);
  useEffect(() => {
    // The parent establishes its visible-block scope in a layout effect first.
    // Publish again to a new scope even when the retained iframe state is unchanged.
    previewCallbackRef.current?.({ pending, truncated });
  }, [pending, truncated, onPreviewStateChange]);
  useLayoutEffect(() => {
    const target = targetRef.current;
    const viewport = viewportRef.current;
    if (!target || !viewport) return;
    const observer = observeXPostLayout(
      target,
      viewport,
      {
        statusId,
        language,
        theme: widgetTheme,
        conversation: hideConversation ? 'none' : 'all',
      },
      setLayout,
    );
    layoutObserverRef.current = observer;
    return () => {
      observer.dispose();
      layoutObserverRef.current = null;
    };
  }, [statusId, language, widgetTheme, hideConversation]);
  useLayoutEffect(() => {
    const frame = iframeRef.current;
    if (frame) return setXFrameInteractive(frame, interactive);
  }, [interactive, status]);
  useEffect(() => {
    layoutObserverRef.current?.refresh();
  }, [preview?.maxHeight]);

  useEffect(() => {
    const root = targetRef.current;
    if (!root || !statusId) return;
    const controller = new AbortController();
    const mount = document.createElement('div');
    mount.className = 'w-full';
    root.replaceChildren(mount);
    const failed = () => {
      if (controller.signal.aborted) return;
      iframeRef.current = null;
      mount.replaceChildren();
      setStatus('failed');
    };
    const start = async (signal: AbortSignal) => {
      if (signal.aborted || controller.signal.aborted) return;
      setViewerStarted(true);
      try {
        const widgets = await loadXWidgets();
        if (signal.aborted || controller.signal.aborted) return;
        const element = await createXPostWidget(
          widgets,
          statusId,
          mount,
          {
            theme: widgetTheme,
            lang: language,
            conversation: hideConversation ? 'none' : 'all',
            dnt: true,
            align: 'center',
          },
          signal,
        );
        if (signal.aborted || controller.signal.aborted) return;
        const iframe =
          element.tagName === 'IFRAME'
            ? (element as HTMLIFrameElement)
            : element.querySelector<HTMLIFrameElement>('iframe');
        iframe?.setAttribute('title', labelRef.current);
        iframeRef.current = iframe;
        layoutObserverRef.current?.ready(element);
        setStatus('ready');
      } catch {
        if (signal.aborted || controller.signal.aborted) return;
        failed();
      }
    };
    const stop = observeEmbedLoad(viewportRef.current ?? root, start, window, {
      lazy: lazyRef.current,
      kind: 'social',
      warmup: () => loadXWidgets(),
      onError: failed,
    });
    return () => {
      controller.abort();
      stop();
      iframeRef.current = null;
      mount.remove();
    };
  }, [statusId, widgetTheme, language, hideConversation, attempt]);

  const sourceLink = (
    <a
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('xEmbed.viewOnX')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );
  const maxHeight = preview?.maxHeight;
  const viewportStyle = {
    '--x-preview-height':
      maxHeight && Number.isFinite(maxHeight) && maxHeight > 0
        ? `${maxHeight}px`
        : undefined,
    '--x-reserved-height': layout.reservedHeight
      ? `${layout.reservedHeight}px`
      : undefined,
    height: preview
      ? 'min(var(--x-reserved-height, var(--x-preview-height)), var(--x-preview-height))'
      : 'var(--x-reserved-height, var(--x-preview-height))',
  } as CSSProperties;
  return (
    <figure
      data-x-post-embed
      data-no-post-open
      data-x-preview={preview ? '' : undefined}
      className={cn('mx-auto w-full max-w-137.5 min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div
        ref={viewportRef}
        data-x-widget-viewport
        data-x-truncated={truncated ? '' : undefined}
        aria-busy={pending}
        className={cn(
          'relative overflow-hidden [--x-preview-height:400px] t:[--x-preview-height:480px]',
          truncated &&
            'mask-[linear-gradient(to_bottom,black_calc(100%-64px),transparent)]',
        )}
        style={viewportStyle}
      >
        <div
          ref={targetRef}
          data-x-widget-target
          aria-label={label}
          aria-hidden={!interactive || undefined}
          inert={!interactive}
          className={cn(
            'absolute top-0 left-0 w-full',
            // X owns its internal card theme; its light iframe canvas preserves transparent corners.
            '[&_iframe]:block [&_iframe]:rounded-xl [&_iframe]:bg-transparent [&_iframe]:scheme-light',
            !interactive && 'pointer-events-none',
          )}
        />
        {status === 'failed' && (
          <div
            role="status"
            data-x-widget-fallback
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-neutral-soft p-4 text-center"
          >
            <p className="text-sm text-muted-foreground">{ui('xEmbed.unavailable')}</p>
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
            onClick={preview.onExpand}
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
