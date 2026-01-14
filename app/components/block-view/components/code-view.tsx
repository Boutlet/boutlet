import type { CodeBlock } from '~/lib/social-note/types/social-block';
import { cn } from '~/lib/utils';

export const Code: React.FC<{ block: CodeBlock; className?: string }> = ({
  block,
  className,
}) => (
  <pre className={cn('overflow-x-auto rounded-lg bg-muted p-4 text-sm', className)}>
    <code>{block.code}</code>
  </pre>
);
