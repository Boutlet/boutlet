import { hashKey, notifyManager, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, Suspense, useCallback, useSyncExternalStore } from 'react';
import { Await } from 'react-router';

import { useUiTranslation } from '~/lib/i18n';
import { type CommentsPage, commentsRootKey } from '~/lib/posts/comments';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

/** A cached return never waits on an already-consumed loader Promise. */
export function StreamedPostComments({
  scope,
  postId,
  page,
  children,
}: {
  scope: HomePostsScope;
  postId: string;
  page?: Promise<CommentsPage>;
  children: (initialPage?: CommentsPage) => ReactNode;
}) {
  const ui = useUiTranslation();
  if (page) void page.catch(() => undefined);
  const client = useQueryClient();
  const key = commentsRootKey(scope, postId);
  const hash = hashKey(key);
  const subscribe = useCallback(
    (listener: () => void) => {
      const notify = notifyManager.batchCalls(listener);
      return client.getQueryCache().subscribe((event) => {
        if (event.query.queryHash === hash) notify();
      });
    },
    [client, hash],
  );
  const snapshot = () => client.getQueryData<CommentsPage>(key);
  const cached = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (cached || !page) return children(cached);
  return (
    <Suspense
      fallback={
        <div role="status" className="py-10 text-center text-sm text-muted-foreground">
          {ui('comments.loadingComments_f8d93')}
        </div>
      }
    >
      <Await resolve={page} errorElement={children()}>
        {(resolved) => children(resolved)}
      </Await>
    </Suspense>
  );
}
