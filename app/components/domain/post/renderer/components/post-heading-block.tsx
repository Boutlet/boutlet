import type { JSX } from 'react';
import { cn } from 'tailwind-variants';

import type { HeadingBlock, InlineNode } from '~/common/types/post-blocks-v1.types';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

export function PostHeadingBlock({
  block,
  className,
  localizedNodes,
  plainText,
  userPostsType = 'link',
  isFirstDocumentBlock = false,
  size = 'normal',
}: {
  block: HeadingBlock;
  className?: string;
  localizedNodes?: InlineNode[] | null;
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

  const feedMarginTopClassMap: Record<HeadingBlock['level'], string> = {
    1: 'mt-1.5 mb-1',
    2: 'mt-1 mb-0.75',
    3: 'mt-0.75 mb-0.5',
    4: 'mt-px',
    5: '',
    6: '',
  };

  const marginTopClass = size === 'feed' ? feedMarginTopClassMap : marginTopClassMap;

  return (
    <Tag
      id={block.anchorId || block.id}
      className={cn(
        sizeClass[block.level],
        isFirstDocumentBlock ? 'mt-0' : marginTopClass[block.level],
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
    </Tag>
  );
}
