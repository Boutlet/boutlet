import { cn } from 'tailwind-variants';

import type { LinkPreviewBlock } from '~/common/types/post-blocks-v1.types';
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import { parseInstagramPostUrl } from '~/common/utils/instagram-post-url';
import { parseNotionUrl } from '~/common/utils/notion-url';
import { parseThreadsPostUrl } from '~/common/utils/threads-post-url';
import { parseXPostUrl } from '~/common/utils/x-post-url';
import { parseYouTubeUrl } from '~/common/utils/youtube-url';
import { GoogleWorkspaceEmbed } from '~/components/ui/patterns/google-workspace-embed';
import { InstagramPostEmbed } from '~/components/ui/patterns/instagram-post-embed';
import { NotionEmbed } from '~/components/ui/patterns/notion-embed';
import type {
  SocialEmbedPreview,
  SocialEmbedPreviewState,
} from '~/components/ui/patterns/social-embed/social-embed.types';
import { ThreadsPostEmbed } from '~/components/ui/patterns/threads-post-embed';
import { XPostEmbed } from '~/components/ui/patterns/x-post-embed';
import { YouTubeEmbed } from '~/components/ui/patterns/youtube-embed';

import type { RenderLinkPreviewsById } from '../types/post-renderer-resources.types';
import { getPostLinkPreviewSourceUrl } from '../utils/post-link-preview-source';
import { LinkPreviewCard } from './link-preview/link-preview-card';

export function PostLinkPreviewBlock({
  block,
  className,
  workspaceContext = 'detail',
  documentContext,
  socialPreview,
  onSocialPreviewStateChange,
  imageMaxHeight,
  linkPreviewsById,
}: {
  block: LinkPreviewBlock;
  className?: string;
  workspaceContext?: 'preview' | 'detail';
  documentContext?: 'preview' | 'detail';
  socialPreview?: SocialEmbedPreview;
  onSocialPreviewStateChange?: (state: SocialEmbedPreviewState) => void;
  imageMaxHeight?: number;
  linkPreviewsById?: RenderLinkPreviewsById;
}) {
  const sourceUrl = getPostLinkPreviewSourceUrl(block, linkPreviewsById);
  if (parseNotionUrl(sourceUrl))
    return (
      <NotionEmbed
        url={sourceUrl}
        title={block.title}
        context={documentContext ?? workspaceContext}
        className={cn('my-4', className)}
      />
    );
  if (parseGoogleWorkspaceUrl(sourceUrl))
    return (
      <GoogleWorkspaceEmbed
        url={sourceUrl}
        title={block.title}
        context={documentContext ?? workspaceContext}
        className={cn('my-4', className)}
      />
    );
  if (parseYouTubeUrl(sourceUrl)) {
    return (
      <YouTubeEmbed
        url={sourceUrl}
        title={block.title}
        className={cn('my-4', className)}
      />
    );
  }
  if (parseInstagramPostUrl(sourceUrl))
    return (
      <InstagramPostEmbed
        url={sourceUrl}
        title={block.title}
        className={cn('my-4', className)}
        preview={socialPreview}
        onPreviewStateChange={onSocialPreviewStateChange}
      />
    );
  if (parseThreadsPostUrl(sourceUrl))
    return (
      <ThreadsPostEmbed
        url={sourceUrl}
        title={block.title}
        className={cn('my-4', className)}
        preview={socialPreview}
        onPreviewStateChange={onSocialPreviewStateChange}
      />
    );
  if (parseXPostUrl(sourceUrl))
    return (
      <XPostEmbed
        url={sourceUrl}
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
