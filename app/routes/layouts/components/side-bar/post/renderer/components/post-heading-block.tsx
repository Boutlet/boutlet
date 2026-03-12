import type { JSX } from 'react';

import type { HeadingBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

export function PostHeadingBlock({
  block,
  className,
}: {
  block: HeadingBlock;
  className?: string;
}) {
  const Tag = `h${block.level}` as keyof JSX.IntrinsicElements;

  const sizeClassMap: Record<HeadingBlock['level'], string> = {
    1: 'text-3xl font-bold tracking-tight',
    2: 'text-2xl font-bold tracking-tight',
    3: 'text-xl font-semibold tracking-tight',
    4: 'text-lg font-semibold tracking-tight',
    5: 'text-base font-semibold',
    6: 'text-sm font-semibold',
  };

  return (
    <Tag
      id={block.anchorId || block.id}
      className={cn(sizeClassMap[block.level], getTextAlignClass(block.props), className)}
    >
      <PostInlineRenderer nodes={block.content} />
    </Tag>
  );
}
