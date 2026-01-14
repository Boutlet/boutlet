import type { ParagraphBlock, SocialBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { renderInline } from './inline-view';

export const Paragraph: React.FC<{
  block: ParagraphBlock & SocialBlock;
  className?: string;
}> = ({ block, className }) => (
  <p
    className={cn(
      'leading-7 text-foreground/90',
      {
        'text-left': block.style?.textAlign === 'left',
        'text-center': block.style?.textAlign === 'center',
        'text-right': block.style?.textAlign === 'right',
      },
      className,
    )}
  >
    {renderInline(block.children)}
  </p>
);
