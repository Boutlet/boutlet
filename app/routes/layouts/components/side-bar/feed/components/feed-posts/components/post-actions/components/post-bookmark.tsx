import { useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import FillBookmark from '~/components/motion/icons/fill-bookmark';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import { addPostBookmark, removePostBookmark } from '../apis/post-bookmark-api';

interface Props {
  post: SafePost;
  size?: 'sm' | 'md';
}

export default function PostBookmark({ post, size = 'sm' }: Props) {
  const { t, user } = useRootLoaderData();
  const [bookmarked, setBookmarked] = useState(
    post.bookmarks && post.bookmarks.length > 0,
  );
  const { findPostById, updatePostsEverywhere, removePostFromBookmarkFeeds } =
    useFeedStore();

  // * 반응 추가/삭제
  const [isFetching, setIsFetching] = useState(false);
  // 반응 추가
  const addBookmark = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    addPostBookmark({ postId: post.id })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Bookmark creation failed');
        }
        // 낙관적 UI 업데이트
        setBookmarked(true);
        const cachedPost = findPostById(post.id);
        if (cachedPost && user) {
          updatePostsEverywhere([
            {
              ...cachedPost,
              bookmarks: [{ userId: user.id }],
            },
          ]);
        }
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsFetching(false);
      });
  }, 200);
  // 반응 삭제
  const removeBookmark = debounce(() => {
    if (isFetching) return;
    setIsFetching(true);
    removePostBookmark({ postId: post.id })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Bookmark deletion failed');
        }
        // 낙관적 UI 업데이트
        setBookmarked(false);
        removePostFromBookmarkFeeds(post.id);
        const cachedPost = findPostById(post.id);
        if (cachedPost) {
          updatePostsEverywhere([
            {
              ...cachedPost,
              bookmarks: [],
            },
          ]);
        }
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsFetching(false);
      });
  }, 200);
  // 반응 핸들러
  const sideBarStore = useSideBarStore();
  const handleBookmark = () => {
    if (!user) return sideBarStore.setLoginOpen(true);
    if (bookmarked) return removeBookmark();
    addBookmark();
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <Button
            {...props}
            size={size === 'sm' ? 'icon-sm' : 'icon'}
            variant="ghost"
            className={cn(
              'rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary',
              {
                'text-primary': bookmarked,
              },
            )}
            onClick={(e) => {
              e.stopPropagation();
              handleBookmark();
            }}
          >
            <FillBookmark
              isFilled={bookmarked}
              className={cn('size-4.25', {
                'relative bottom-[0.5px] size-5': size === 'md',
              })}
            />
          </Button>
        )}
      />
      <TooltipContent side="bottom">{t.sideBar.feed.reactions.bookmark}</TooltipContent>
    </Tooltip>
  );
}
