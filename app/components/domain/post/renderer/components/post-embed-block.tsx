import { cn } from 'tailwind-variants';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';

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
          title={block.title ?? '유튜브 동영상'}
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
      임베드 콘텐츠를 불러올 수 없습니다
    </p>
  );
}
