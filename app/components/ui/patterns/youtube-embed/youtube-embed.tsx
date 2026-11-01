import { ExternalLinkIcon } from 'lucide-react';
import { useRef } from 'react';
import { cn } from 'tailwind-variants';

import { buildYouTubeEmbedUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
import { Button } from '~/components/ui/primitives/button';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

import { useEmbedRetention } from '../iframe-embed/use-embed-retention';
import { useIframeLoad } from '../iframe-embed/use-iframe-load';

export type YouTubeEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  lazy?: boolean;
  className?: string;
};

/** Official player shared by the post editor and renderer. */
export function YouTubeEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
  lazy = true,
  className,
}: YouTubeEmbedProps) {
  const ui = useUiTranslation();
  const language = useUiLanguage();
  const video = parseYouTubeUrl(url);
  if (!video)
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        {ui('youtubeEmbed.invalidLink')}
      </p>
    );
  const embedUrl = buildYouTubeEmbedUrl(video, language);
  const sourceLink = (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {ui('youtubeEmbed.watchOnYouTube')}
      <ExternalLinkIcon aria-hidden="true" className="size-3" />
    </a>
  );
  return (
    <figure
      data-youtube-embed
      data-no-post-open
      className={cn('min-w-0 space-y-2', className)}
    >
      {sourceLinkPosition === 'above' && <figcaption>{sourceLink}</figcaption>}
      <YouTubePlayer
        key={embedUrl}
        src={embedUrl}
        title={title || ui('youtubeEmbed.video')}
        lazy={lazy}
      />
      {sourceLinkPosition === 'below' && <figcaption>{sourceLink}</figcaption>}
    </figure>
  );
}

function YouTubePlayer({
  src,
  title,
  lazy,
}: {
  src: string;
  title: string;
  lazy: boolean;
}) {
  const ui = useUiTranslation();
  const viewportRef = useRef<HTMLDivElement>(null);
  const { started, loaded, failed, generation, onLoad, onError, retry } = useIframeLoad(
    viewportRef,
    { lazy, src },
  );
  useEmbedRetention(viewportRef, started && !failed);

  return (
    <div
      ref={viewportRef}
      aria-label={title}
      aria-busy={!loaded && !failed}
      className="relative aspect-video min-h-50 w-full overflow-hidden rounded-xl bg-muted"
    >
      {started && (
        <iframe
          key={generation}
          className={cn('h-full min-h-50 w-full', !loaded && 'opacity-0')}
          src={src}
          title={title}
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          onLoad={onLoad}
          onError={onError}
        />
      )}
      {!loaded && !failed && (
        <Skeleton
          motion="pulse"
          className="pointer-events-none absolute inset-0"
          radius="none"
        />
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
          <p>{ui('shared.errorTitle')}</p>
          <Button
            type="button"
            appearance="soft"
            tone="neutral"
            size="sm"
            onClick={retry}
          >
            {ui('markets.retry')}
          </Button>
        </div>
      )}
    </div>
  );
}
