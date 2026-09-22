import { lazy, Suspense, useState } from 'react';

import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';
import {
  isPaywallPubliclyAccessible,
  POST_PAID_BLOCK_CLASS,
} from '~/lib/seo/post-access';

import type { PostPaywallBlock as ExistingPostPaywallBlock } from './post-paywall-block';
import {
  PostPublicAccessContext,
  usePostPublicAccessContext,
} from './post-public-access-context';

// Keep the existing payment UI out of ordinary block stories and measurement trees.
const PostPaywallBlock = lazy(() =>
  import('./post-paywall-block').then((module) => ({ default: module.PostPaywallBlock })),
);

export function PostPaywallBoundary(
  props: React.ComponentProps<typeof ExistingPostPaywallBlock>,
) {
  const ui = useUiTranslation();
  const access = usePostPublicAccessContext();
  const [fallbackSnapshotAt] = useState(Date.now);
  const snapshotAt = access?.snapshotAt ?? fallbackSnapshotAt;
  const isPaidRegion =
    !access?.insidePaidRegion &&
    !isPaywallPubliclyAccessible(props.paywall ?? props.lockedPaywall, snapshotAt);
  const content = (
    <Suspense
      fallback={
        <Skeleton
          className="my-3 h-40 w-full"
          aria-label={ui('posts.loadingContent_ea141')}
        />
      }
    >
      <PostPaywallBlock {...props} />
    </Suspense>
  );

  if (!isPaidRegion) return content;
  return (
    <PostPublicAccessContext value={{ snapshotAt, insidePaidRegion: true }}>
      <div className={POST_PAID_BLOCK_CLASS} data-paywall-key={props.paywallBlock.key}>
        {content}
      </div>
    </PostPublicAccessContext>
  );
}
