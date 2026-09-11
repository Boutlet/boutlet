import { cn } from 'tailwind-variants';

import type { HtmlBlock } from '~/common/types/post-blocks-v1.types';

import { PostSanitizedHtml } from './post-sanitized-html';
export function PostHtmlBlock({
  block,
  className,
}: {
  block: HtmlBlock;
  className?: string;
}) {
  return (
    <PostSanitizedHtml
      className={cn(
        'prose dark:prose-invert max-w-none text-foreground [&_a]:text-brand-text [&_blockquote]:border-border [&_code]:bg-muted [&_hr]:border-border',
        className,
      )}
      html={block.html}
    />
  );
}
