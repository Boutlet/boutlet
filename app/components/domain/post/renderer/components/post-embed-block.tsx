/* eslint-disable react-hooks/error-boundaries */
import DOMPurify from 'dompurify';
import { cn } from 'tailwind-variants';

import type { EmbedBlock } from '~/common/types/post-blocks-v1.types';

export function PostEmbedBlock({
  block,
  className,
}: {
  block: EmbedBlock;
  className?: string;
}) {
  if (block.html) {
    return (
      <div
        className={cn('my-4', className)}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
      />
    );
  }

  if (block.provider === 'youtube' && block.url) {
    try {
      const url = new URL(block.url);
      const id = url.searchParams.get('v') || url.pathname.split('/').pop();

      if (!id) return null;

      return (
        <div className={cn('my-4 aspect-video w-full', className)}>
          <iframe
            className="h-full w-full rounded-lg"
            src={`https://www.youtube.com/embed/${id}`}
            title={block.title ?? 'YouTube video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    } catch {
      return null;
    }
  }

  if (block.url) {
    return (
      <a
        className={cn('my-4 inline-block underline', className)}
        href={block.url}
        target="_blank"
        rel="noreferrer noopener"
      >
        {block.title ?? block.url}
      </a>
    );
  }

  return null;
}
