import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo } from 'react';
import { useNavigate } from 'react-router';

import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useUiTranslation } from '~/lib/i18n';
import { getListSession } from '~/lib/lists/list-session';
import {
  blockPostAuthor,
  deletePost,
  reportPost,
} from '~/lib/posts/actions/post-actions.api';
import {
  removeBlockedAuthorFromFeeds,
  removePostFromCaches,
} from '~/lib/posts/actions/post-actions-cache';
import { updateBlockedUsersCache } from '~/lib/users/blocked-users-cache';

import { type PostMoreActions, PostMoreProvider } from './post-more-provider';

/** One host per layout, outside the Masonry list and detail page. */
export function PostMoreMenuProvider({
  children,
  contentClassName,
}: {
  children: ReactNode;
  contentClassName?: string;
}) {
  const ui = useUiTranslation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const root = useRootLoaderData();
  const viewer = root?.user ?? null;
  const viewerId = viewer?.id ?? null;
  const actions = useMemo<PostMoreActions>(() => {
    const assertCurrent = (signal: AbortSignal, generation: number) => {
      signal.throwIfAborted();
      const current = getListSession(client);
      if (
        !viewerId ||
        current.generation !== generation ||
        current.session?.viewerId !== viewerId
      ) {
        throw new Error(ui('posts.yourAccountHasChangedPleaseReopenThisPage_8f75c'));
      }
    };
    return {
      remove: async (post, signal) => {
        const generation = getListSession(client).generation;
        assertCurrent(signal, generation);
        await deletePost(post.id, signal);
        assertCurrent(signal, generation);
        await removePostFromCaches(client, viewerId, post.id, generation);
        assertCurrent(signal, generation);
      },
      report: async (post, reason, signal) => {
        const generation = getListSession(client).generation;
        assertCurrent(signal, generation);
        await reportPost(post.id, reason, signal);
        assertCurrent(signal, generation);
      },
      block: async (post, signal) => {
        const generation = getListSession(client).generation;
        assertCurrent(signal, generation);
        await blockPostAuthor(post.authorId, signal);
        assertCurrent(signal, generation);
        await removeBlockedAuthorFromFeeds(client, viewerId, post.authorId, generation);
        await updateBlockedUsersCache(client, viewerId!, generation);
        assertCurrent(signal, generation);
      },
    };
  }, [client, viewerId, ui]);
  return (
    <PostMoreProvider
      key={viewerId ?? 'guest'}
      viewer={viewer}
      actions={actions}
      contentClassName={contentClassName}
      onEdit={(post) => void navigate(`/posts/${encodeURIComponent(post.id)}/edit`)}
    >
      {children}
    </PostMoreProvider>
  );
}
