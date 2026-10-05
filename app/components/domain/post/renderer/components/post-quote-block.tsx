import { cn } from 'tailwind-variants';

import type { InlineNode, QuoteBlock } from '~/common/types/post-blocks-v1.types';

import { getTextAlignClass } from '../utils/post-block-utils';
import { usePostTextLanguage } from './post-content-language-context';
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
  userPostsType?: 'link' | 'none';
}) {
  const sourceLanguage = usePostTextLanguage(false);
  return (
    <blockquote
      className={cn(
        'border-l-4 border-border-strong pl-4 leading-relaxed text-muted-foreground',
        getTextAlignClass(block.props),
        className,
      )}
    >
      <PostInlineRenderer
        nodes={block.content}
        localizedNodes={localizedNodes}
        plainText={plainText}
        userPostsType={userPostsType}
      />
      {block.cite && (
        <cite lang={sourceLanguage} className="mt-2 block text-sm opacity-70">
          — {block.cite}
        </cite>
      )}
    </blockquote>
  );
}
