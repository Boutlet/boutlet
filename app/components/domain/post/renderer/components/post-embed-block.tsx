import { cn } from 'tailwind-variants';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';
import { useUiTranslation } from '~/lib/i18n';

import { getPostLinkHref } from '../utils/post-link-url';
import { PostSanitizedHtml } from './post-sanitized-html';

function getYouTubeId(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return undefined;
    const hostname = url.hostname.toLowerCase();
    const validHost =
      hostname === 'youtu.be' ||
      hostname === 'youtube.com' ||
      hostname.endsWith('.youtube.com') ||
      hostname === 'www.youtube-nocookie.com';
    if (!validHost) return undefined;
    const id =
      url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).at(-1);
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

export function PostEmbedBlock({
  block,
  className,
}: {
  block: EmbedBlock;
  className?: string;
}) {
  const ui = useUiTranslation();
  if (block.html)
    return (
      <PostSanitizedHtml
        html={block.html}
        className={cn('my-4 text-foreground', className)}
      />
    );

  const youtubeId =
    block.provider === 'youtube' && block.url ? getYouTubeId(block.url) : undefined;
  if (youtubeId) {
    return (
      <div
        className={cn(
          'my-4 aspect-video w-full overflow-hidden rounded-xl bg-muted',
          className,
        )}
      >
        <iframe
          className="h-full w-full"
          src={`https://www.youtube.com/embed/${youtubeId}`}
          title={block.title ?? ui('posts.youtubeVideo_78412')}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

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
