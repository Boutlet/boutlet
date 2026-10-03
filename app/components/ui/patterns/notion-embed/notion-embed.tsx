import { ChevronDownIcon, ChevronUpIcon, ExternalLinkIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { parseNotionUrl } from '~/common/utils/notion-url';
import { useVirtualItemRetention } from '~/components/data/virtual-masonry';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

import { observeIframeVisibility } from '../iframe-embed/observe-iframe-visibility';

export type NotionEmbedProps = {
  url: string;
  title?: string;
  context?: 'preview' | 'detail' | 'editor';
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  lazy?: boolean;
  /** Minimum native document width. Use 0 to follow the container without horizontal scrolling. */
  minDocumentWidth?: number;
  className?: string;
};

/** Recognized published-site addresses use the official viewer; Notion controls access. */
export function NotionEmbed({
  url,
  title,
  context = 'detail',
  sourceLinkPosition = 'below',
  lazy = true,
  minDocumentWidth = 640,
  className,
}: NotionEmbedProps) {
  const ui = useUiTranslation();
  const resource = parseNotionUrl(url);
  if (!resource)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('notionEmbed.invalidLink')}
      </p>
    );
  return (
    <NotionViewer
      key={resource.embedUrl}
      resource={resource}
      title={title}
      context={context}
      sourceLinkPosition={sourceLinkPosition}
      lazy={lazy}
      minDocumentWidth={minDocumentWidth}
      className={className}
    />
  );
}

function NotionViewer({
  resource,
  title,
  context,
  sourceLinkPosition,
  lazy,
  minDocumentWidth,
  className,
}: Omit<NotionEmbedProps, 'url'> & {
  resource: NonNullable<ReturnType<typeof parseNotionUrl>>;
}) {
  const ui = useUiTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewportId = useId();
  const [started, setStarted] = useState(!lazy);
  useVirtualItemRetention(started);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const pending = !loaded && !failed;
  const minimumWidth =
    typeof minDocumentWidth === 'number' &&
    Number.isFinite(minDocumentWidth) &&
    minDocumentWidth >= 0
      ? minDocumentWidth
      : 640;
  const label = title || ui('notionEmbed.document');
  const sourceLink = (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('notionEmbed.openOriginal')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || started) return;
    return observeIframeVisibility(viewport, () => setStarted(true), window, lazy);
  }, [lazy, started]);

  return (
    <figure
      data-notion-embed
      data-notion-context={context}
      data-no-post-open
      className={cn('min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div
        id={viewportId}
        ref={viewportRef}
        data-notion-viewport
        data-expanded={expanded || undefined}
        aria-label={label}
        aria-busy={pending}
        className="relative w-full overflow-hidden rounded-xl border border-border bg-muted"
        style={{
          height: expanded ? 'max(800px, 85dvh)' : context === 'preview' ? 400 : 640,
        }}
      >
        <div
          data-notion-scroll-viewport
          role="region"
          aria-label={label}
          // The cross-origin document cannot provide keyboard scrolling for this outer viewport.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="flex h-full w-full min-w-0 overflow-x-auto overflow-y-hidden focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
        >
          {started && (
            <iframe
              src={resource.embedUrl}
              title={label}
              className={cn(
                'block min-h-0 w-full shrink-0 self-stretch border-0',
                pending && 'opacity-0',
              )}
              style={{ minWidth: minimumWidth }}
              loading={lazy ? 'lazy' : 'eager'}
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
              allow="fullscreen"
              allowFullScreen
              tabIndex={pending || failed ? -1 : undefined}
              aria-hidden={pending || failed || undefined}
              onLoad={() => {
                // Permission/error screens also fire load; Notion remains responsible for access checks.
                setLoaded(true);
                setFailed(false);
              }}
              onError={() => setFailed(true)}
            />
          )}
        </div>
        {pending && (
          <Skeleton
            motion="pulse"
            radius="none"
            className="pointer-events-none absolute inset-0"
          />
        )}
        {failed && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {ui('notionEmbed.unavailable')}
          </p>
        )}
      </div>
      <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        {sourceLinkPosition === 'below' && sourceLink}
        <Button
          type="button"
          appearance="ghost"
          tone="neutral"
          size="xs"
          className="ml-auto"
          aria-expanded={expanded}
          aria-controls={viewportId}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? (
            <ChevronUpIcon aria-hidden="true" />
          ) : (
            <ChevronDownIcon aria-hidden="true" />
          )}
          {ui(expanded ? 'notionEmbed.collapse' : 'notionEmbed.expand')}
        </Button>
      </figcaption>
    </figure>
  );
}
