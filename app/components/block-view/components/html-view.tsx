import DOMPurify from 'dompurify';

import type { HtmlBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

export const Html: React.FC<{ block: HtmlBlock; className?: string }> = ({
  block,
  className,
}) => (
  <div
    className={cn('prose prose-invert max-w-none', className)}
    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
  />
);
