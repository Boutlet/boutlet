import { ExternalLinkIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from 'tailwind-variants';

import { buildYouTubeEmbedUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
import { useVirtualItemRetention } from '~/components/data/virtual-masonry';
import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiLanguage, useUiTranslation } from '~/lib/i18n';

export type YouTubeEmbedProps = {
  url: string;
  title?: string;
  sourceLinkPosition?: 'above' | 'below' | 'hidden';
  className?: string;
};

/** Official player shared by the post editor and renderer. */
export function YouTubeEmbed({
  url,
  title,
  sourceLinkPosition = 'below',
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
      />
      {sourceLinkPosition === 'below' && <figcaption>{sourceLink}</figcaption>}
    </figure>
  );
}

function YouTubePlayer({ src, title }: { src: string; title: string }) {
  const [loaded, setLoaded] = useState(false);
  useVirtualItemRetention(true);

  return (
    <div
      aria-busy={!loaded}
      className="relative aspect-video min-h-50 w-full overflow-hidden rounded-xl bg-muted"
    >
      <iframe
        className={cn('h-full min-h-50 w-full', !loaded && 'opacity-0')}
        src={src}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        onLoad={() => setLoaded(true)}
      />
      {!loaded && (
        <Skeleton
          motion="pulse"
          className="pointer-events-none absolute inset-0"
          radius="none"
        />
      )}
    </div>
  );
}
