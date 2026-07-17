import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { homePageLoader } from '~/.server/controllers/home/home.controller';
import {
  FEED_MAIN_BANNED_CHANNEL_SLUGS,
  FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
} from '~/common/config';
import {
  useFeedNewPostsScrollClear,
  useFeedPendingScrollAdjust,
} from '~/hooks/use-feed/use-feed-new-posts-scroll';
import useMainFeedList from '~/hooks/use-feed/use-main-feed-list';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { mergeMeta } from '~/lib/meta';
import { restoreScrollWithRetry, scrollToInstant } from '~/lib/scroll';
import { getPostPath } from '~/lib/utils';
import NewPostsButton from '~/routes/layouts/components/feed/new-posts-button';
import PostArticleItem from '~/routes/layouts/components/feed/post-article-item';
import PostItem from '~/routes/layouts/components/feed/post-item';
import PostSkeleton from '~/routes/layouts/components/feed/post-skeleton';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { FEED, useFeedStore } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

export const loader = async (args: LoaderFunctionArgs) => {
  return homePageLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function HomePage() {
  const { t } = useRootLoaderData();
  const {
    posts,
    addPosts,
    postsCursor,
    setPostsCursor,
    filesById,
    addFilesById,
    codeHtmlsByPostId,
    addCodeHtmlsByPostId,
    paywallsByPostId,
    addPaywallsByPostId,
    lockedPaywallsByPostId,
    addLockedPaywallsByPostId,
    shouldRestoreListScroll,
    newPostsCount,
    setNewPostsCount,
  } = useFeedStore();
  const { refreshFile } = useRefreshSignedFiles();
  const { handleImageClick } = useFullscreenStore();
  const { handleCommentOpen } = useSideMenuStore();

  // 포스트 클릭 (상세 페이지로)
  const handleClick = () => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    useFeedStore.getState().setListScroll(FEED, scrollTop);
  };

  // 글로벌 맵 머지
  const mergeGlobalMaps = (data: {
    filesById?: any;
    codeHtmlsByPostId?: any;
    paywallsByPostId?: any;
    lockedPaywallsByPostId?: any;
  }) => {
    if (data.filesById) addFilesById(data.filesById);
    if (data.codeHtmlsByPostId) addCodeHtmlsByPostId(data.codeHtmlsByPostId);
    if (data.paywallsByPostId) addPaywallsByPostId(data.paywallsByPostId);
    if (data.lockedPaywallsByPostId)
      addLockedPaywallsByPostId(data.lockedPaywallsByPostId);
  };

  // 무한스크롤
  const [isLoading, setIsLoading] = useState(false);
  const morePostsList = () => {
    if (isLoading || !postsCursor) return;
    setIsLoading(true);
    postsList({
      bannedChannelSlugs: FEED_MAIN_BANNED_CHANNEL_SLUGS,
      onlyArticleChannelSlugs: FEED_MAIN_ONLY_ARTICLE_CHANNEL_SLUGS,
      orderBy: 'desc',
      limit: 40,
      cursor: postsCursor,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Post list fetch failed');
        }
        if (!data.items) return;
        addPosts(data.items);
        setPostsCursor(data.cursor || null);
        mergeGlobalMaps(data);
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsLoading(false);
      });
  };
  const { observerTarget } = useObserver(posts ?? [], morePostsList, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 스크롤 복원
  useLayoutEffect(() => {
    if (!shouldRestoreListScroll) return;
    const feedStore = useFeedStore.getState();
    const rootStore = useRootScrollStore.getState();
    const el = rootStore.getRootEl();
    const top = feedStore.getListScroll(FEED);
    feedStore.consumeRestoreListScroll();
    if (!el) return;
    scrollToInstant(el, top);
    if (top <= 0) return;
    restoreScrollWithRetry(el, top, {
      maxAttempts: 12,
      tolerance: 2,
    });
  }, [shouldRestoreListScroll]);

  // 새 포스트 알림
  useMainFeedList(FEED);
  useFeedPendingScrollAdjust(posts, ['root']);
  const clearNewPostsBanner = useCallback(() => {
    setNewPostsCount(null);
  }, [setNewPostsCount]);
  useFeedNewPostsScrollClear({
    scrollTargets: ['root'],
    clear: clearNewPostsBanner,
  });

  // 페이지 벗어날 때 스크롤 복원 요청
  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-8 flex h-full w-full max-w-130 flex-col gap-8">
        <div className="sticky top-12 z-10 flex justify-center">
          <div className="absolute">
            {newPostsCount && (
              <NewPostsButton
                count={newPostsCount}
                scrollTargets={['root']}
                onAfterScrollToTop={clearNewPostsBanner}
              />
            )}
          </div>
        </div>
        <div className="flex h-full w-full flex-col gap-8 pt-4 t:px-1 t:pt-5 d:pt-6">
          {posts?.map((post) => (
            <Link key={post.id} to={getPostPath(post)}>
              {post.type === 'ARTICLE' && post.thumbnailFile ? (
                <PostArticleItem
                  post={post}
                  onClick={handleClick}
                  onCommentClick={handleCommentOpen}
                  showChannel={true}
                />
              ) : (
                <PostItem
                  post={post}
                  filesById={filesById}
                  codeHtmlsById={codeHtmlsByPostId[post.id] || {}}
                  paywallsByKey={paywallsByPostId[post.id] || {}}
                  lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                  onClick={handleClick}
                  onCommentClick={handleCommentOpen}
                  onImageClick={handleImageClick}
                  onRefreshFile={refreshFile}
                  showChannel={true}
                />
              )}
            </Link>
          ))}
          {(!posts || isLoading) && <PostSkeleton />}
          {posts?.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t.sideBar.feed.noFeed}
            </p>
          )}
          {observerTarget && (
            <div ref={observerTarget} className="relative bottom-200 h-px w-px" />
          )}
        </div>
      </div>
    </div>
  );
}
