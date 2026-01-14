import DOMPurify from 'dompurify';

import type { EmbedBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

export const EmbedView: React.FC<{ block: EmbedBlock; className?: string }> = ({
  block,
  className,
}) => {
  // If HTML is provided, prefer sanitized embed HTML
  if (block.html) {
    return (
      <div
        className={cn('my-4', className)}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
      />
    );
  }
  // Fallbacks by provider (simple examples)
  if (block.provider === 'youtube' && block.url) {
    const url = new URL(block.url);
    const id = url.searchParams.get('v') || url.pathname.split('/').pop();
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
};
