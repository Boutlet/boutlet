import { cn } from 'tailwind-variants';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';
import { parseGoogleWorkspaceUrl } from '~/common/utils/google-workspace-url';
import {
  buildInstagramPostUrl,
  parseInstagramPostUrl,
} from '~/common/utils/instagram-post-url';
import { parseNotionUrl } from '~/common/utils/notion-url';
import {
  buildThreadsPostUrl,
  parseThreadsPostUrl,
} from '~/common/utils/threads-post-url';
import { buildXPostUrl, parseXPostUrl } from '~/common/utils/x-post-url';
import { buildYouTubeWatchUrl, parseYouTubeUrl } from '~/common/utils/youtube-url';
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
import { useUiTranslation } from '~/lib/i18n';

import { getPostLinkHref } from '../utils/post-link-url';
import { PostSanitizedHtml } from './post-sanitized-html';

export function PostEmbedBlock({
  block,
  className,
  workspaceContext = 'detail',
  documentContext,
  socialPreview,
  onSocialPreviewStateChange,
}: {
  block: EmbedBlock;
  className?: string;
  workspaceContext?: 'preview' | 'detail';
  documentContext?: 'preview' | 'detail';
  socialPreview?: SocialEmbedPreview;
  onSocialPreviewStateChange?: (state: SocialEmbedPreviewState) => void;
}) {
  const ui = useUiTranslation();
  if (block.provider === 'notion') {
    if (block.url && parseNotionUrl(block.url))
      return (
        <NotionEmbed
          url={block.url}
          title={block.title}
          context={documentContext ?? workspaceContext}
          className={cn('my-4', className)}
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
    // Invalid provider URLs must not fall through to supplied iframe HTML or an ID guess.
    return (
      <p className={cn('my-4 text-sm text-muted-foreground', className)}>
        {ui('notionEmbed.invalidLink')}
      </p>
    );
  }
  if (block.provider === 'google-workspace') {
    if (block.url && parseGoogleWorkspaceUrl(block.url))
      return (
        <GoogleWorkspaceEmbed
          url={block.url}
          title={block.title}
          context={documentContext ?? workspaceContext}
          aspectRatio={block.workspaceAspectRatio}
          className={cn('my-4', className)}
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
    // A provider block cannot fall through to supplied HTML or an unverified iframe.
    return (
      <p className={cn('my-4 text-sm text-muted-foreground', className)}>
        {ui('googleWorkspaceEmbed.invalidLink')}
      </p>
    );
  }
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
          preview={socialPreview}
          onPreviewStateChange={onSocialPreviewStateChange}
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
  if (block.provider === 'threads') {
    const url = block.url ?? (block.shortcode && buildThreadsPostUrl(block.shortcode));
    if (url && parseThreadsPostUrl(url))
      return (
        <ThreadsPostEmbed
          url={url}
          title={block.title}
          className={cn('my-4', className)}
          preview={socialPreview}
          onPreviewStateChange={onSocialPreviewStateChange}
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
        {ui('threadsEmbed.invalidLink')}
      </p>
    );
  }
  if (block.provider === 'instagram') {
    const url =
      block.url ??
      (block.shortcode && buildInstagramPostUrl(block.shortcode, block.instagramKind));
    if (url && parseInstagramPostUrl(url))
      return (
        <InstagramPostEmbed
          url={url}
          title={block.title}
          className={cn('my-4', className)}
          preview={socialPreview}
          onPreviewStateChange={onSocialPreviewStateChange}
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
        {ui('instagramEmbed.invalidLink')}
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
