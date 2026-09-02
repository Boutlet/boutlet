import { cn } from 'tailwind-variants';

import type { InlineNode, ParagraphBlock } from '~/common/types/post-blocks-v1.types';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

export function PostParagraphBlock({
  block,
  className,
  localizedNodes,
  plainText,
  userPostsType = 'link',
}: {
  block: ParagraphBlock;
  className?: string;
  localizedNodes?: InlineNode[] | null;
  plainText?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
}) {
  return (
    <p
      className={cn(
        'min-h-4 leading-normal text-foreground/90',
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
    </p>
  );
}
