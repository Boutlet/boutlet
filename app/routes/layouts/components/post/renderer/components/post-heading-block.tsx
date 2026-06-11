import type { JSX } from 'react';

import type { HeadingBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

export function PostHeadingBlock({
  block,
  className,
  plainText,
  userPostsType = 'link',
}: {
  block: HeadingBlock;
  className?: string;
  plainText?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
}) {
  const Tag = `h${block.level}` as keyof JSX.IntrinsicElements;

  const sizeClassMap: Record<HeadingBlock['level'], string> = {
    1: 'text-3xl font-bold tracking-tight leading-normal text-foreground/95 mt-4',
    2: 'text-2xl font-bold tracking-tight leading-normal text-foreground/95 mt-3.5',
    3: 'text-xl font-semibold tracking-tight leading-normal text-foreground/95 mt-3',
    4: 'text-lg font-semibold tracking-tight leading-normal text-foreground/95 mt-2.5',
    5: 'text-base font-semibold leading-normal text-foreground/95 mt-2',
    6: 'text-sm font-semibold leading-normal text-foreground/95',
  };

  return (
    <Tag
      id={block.anchorId || block.id}
      className={cn(sizeClassMap[block.level], getTextAlignClass(block.props), className)}
    >
      <PostInlineRenderer
        nodes={block.content}
        plainText={plainText}
        userPostsType={userPostsType}
      />
    </Tag>
  );
}
