import { cn } from 'tailwind-variants';

import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { parseYouTubeUrl } from '~/common/utils/youtube-url';
import { XPostEmbed, type XPostEmbedProps } from '~/components/ui/patterns/x-post-embed';
import { YouTubeEmbed } from '~/components/ui/patterns/youtube-embed';

import { LinkPreviewCard } from './link-preview/link-preview-card';

export function PostLinkPreviewBlock({
  block,
  className,
  xPreview,
  onXPreviewStateChange,
  imageMaxHeight,
}: {
  block: LinkPreviewBlock;
  className?: string;
  xPreview?: XPostEmbedProps['preview'];
  onXPreviewStateChange?: XPostEmbedProps['onPreviewStateChange'];
  imageMaxHeight?: number;
}) {
  if (parseYouTubeUrl(block.url)) {
    return (
      <YouTubeEmbed
        url={block.url}
        title={block.title}
        className={cn('my-4', className)}
      />
    );
  }
  if (parseXPostUrl(block.url))
    return (
      <XPostEmbed
        url={block.url}
        title={block.title}
        className={cn('my-4', className)}
        preview={xPreview}
        onPreviewStateChange={onXPreviewStateChange}
      />
    );
  return (
    <div className={cn('my-4', className)}>
      <LinkPreviewCard
        imageMaxHeight={imageMaxHeight}
        data={{
          url: block.url,
          title: block.title,
          description: block.description,
          siteName: block.siteName,
          faviconUrl: block.faviconUrl,
          image: block.image,
          status: block.status ?? 'success',
        }}
      />
    </div>
  );
}
