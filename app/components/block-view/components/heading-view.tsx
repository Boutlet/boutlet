import type { JSX } from 'react';

import type { HeadingBlock, SocialBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { renderInline } from './inline-view';

export const Heading: React.FC<{
  block: HeadingBlock & SocialBlock;
  className?: string;
}> = ({ block, className }) => {
  const Tag = `h${block.level}` as unknown as keyof JSX.IntrinsicElements;
  const classMap: Record<number, string> = {
    1: 'text-3xl font-bold tracking-tight',
    2: 'text-2xl font-bold tracking-tight',
    3: 'text-xl font-semibold tracking-tight',
    4: 'text-lg font-semibold tracking-tight',
    5: 'text-base font-semibold',
    6: 'text-sm font-semibold',
  };
  return (
    <Tag
      id={block.id}
      className={cn(
        classMap[block.level],
        'text-foreground',
        {
          'text-left': block.style?.textAlign === 'left',
          'text-center': block.style?.textAlign === 'center',
          'text-right': block.style?.textAlign === 'right',
        },
        className,
      )}
    >
      {renderInline(block.children)}
    </Tag>
  );
};
