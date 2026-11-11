import { lazy, Suspense, useContext, useState } from 'react';

import { Skeleton } from '~/components/ui/primitives/skeleton';
import { useUiTranslation } from '~/lib/i18n';
import { getPaywallAnchorId } from '~/lib/posts/paywall-anchor';
import {
  isPaywallPubliclyAccessible,
  POST_PAID_BLOCK_CLASS,
} from '~/lib/seo/post-access';

import { PostPaywallAnchorContext } from './post-paywall-anchor-context';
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
  const anchorPostId = useContext(PostPaywallAnchorContext);
  const anchorEnabled =
    !!anchorPostId &&
    anchorPostId === (props.paywall ?? props.lockedPaywall)?.postId &&
    props.presentation === 'article' &&
    props.hoverPreview !== false;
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

  const region = isPaidRegion ? (
    <PostPublicAccessContext value={{ snapshotAt, insidePaidRegion: true }}>
      <div className={POST_PAID_BLOCK_CLASS} data-paywall-key={props.paywallBlock.key}>
        {content}
      </div>
    </PostPublicAccessContext>
  ) : (
    content
  );
  if (!anchorEnabled) return region;
  return (
    <div
      id={getPaywallAnchorId(props.paywallBlock.key)}
      data-paywall-anchor
      tabIndex={-1}
      className="scroll-mt-24 outline-none"
    >
      {region}
    </div>
  );
}
