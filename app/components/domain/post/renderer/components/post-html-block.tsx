import DOMPurify from 'dompurify';
import { cn } from 'tailwind-variants';

import type { HtmlBlock } from '~/common/types/post-blocks-v1.types';

export function PostHtmlBlock({
  block,
  className,
}: {
  block: HtmlBlock;
  className?: string;
}) {
  return (
    <div
      className={cn('prose dark:prose-invert max-w-none', className)}
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(block.html) }}
    />
  );
}
