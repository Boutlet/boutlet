import { ExternalLinkIcon } from 'lucide-react';
import { cn } from 'tailwind-variants';

import { buildYouTubeEmbedUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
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
      <div className="aspect-video min-h-[200px] w-full overflow-hidden rounded-xl bg-muted">
        <iframe
          className="h-full min-h-[200px] w-full"
          src={buildYouTubeEmbedUrl(video, language)}
          title={title || ui('youtubeEmbed.video')}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
      {sourceLinkPosition === 'below' && <figcaption>{sourceLink}</figcaption>}
    </figure>
  );
}
