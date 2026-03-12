import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import { cn } from '~/lib/utils';

import { PostInlineRenderer } from './post-inline-renderer';

export function PostPaywallBlock({
  block,
  className,
}: {
  block: PaywallBlock;
  className?: string;
}) {
  return (
    <section className={cn('my-4 rounded-xl border bg-muted/30 p-4', className)}>
      <div className="text-sm font-semibold">Protected Content</div>
      <div className="mt-1 text-sm text-muted-foreground">
        This paywall block will be implemented in the next step.
      </div>

      {block.preview?.length ? (
        <div className="mt-3">
          <PostInlineRenderer nodes={block.preview} />
        </div>
      ) : null}
    </section>
  );
}
