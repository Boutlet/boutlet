import type { CodeBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

export function PostCodeBlock({
  block,
  className,
}: {
  block: CodeBlock;
  className?: string;
}) {
  return (
    <figure className={cn('overflow-hidden rounded-xl border bg-muted/40', className)}>
      {(block.language || block.filename) && (
        <figcaption className="flex items-center justify-between border-b px-4 py-2 text-xs text-muted-foreground">
          <span>{block.filename || 'Code'}</span>
          {block.language && <span>{block.language}</span>}
        </figcaption>
      )}
      <pre className="overflow-x-auto p-4 text-sm">
        <code>{block.code}</code>
      </pre>
    </figure>
  );
}
