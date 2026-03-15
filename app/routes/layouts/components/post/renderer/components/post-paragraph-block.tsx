import type { ParagraphBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

export function PostParagraphBlock({
  block,
  className,
}: {
  block: ParagraphBlock;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'min-h-3 leading-normal text-foreground/90',
        getTextAlignClass(block.props),
        className,
      )}
    >
      <PostInlineRenderer nodes={block.content} />
    </p>
  );
}
