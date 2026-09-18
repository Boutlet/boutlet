import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import type { SafePost } from '~/common/types/data.types';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getListSession } from '~/lib/lists/list-session';
import { getPostReadStore } from '~/lib/posts/reads/post-read-store';
import { observePostRead } from '~/lib/posts/reads/read-observer';
import {
  type ReadContentState,
  readRequirement,
  type ReadSurface,
} from '~/lib/posts/reads/read-policy';

export type PostReadTracking = {
  viewerId: string | null;
  surface: ReadSurface;
  enabled?: boolean;
};
export function PostReadTracker({
  post,
  body,
  state,
  tracking,
  accessible,
}: {
  post: SafePost;
  body: HTMLElement | null;
  state: ReadContentState;
  tracking: PostReadTracking;
  accessible: boolean;
}) {
  const client = useQueryClient();
  const root = useRootLoaderData();
  const user = root?.user;
  const viewerId = tracking.viewerId;
  const requirement = readRequirement(post.type, tracking.surface, state);
  const source = requirement?.source;
  const minimumMs = requirement?.minimumMs;
  const eligible =
    tracking.enabled !== false &&
    accessible &&
    !!viewerId &&
    user?.id === viewerId &&
    user.kind === 'HUMAN' &&
    post.authorId !== viewerId &&
    post.status === 'PUBLISHED' &&
    !post.deletedAt;
  useEffect(() => {
    if (!eligible || !body || !source || !minimumMs || !viewerId) return;
    const generation = getListSession(client).generation;
    const current = () => {
      const session = getListSession(client);
      return (
        session.generation === generation &&
        (!session.session || session.session.viewerId === viewerId)
      );
    };
    return observePostRead(body, minimumMs, () => {
      void getPostReadStore(client).record(
        viewerId,
        { postId: post.id, source, visibleMs: minimumMs },
        current,
      );
    });
  }, [body, client, eligible, minimumMs, post.id, source, viewerId]);
  return null;
}
