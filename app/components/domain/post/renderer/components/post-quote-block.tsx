import { cn } from 'tailwind-variants';

import type { InlineNode, QuoteBlock } from '~/common/types/post-blocks-v1.types';

import { PostInlineRenderer } from './post-inline-renderer';

export function PostQuoteBlock({
  block,
  className,
  localizedNodes,
  plainText,
  userPostsType = 'link',
}: {
  block: QuoteBlock;
  className?: string;
  localizedNodes?: InlineNode[] | null;
  plainText?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
}) {
  return (
    <blockquote
      className={cn('border-l-4 border-border pl-4 text-foreground/70', className)}
    >
      <PostInlineRenderer
        nodes={block.content}
        localizedNodes={localizedNodes}
        plainText={plainText}
        userPostsType={userPostsType}
      />
      {block.cite && (
        <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>
      )}
    </blockquote>
  );
}
