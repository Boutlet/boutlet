import { cn } from 'tailwind-variants';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';
import { buildXPostUrl, parseXPostUrl } from '~/common/utils/x-post-url';
import { buildYouTubeWatchUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
import { XPostEmbed, type XPostEmbedProps } from '~/components/ui/patterns/x-post-embed';
import { YouTubeEmbed } from '~/components/ui/patterns/youtube-embed';
import { useUiTranslation } from '~/lib/i18n';

import { getPostLinkHref } from '../utils/post-link-url';
import { PostSanitizedHtml } from './post-sanitized-html';

export function PostEmbedBlock({
  block,
  className,
  xPreview,
  onXPreviewStateChange,
}: {
  block: EmbedBlock;
  className?: string;
  xPreview?: XPostEmbedProps['preview'];
  onXPreviewStateChange?: XPostEmbedProps['onPreviewStateChange'];
}) {
  const ui = useUiTranslation();
  if (block.provider === 'youtube') {
    const url =
      block.url ||
      (block.videoId && buildYouTubeWatchUrl(block.videoId, block.startSeconds));
    if (url && parseYouTubeUrl(url)) {
      return (
        <YouTubeEmbed url={url} title={block.title} className={cn('my-4', className)} />
      );
    }
    // YouTube HTML is never trusted as a player source, including legacy payloads.
    const href = block.url && getPostLinkHref(block.url);
    if (href)
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'my-4 inline-block text-brand-text underline underline-offset-2',
            className,
          )}
        >
          {block.title || block.url}
        </a>
      );
    return (
      <p className={cn('my-4 text-sm text-muted-foreground', className)}>
        {ui('youtubeEmbed.invalidLink')}
      </p>
    );
  }
  if (block.provider === 'x') {
    const url = block.url ?? (block.statusId && buildXPostUrl(block.statusId));
    if (url && parseXPostUrl(url))
      return (
        <XPostEmbed
          url={url}
          title={block.title}
          className={cn('my-4', className)}
          preview={xPreview}
          onPreviewStateChange={onXPreviewStateChange}
        />
      );
    const href = block.url && getPostLinkHref(block.url);
    if (href)
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-no-post-open
          className={cn(
            'my-4 inline-block text-brand-text underline underline-offset-2',
            className,
          )}
        >
          {block.title || block.url}
        </a>
      );
    return (
      <p className={cn('my-4 text-sm text-muted-foreground', className)}>
        {ui('xEmbed.invalidLink')}
      </p>
    );
  }
  if (block.html)
    return (
      <PostSanitizedHtml
        html={block.html}
        className={cn('my-4 text-foreground', className)}
      />
    );

  const href = block.url && getPostLinkHref(block.url);
  if (href)
    return (
      <a
        className={cn(
          'my-4 inline-block text-brand-text underline underline-offset-2',
          className,
        )}
        href={href}
        target="_blank"
        rel="noreferrer noopener"
      >
        {block.title || block.url}
      </a>
    );
  return (
    <p className={cn('my-4 text-sm text-muted-foreground', className)}>
      {ui('posts.weCouldnTLoadTheEmbeddedContent_5b53f')}
    </p>
  );
}
