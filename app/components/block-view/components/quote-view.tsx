import type { QuoteBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

import { renderInline } from './inline-view';

export const Quote: React.FC<{ block: QuoteBlock; className?: string }> = ({
  block,
  className,
}) => (
  <blockquote
    className={cn('border-l-4 border-border pl-4 text-foreground/80', className)}
  >
    {renderInline(block.children)}
    {block.cite && <cite className="mt-2 block text-sm opacity-70">— {block.cite}</cite>}
  </blockquote>
);
