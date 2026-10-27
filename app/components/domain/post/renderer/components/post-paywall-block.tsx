import { cn } from 'tailwind-variants';

import type { PaywallBlock } from '~/common/types/post-blocks-v1.types';
import type { DraftBundlePaywall, LockedPaywall } from '~/lib/api/posts/types/post.types';

import type { RenderFilesById } from '../types/post-renderer.types';
import { PostLockedPaywall } from './post-locked-paywall/post-locked-paywall';
import { PaywallAccessHeader } from './post-paywall-access';
import { PostPaywallRegion } from './post-paywall-region';

export function PostPaywallBlock({
  paywallBlock,
  paywall,
  lockedPaywall,
  filesById,
  presentation = 'feed',
  hoverPreview = true,
  paidPreviewClassName,
  children,
  className,
}: {
  paywallBlock: PaywallBlock;
  paywall?: DraftBundlePaywall;
  lockedPaywall?: LockedPaywall;
  filesById?: RenderFilesById;
  presentation?: 'article' | 'feed';
  hoverPreview?: boolean;
  paidPreviewClassName?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (paywall) {
    if (presentation === 'article' && hoverPreview) {
      return (
        <PostPaywallRegion paywall={paywall} className={className}>
          {children}
        </PostPaywallRegion>
      );
    }

    return (
      <section
        data-paywall-key={paywallBlock.key}
        className={cn('paywall-block relative', className)}
      >
        {/* Measurement/editor renderers omit interactive access controls. */}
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
