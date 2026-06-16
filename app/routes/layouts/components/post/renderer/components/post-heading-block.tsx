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
  isFirstDocumentBlock = false,
  size = 'normal',
}: {
  block: HeadingBlock;
  className?: string;
  plainText?: string | null;
  userPostsType?: 'link' | 'sheet' | 'none';
  isFirstDocumentBlock?: boolean;
  size?: 'normal' | 'feed';
}) {
  const Tag = `h${block.level}` as keyof JSX.IntrinsicElements;

  const sizeClassMap: Record<HeadingBlock['level'], string> = {
    1: 'text-3xl font-bold tracking-tight leading-normal text-foreground/95',
    2: 'text-2xl font-bold tracking-tight leading-normal text-foreground/95',
    3: 'text-xl font-semibold tracking-tight leading-normal text-foreground/95',
    4: 'text-lg font-semibold tracking-tight leading-normal text-foreground/95',
    5: 'text-base font-semibold leading-normal text-foreground/95',
    6: 'text-sm font-semibold leading-normal text-foreground/95',
  };

  const feedSizeClassMap: Record<HeadingBlock['level'], string> = {
    1: 'text-[21px] font-bold tracking-tight leading-normal text-foreground/95',
    2: 'text-[19px] font-bold tracking-tight leading-normal text-foreground/95',
    3: 'text-[18px] font-semibold tracking-tight leading-normal text-foreground/95',
    4: 'text-[16px] font-semibold tracking-tight leading-normal text-foreground/95',
    5: 'text-[15px] font-semibold leading-normal text-foreground/95',
    6: 'text-[14px] font-semibold leading-normal text-foreground/95',
  };

  const sizeClass = size === 'feed' ? feedSizeClassMap : sizeClassMap;

  const marginTopClassMap: Record<HeadingBlock['level'], string> = {
    1: 'mt-6 mb-2.5',
    2: 'mt-5 mb-2',
    3: 'mt-4 mb-1.5',
    4: 'mt-3 mb-1',
    5: 'mt-2 mb-0.5',
    6: '',
  };

  return (
    <Tag
      id={block.anchorId || block.id}
      className={cn(
        sizeClass[block.level],
        isFirstDocumentBlock ? 'mt-0' : marginTopClassMap[block.level],
        getTextAlignClass(block.props),
        className,
      )}
    >
      <PostInlineRenderer
        nodes={block.content}
        plainText={plainText}
        userPostsType={userPostsType}
      />
    </Tag>
  );
}
