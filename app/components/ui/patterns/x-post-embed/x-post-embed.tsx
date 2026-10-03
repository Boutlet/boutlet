import { ExternalLinkIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { parseXPostUrl, type XPost } from '~/common/utils/x-post-url';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { Theme, useTheme } from '~/hooks/use-theme';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import { createXPostWidget, loadXWidgets } from './x-widgets-loader';

export type XPostEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  hideConversation?: boolean;
  lazy?: boolean;
  className?: string;
};

/** Official X widget shared by the editor and post renderer. */
export function XPostEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
  hideConversation = true,
  lazy = true,
  className,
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
  // A new React instance owns each generation, even when returning to an earlier URL/theme.
  const key = `${post.statusId}:${widgetTheme}:${language}:${hideConversation}:${lazy}:${label}`;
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
}: {
  post: XPost;
  widgetTheme: 'light' | 'dark';
  language: string;
  label: string;
  sourceLinkPosition: XPostEmbedProps['sourceLinkPosition'];
  hideConversation: boolean;
  lazy: boolean;
  className?: string;
}) {
  const ui = useUiTranslation();
  const statusId = post.statusId;
  const targetRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending');

  useEffect(() => {
    const root = targetRef.current;
    if (!root || !statusId) return;
    const controller = new AbortController();
    const mount = document.createElement('div');
    mount.className = 'w-full';
    root.replaceChildren(mount);
    let started = false;
    let observer: IntersectionObserver | undefined;
    const start = async () => {
      if (started || controller.signal.aborted) return;
      started = true;
      observer?.disconnect();
      try {
        const widgets = await loadXWidgets();
        if (controller.signal.aborted) return;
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
          controller.signal,
        );
        if (controller.signal.aborted) return;
        const iframe =
          element.tagName === 'IFRAME' ? element : element.querySelector('iframe');
        if (iframe) iframe.setAttribute('title', label);
        setStatus('ready');
      } catch {
        if (controller.signal.aborted) return;
        mount.remove();
        setStatus('failed');
      }
    };
    if (lazy && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) void start();
        },
        { rootMargin: '300px' },
      );
      observer.observe(root);
    } else void start();
    return () => {
      observer?.disconnect();
      controller.abort();
      mount.remove();
    };
  }, [statusId, widgetTheme, language, hideConversation, lazy, label]);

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
  return (
    <figure
      data-x-post-embed
      data-no-post-open
      className={cn('mx-auto w-full max-w-137.5 min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div className={cn('relative', status === 'failed' && 'hidden')}>
        <div
          ref={targetRef}
          data-x-widget-target
          aria-label={label}
          aria-busy={status === 'pending'}
          className={cn(
            'w-full',
            // X sets the card theme itself; match its light iframe canvas to preserve transparent corners.
            '[&_iframe]:block [&_iframe]:rounded-xl [&_iframe]:bg-transparent [&_iframe]:scheme-light',
            status === 'pending' && 'min-h-60',
          )}
        />
        {status === 'pending' && (
          <Skeleton
            motion="pulse"
            className="pointer-events-none absolute inset-0 z-10 rounded-xl"
          />
        )}
      </div>
      {status === 'failed' && (
        <p role="status" className="text-xs text-muted-foreground">
          {ui('xEmbed.unavailable')}
        </p>
      )}
      {(sourceLinkPosition === 'below' ||
        (sourceLinkPosition === 'hidden' && status === 'failed')) && (
        <figcaption>{sourceLink}</figcaption>
      )}
    </figure>
  );
}
