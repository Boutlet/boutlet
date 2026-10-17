import type { JSX } from 'react';
import { cn, tv } from 'tailwind-variants';

import type { HeadingBlock, InlineNode } from '~/common/types/post-blocks-v1.types';

import { getTextAlignClass } from '../utils/post-block-utils';
import { PostInlineRenderer } from './post-inline-renderer';

const headingVariants = tv({
  base: 'leading-normal font-semibold tracking-tight text-foreground',
  variants: {
    level: {
      1: 'mt-6 mb-2.5 text-3xl font-bold',
      2: 'mt-5 mb-2 text-2xl font-bold',
      3: 'mt-4 mb-1.5 text-xl',
      4: 'mt-3 mb-1 text-lg',
      5: 'mt-2 mb-0.5 text-base',
      6: 'text-sm',
    },
    size: { normal: '', feed: '' },
  },
  compoundVariants: [
    { size: 'feed', level: 1, class: 'mt-1.5 mb-1 text-[21px]' },
    { size: 'feed', level: 2, class: 'mt-1 mb-0.75 text-[19px]' },
    { size: 'feed', level: 3, class: 'mt-0.75 mb-0.5 text-[18px]' },
    { size: 'feed', level: 4, class: 'mt-px mb-0 text-[16px]' },
    { size: 'feed', level: 5, class: 'mt-0 mb-0 text-[15px]' },
    { size: 'feed', level: 6, class: 'text-[14px]' },
  ],
});

export function PostHeadingBlock({
  block,
  className,
  localizedNodes,
  plainText,
  userPostsType = 'link',
  isFirstDocumentBlock = false,
  size = 'normal',
  measurement = false,
  visual = false,
}: {
  block: HeadingBlock;
  className?: string;
  localizedNodes?: InlineNode[] | null;
  plainText?: string | null;
  userPostsType?: 'link' | 'none';
  isFirstDocumentBlock?: boolean;
  size?: 'normal' | 'feed';
  measurement?: boolean;
  visual?: boolean;
}) {
  const Tag = (visual ? 'div' : `h${block.level}`) as keyof JSX.IntrinsicElements;

  return (
    <Tag
      id={measurement ? undefined : block.anchorId || block.id}
      tabIndex={measurement || visual ? undefined : -1}
      className={cn(
        headingVariants({ level: block.level, size }),
        'scroll-mt-24 focus:outline-none',
        isFirstDocumentBlock && 'mt-0',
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
