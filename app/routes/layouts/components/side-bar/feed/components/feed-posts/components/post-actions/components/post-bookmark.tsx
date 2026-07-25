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

  const [bookmarked, setBookmarked] = useState(() =>
    Boolean(post.bookmarks?.length ?? false),
  );

  const {
    findPostById,
    updatePostsEverywhere,
    prependBookmarkFeedPost,
    removePostFromBookmarkFeeds,
    invalidateFilteredBookmarkFeeds,
  } = useFeedStore();

  // * 반응 추가/삭제
  const [isFetching, setIsFetching] = useState(false);
  // 반응 추가
  const addBookmark = debounce(() => {
    if (isFetching || !user) return;
    setIsFetching(true);
    addPostBookmark({ postId: post.id })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Bookmark creation failed');
        }
        const cachedPost = findPostById(post.id) ?? post;
        const optimisticPost = {
          ...cachedPost,
          bookmarks: [{ userId: user.id }],
        };
        updatePostsEverywhere([optimisticPost]);
        prependBookmarkFeedPost(optimisticPost);
        invalidateFilteredBookmarkFeeds();
        setBookmarked(true);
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
        const cachedPost = findPostById(post.id) ?? post;
        const optimisticPost = {
          ...cachedPost,
          bookmarks: [],
        };
        updatePostsEverywhere([optimisticPost]);
        removePostFromBookmarkFeeds(post.id);
        invalidateFilteredBookmarkFeeds();
        setBookmarked(false);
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
              e.preventDefault();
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
