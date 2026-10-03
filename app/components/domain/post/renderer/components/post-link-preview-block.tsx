import { cn } from 'tailwind-variants';

import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { parseYouTubeUrl } from '~/common/utils/youtube-url';
import type {
  SocialEmbedPreview,
  SocialEmbedPreviewState,
} from '~/components/ui/patterns/social-embed/social-embed.types';
import { ThreadsPostEmbed } from '~/components/ui/patterns/threads-post-embed';
import { XPostEmbed } from '~/components/ui/patterns/x-post-embed';
import { YouTubeEmbed } from '~/components/ui/patterns/youtube-embed';

import { LinkPreviewCard } from './link-preview/link-preview-card';

export function PostLinkPreviewBlock({
  block,
  className,
  socialPreview,
  onSocialPreviewStateChange,
  imageMaxHeight,
}: {
  block: LinkPreviewBlock;
  className?: string;
  socialPreview?: SocialEmbedPreview;
  onSocialPreviewStateChange?: (state: SocialEmbedPreviewState) => void;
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
  if (parseThreadsPostUrl(block.url))
    return (
      <ThreadsPostEmbed
        url={block.url}
        title={block.title}
        className={cn('my-4', className)}
        preview={socialPreview}
        onPreviewStateChange={onSocialPreviewStateChange}
      />
    );
  if (parseXPostUrl(block.url))
    return (
      <XPostEmbed
        url={block.url}
        title={block.title}
        className={cn('my-4', className)}
        preview={socialPreview}
        onPreviewStateChange={onSocialPreviewStateChange}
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
