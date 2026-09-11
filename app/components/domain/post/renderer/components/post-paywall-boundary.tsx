import { lazy, Suspense } from 'react';

import { Skeleton } from '~/components/ui/primitives/skeleton';

import type { PostPaywallBlock as ExistingPostPaywallBlock } from './post-paywall-block';

// Keep the existing payment UI out of ordinary block stories and measurement trees.
const PostPaywallBlock = lazy(() =>
  import('./post-paywall-block').then((module) => ({ default: module.PostPaywallBlock })),
);

export function PostPaywallBoundary(
  props: React.ComponentProps<typeof ExistingPostPaywallBlock>,
) {
  return (
    <Suspense
      fallback={
        <Skeleton className="my-3 h-40 w-full" aria-label="콘텐츠를 불러오는 중" />
      }
    >
      <PostPaywallBlock {...props} />
    </Suspense>
  );
}
