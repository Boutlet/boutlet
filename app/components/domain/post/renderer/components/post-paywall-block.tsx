import { cn } from 'tailwind-variants';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostLockedPaywall } from './post-locked-paywall/post-locked-paywall';
import { PaywallAccessHeader } from './post-paywall-access';

export function PostPaywallBlock({
  paywallBlock,
  paywall,
  lockedPaywall,
  filesById,
  hoverPreview = true,
  paidPreviewClassName,
  children,
  className,
}: {
  paywallBlock: PaywallBlock;
  paywall?: DraftBundlePaywall;
  lockedPaywall?: LockedPaywall;
  filesById?: RenderFilesById;
  hoverPreview?: boolean;
  paidPreviewClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (paywall) {
    return (
      <section
        data-paywall-key={paywallBlock.key}
        className={cn('paywall-block relative', className)}
      >
        {/* Preserve the existing preview opt-out for measurement/editor renderers.
            The visible state is explicit and touch-accessible, never hover-only. */}
        {hoverPreview && (
          <PaywallAccessHeader paywall={paywall} actionClassName={paidPreviewClassName} />
        )}
        {children}
      </section>
    );
  }
  return (
    <PostLockedPaywall
      lockedPaywall={lockedPaywall!}
      filesById={filesById}
      className={className}
    />
  );
}
