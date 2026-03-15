import DOMPurify from 'dompurify';

import type { HtmlBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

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
