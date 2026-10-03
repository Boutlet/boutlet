import { ChevronDownIcon, ChevronUpIcon, ExternalLinkIcon } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { cn } from 'tailwind-variants';

import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { useVirtualItemRetention } from '~/components/data/virtual-masonry';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';

import { observeWorkspaceVisibility } from './google-workspace-visibility';

export type GoogleWorkspaceEmbedProps = {
  url: string;
  title?: string;
  context?: 'preview' | 'detail' | 'editor';
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  /** Slides and published charts only. Other viewers keep a reserved scrollable height. */
  aspectRatio?: '16:9' | '4:3';
  lazy?: boolean;
  className?: string;
};

/** Official Google viewers. Google owns access checks and content inside each iframe. */
export function GoogleWorkspaceEmbed({
  url,
  title,
  context = 'detail',
  sourceLinkPosition = 'below',
  aspectRatio = '16:9',
  lazy = true,
  className,
}: GoogleWorkspaceEmbedProps) {
  const ui = useUiTranslation();
  const resource = parseGoogleWorkspaceUrl(url);
  if (!resource)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('googleWorkspaceEmbed.invalidLink')}
      </p>
    );
  return (
    <GoogleWorkspaceViewer
      key={resource.embedUrl}
      resource={resource}
      title={title}
      context={context}
      sourceLinkPosition={sourceLinkPosition}
      aspectRatio={aspectRatio}
      lazy={lazy}
      className={className}
    />
  );
}

function GoogleWorkspaceViewer({
  resource,
  title,
  context,
  sourceLinkPosition,
  aspectRatio,
  lazy,
  className,
}: Omit<GoogleWorkspaceEmbedProps, 'url'> & {
  resource: NonNullable<ReturnType<typeof parseGoogleWorkspaceUrl>>;
}) {
  const ui = useUiTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(!lazy);
  useVirtualItemRetention(started);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activated, setActivated] = useState(false);
  const isSlides = resource.service === 'slides';
  const canFullscreen = isSlides || resource.service === 'drive';
  const isCalendar = resource.service === 'calendar';
  const usesRatio = isSlides || resource.kind === 'chart';
  const inactive =
    context === 'preview' && !activated && (resource.service === 'forms' || isCalendar);
  const pending = !loaded && !failed;
  const label =
    title ||
    ui(`googleWorkspaceEmbed.${resource.kind === 'chart' ? 'chart' : resource.service}`);
  const height = expanded
    ? 'max(800px, 85dvh)'
    : context === 'preview'
      ? '400px'
      : '640px';
  const sourceLink = (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('googleWorkspaceEmbed.openOriginal')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || started) return;
    return observeWorkspaceVisibility(viewport, () => setStarted(true), window, lazy);
  }, [lazy, started]);

  return (
    <figure
      data-google-workspace-embed
      data-google-workspace-service={resource.service}
      data-google-workspace-context={context}
      data-no-post-open
      className={cn('@container/workspace min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <div
        ref={viewportRef}
        data-google-workspace-viewport
        data-expanded={expanded || undefined}
        aria-label={label}
        aria-busy={!isCalendar && pending}
        className={cn(
          'relative w-full overflow-hidden rounded-xl border border-border bg-muted',
          isCalendar && '@max-[500px]/workspace:[--workspace-calendar-height:160px]',
        )}
        style={
          (usesRatio
            ? { aspectRatio: aspectRatio === '4:3' ? '4 / 3' : '16 / 9' }
            : {
                height: isCalendar
                  ? `var(--workspace-calendar-height, ${height})`
                  : height,
              }) as CSSProperties
        }
      >
        <div
          inert={inactive || undefined}
          className={cn(
            'absolute inset-0',
            isCalendar && '@max-[500px]/workspace:hidden',
          )}
        >
          {started && (
            <iframe
              src={resource.embedUrl}
              title={label}
              className={cn(
                'h-full w-full border-0 scheme-light',
                pending && 'opacity-0',
                inactive && 'pointer-events-none',
              )}
              loading={lazy ? 'lazy' : 'eager'}
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
              allow={canFullscreen ? 'fullscreen' : undefined}
              allowFullScreen={canFullscreen}
              tabIndex={loaded && !inactive ? 0 : -1}
              aria-hidden={pending || failed || inactive || undefined}
              onLoad={() => {
                // Loading an access-request page also fires this event. It is not a permission check.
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
            className={cn(
              'pointer-events-none absolute inset-0',
              isCalendar && '@max-[500px]/workspace:hidden',
            )}
          />
        )}
        {failed && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
            {ui('googleWorkspaceEmbed.unavailable')}
          </p>
        )}
        {inactive && (
          <div
            className={cn(
              'absolute inset-0 flex items-center justify-center bg-background/45 p-4',
              isCalendar && '@max-[500px]/workspace:hidden',
            )}
          >
            <Button
              type="button"
              appearance="soft"
              tone="neutral"
              onClick={() => {
                setActivated(true);
                setExpanded(true);
              }}
            >
              {ui(
                isCalendar
                  ? 'googleWorkspaceEmbed.activateCalendar'
                  : 'googleWorkspaceEmbed.activateForm',
              )}
            </Button>
          </div>
        )}
        {isCalendar && (
          <div className="absolute inset-0 hidden flex-col items-center justify-center gap-3 p-4 text-center @max-[500px]/workspace:flex">
            <p className="text-sm text-muted-foreground">
              {ui('googleWorkspaceEmbed.compactCalendar')}
            </p>
            {sourceLinkPosition !== 'hidden' && sourceLink}
          </div>
        )}
      </div>
      {(sourceLinkPosition === 'below' || !usesRatio) && (
        <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          {sourceLinkPosition === 'below' && sourceLink}
          {!usesRatio && (
            <Button
              type="button"
              appearance="ghost"
              tone="neutral"
              size="xs"
              className={cn('ml-auto', isCalendar && '@max-[500px]/workspace:hidden')}
              aria-expanded={expanded}
              onClick={() => {
                setActivated(true);
                setExpanded((value) => !value);
              }}
            >
              {expanded ? (
                <ChevronUpIcon aria-hidden="true" />
              ) : (
                <ChevronDownIcon aria-hidden="true" />
              )}
              {ui(
                expanded
                  ? 'googleWorkspaceEmbed.collapse'
                  : 'googleWorkspaceEmbed.expand',
              )}
            </Button>
          )}
        </figcaption>
      )}
    </figure>
  );
}
