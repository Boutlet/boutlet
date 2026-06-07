import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { userPostsLoader } from '~/.server/controllers/users/user-posts.controller';
import { useFeedPendingScrollAdjust } from '~/hooks/use-feed/use-feed-new-posts-scroll';
import useMainFeedList from '~/hooks/use-feed/use-main-feed-list';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { mergeMeta } from '~/lib/meta';
import { restoreScrollWithRetry, scrollToInstant } from '~/lib/scroll';
import { cn, getPostPath } from '~/lib/utils';
import PostItem from '~/routes/layouts/components/feed/post-item';
import PostSkeleton from '~/routes/layouts/components/feed/post-skeleton';
import EditProfileDialog from '~/routes/layouts/components/header/components/user-form/edit-profile-dialog';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore, userFeedKey } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import UserPinnedPosts from './components/user-pinned-posts';
import UserPostsHeader from './components/user-posts-header';
import useUserPostsFeed from './hooks/use-user-posts-feed';
import useUserPostsLoaderData from './hooks/use-user-posts-loader-data';

export const loader = async (args: LoaderFunctionArgs) => {
  return userPostsLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  const mergedMeta = mergeMeta({ t: loaderData.t, matches });
  const withoutTitle = mergedMeta.filter((d) => !('title' in d));
  const withoutDescription = withoutTitle.filter(
    (d) => !('name' in d && d.name === 'description'),
  );
  return [
    ...withoutDescription,
    {
      title: loaderData.authorData?.displayName
        ? `${loaderData.authorData.displayName} | ${loaderData.t.meta.title}`
        : loaderData.t.meta.title,
    },
    {
      name: 'description',
      content: loaderData.authorData?.bio || loaderData.t.meta.description,
    },
  ];
};

export default function UserPostsPage() {
  const { t, user } = useRootLoaderData();
  const { handle, authorData, pinnedPosts } = useUserPostsLoaderData();
  const feedKey = userFeedKey(handle);

  useUserPostsFeed();
  useMainFeedList(feedKey);

  const {
    userFeeds,
    addUserPosts,
    setUserCursor,
    filesById,
    addFilesById,
    codeHtmlsByPostId,
    addCodeHtmlsByPostId,
    paywallsByPostId,
    addPaywallsByPostId,
    lockedPaywallsByPostId,
    addLockedPaywallsByPostId,
    shouldRestoreListScroll,
  } = useFeedStore();
  const { refreshFile } = useRefreshSignedFiles();
  const { handleImageClick } = useFullscreenStore();
  const { handleCommentOpen } = useSideMenuStore();

  const userState = userFeeds[feedKey];
  const posts = useMemo(() => userState?.posts || null, [userState]);
  const postsCursor = useMemo(() => userState?.cursor || null, [userState]);

  useFeedPendingScrollAdjust(posts, ['root']);

  const canPin = user?.id === authorData.id;

  const handleClick = () => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    useFeedStore.getState().setListScroll(feedKey, scrollTop);
  };

  const mergeGlobalMaps = (data: {
    filesById?: typeof filesById;
    codeHtmlsByPostId?: typeof codeHtmlsByPostId;
    paywallsByPostId?: typeof paywallsByPostId;
    lockedPaywallsByPostId?: typeof lockedPaywallsByPostId;
  }) => {
    if (data.filesById) addFilesById(data.filesById);
    if (data.codeHtmlsByPostId) addCodeHtmlsByPostId(data.codeHtmlsByPostId);
    if (data.paywallsByPostId) addPaywallsByPostId(data.paywallsByPostId);
    if (data.lockedPaywallsByPostId) {
      addLockedPaywallsByPostId(data.lockedPaywallsByPostId);
    }
  };

  const [isLoading, setIsLoading] = useState(false);
  const morePostsList = () => {
    if (isLoading || !postsCursor) return;
    setIsLoading(true);
    postsList({
      authorId: authorData.id,
      orderBy: 'desc',
      limit: 40,
      cursor: postsCursor,
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Post list fetch failed');
        }
        if (!data.items) return;
        addUserPosts(feedKey, data.items);
        setUserCursor(feedKey, data.cursor || null);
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

  useLayoutEffect(() => {
    if (!shouldRestoreListScroll) return;
    const feedStore = useFeedStore.getState();
    const rootStore = useRootScrollStore.getState();
    const el = rootStore.getRootEl();
    const top = feedStore.getListScroll(feedKey);
    feedStore.consumeRestoreListScroll();
    if (!el) return;
    scrollToInstant(el, top);
    if (top <= 0) return;
    restoreScrollWithRetry(el, top, {
      maxAttempts: 12,
      tolerance: 2,
    });
  }, [shouldRestoreListScroll, feedKey]);

  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const handleEditProfileOpen = () => {
    setEditProfileOpen(true);
  };

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-2 flex h-full w-full max-w-142 flex-col gap-5">
        <UserPostsHeader authorData={authorData} onEditProfile={handleEditProfileOpen} />

        {authorData.bio && (
          <p className="line-clamp-4 px-4 pb-2 text-[15px] text-foreground/80">
            {authorData.bio}
          </p>
        )}

        <UserPinnedPosts
          onImageClick={handleImageClick}
          onRefreshFile={refreshFile}
          className={cn('mt-1.5', {
            'px-4 pb-2': pinnedPosts?.items?.length === 1,
          })}
          itemClassName={cn('max-h-[140px]', {
            'max-h-[240px] w-[536px]': pinnedPosts?.items?.length === 1,
          })}
        />

        <div className="flex h-full w-full flex-col gap-8 px-1">
          {posts?.map((post) => (
            <Link key={post.id} to={getPostPath(post)}>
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
                canPin={canPin}
                pinScope="user"
                showChannel={true}
              />
            </Link>
          ))}
          {(!posts || isLoading) && <PostSkeleton />}
          {posts?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {t.sideBar.feed.noFeed}
            </p>
          )}
          {observerTarget && (
            <div ref={observerTarget} className="relative bottom-200 h-px w-px" />
          )}
        </div>
      </div>

      <EditProfileDialog open={editProfileOpen} onOpenChange={setEditProfileOpen} />
    </div>
  );
}
