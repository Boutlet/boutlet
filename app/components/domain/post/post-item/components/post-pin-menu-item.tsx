import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { PinIcon } from '~/components/icons';
import { MenuItem } from '~/components/ui/primitives/menu';
import { toast } from '~/components/ui/primitives/toast';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { uniqueListItems } from '~/lib/lists/infinite-list';
import { getListSession } from '~/lib/lists/list-session';
import { setPostPinned } from '~/lib/posts/actions/post-actions.api';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { postListOptions } from '~/lib/posts/home-posts-cache';
import { userPinnedPostsFilter } from '~/lib/posts/post-list';
import { openLoginDialog } from '~/stores/use-login-dialog-store';

import type { PostMenuTarget } from './post-more-context';

/** Mounted only in the author's menu; mutations outlive a recycled virtual row. */
export function PostPinMenuItem({ post }: { post: PostMenuTarget }) {
  const root = useRootLoaderData();
  const client = useQueryClient();
  const viewerId = root?.user?.id ?? null;
  const own = viewerId === post.authorId;
  const scope = { viewerId, language: root?.lang ?? 'ko' };
  const query = useInfiniteQuery({
    ...postListOptions(client, scope, userPinnedPostsFilter(post.authorId)),
    enabled: own,
    refetchOnMount: true,
  });
  const pinned = query.data
    ? uniqueListItems(query.data).some((item) => item.id === post.id)
    : false;
  const mutationKey = ['post-pin', viewerId];
  const pending = useIsMutating({ mutationKey }) > 0;
  const mutation = useMutation({
    mutationKey,
    mutationFn: async (nextPinned: boolean) => {
      if (!own || !viewerId) throw new Error('본인이 작성한 포스트만 고정할 수 있어요.');
      const generation = getListSession(client).generation;
      const assertCurrent = () => {
        const state = getListSession(client);
        if (state.generation !== generation || state.session?.viewerId !== viewerId)
          throw new ListScopeChangedError();
      };
      assertCurrent();
      await setPostPinned(post.id, nextPinned);
      assertCurrent();
      await client.invalidateQueries({
        queryKey: [
          'lists',
          'posts',
          { viewerId },
          { authorId: viewerId, onlyPinned: true, pinScope: 'user' },
        ],
      });
      assertCurrent();
      return nextPinned;
    },
    onSuccess: (nextPinned) =>
      toast.add({
        title: nextPinned ? '포스트를 프로필에 고정했어요.' : '포스트 고정을 해제했어요.',
        tone: 'success',
      }),
    onError: (error) => {
      if (error instanceof ListScopeChangedError) return;
      toast.add({ title: error.message, tone: 'danger' });
    },
  });
  if (!own) return null;
  return (
    <MenuItem
      disabled={pending || query.isFetching}
      onClick={() => {
        if (!viewerId) return openLoginDialog();
        if (query.isError || !query.data) {
          void query.refetch();
          return;
        }
        mutation.mutate(!pinned);
      }}
    >
      <PinIcon />
      {query.isError
        ? '고정 상태 다시 불러오기'
        : !query.data
          ? '고정 상태 불러오는 중…'
          : pinned
            ? '프로필 고정 해제'
            : '프로필에 고정'}
    </MenuItem>
  );
}
