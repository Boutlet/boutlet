import type { QuoteBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { PostInlineRenderer } from './post-inline-renderer';

export function PostQuoteBlock({
  block,
  className,
}: {
  block: QuoteBlock;
  className?: string;
}) {
  return (
    <blockquote
      className={cn('border-l-4 border-border pl-4 text-foreground/80', className)}
    >
      <PostInlineRenderer nodes={block.content} />
      {block.cite && (
        <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>
      )}
    </blockquote>
  );
}
