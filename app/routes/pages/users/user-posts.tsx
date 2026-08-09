import { XIcon } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, type LoaderFunctionArgs, type MetaFunction } from 'react-router';

import { userPostsLoader } from '~/.server/controllers/users/user-posts.controller';
import SearchDialog from '~/components/elements/search-dialog';
import { Button } from '~/components/ui/button';
import { useFeedPendingScrollAdjust } from '~/hooks/use-feed/use-feed-new-posts-scroll';
import useMainFeedList from '~/hooks/use-feed/use-main-feed-list';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { mergeMeta } from '~/lib/meta';
import { restoreScrollWithRetry, scrollToInstant } from '~/lib/scroll';
import { cn, getPostPath, interpolate } from '~/lib/utils';
import PostArticleItem from '~/routes/layouts/components/feed/post-article-item';
import PostItem from '~/routes/layouts/components/feed/post-item';
import PostPremiumItem from '~/routes/layouts/components/feed/post-premium-item';
import PostSkeleton from '~/routes/layouts/components/feed/post-skeleton';
import EditProfileDialog from '~/routes/layouts/components/header/components/user-form/edit-profile-dialog';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import {
  useFeedStore,
  userFeedKey,
  userPostsSheetFeedKey,
} from '~/stores/use-feed-store';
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
  const { t } = useRootLoaderData();
  const { handle, authorData, pinnedPosts, t: pageT } = useUserPostsLoaderData();
  const baseFeedKey = userFeedKey(handle);

  useUserPostsFeed();
  useMainFeedList(baseFeedKey);

  const [queries, setQueries] = useQueries<{ keyword?: string }>();
  const [text, setText] = useState(() =>
    queries.keyword ? decodeURIComponent(queries.keyword) : '',
  );

  const userKeyword = queries.keyword ?? '';
  const feedKey = userPostsSheetFeedKey(handle, userKeyword);

  const {
    userFeeds,
    addUserPosts,
    setUserFeed,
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
  const activeFeedLoaded = userState?.loaded ?? false;

  useFeedPendingScrollAdjust(posts, ['root']);

  const handleClick = () => {
    const scrollTop = useRootScrollStore.getState().getScrollTop();
    useFeedStore.getState().setListScroll(baseFeedKey, scrollTop);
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
  const inflightKeysRef = useRef<Set<string>>(new Set());

  const fetchUserPosts = async ({
    keyword,
    cursor,
  }: {
    keyword: string;
    cursor?: string | null;
  }) => {
    const currentFeedKey = userPostsSheetFeedKey(handle, keyword);
    const requestKey = `${currentFeedKey}::${cursor ?? 'first'}`;
    if (inflightKeysRef.current.has(requestKey)) return;
    inflightKeysRef.current.add(requestKey);
    setIsLoading(true);
    try {
      const { ok, data } = await postsList({
        authorId: authorData.id,
        orderBy: 'desc',
        limit: 40,
        ...(keyword && { keyword }),
        ...(cursor && { cursor }),
      });
      if (ok === false) {
        console.error(data.error?.message || 'Post list fetch failed');
        return;
      }
      if (!data.items) return;
      if (cursor) {
        addUserPosts(currentFeedKey, data.items);
      } else {
        setUserFeed(currentFeedKey, {
          posts: data.items,
          cursor: data.cursor ?? null,
          loaded: true,
        });
      }
      setUserCursor(currentFeedKey, data.cursor ?? null);
      mergeGlobalMaps(data);
    } catch (error) {
      console.error(error);
    } finally {
      inflightKeysRef.current.delete(requestKey);
      if (inflightKeysRef.current.size === 0) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!userKeyword) return;
    if (activeFeedLoaded) return;
    void fetchUserPosts({ keyword: userKeyword });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKeyword, activeFeedLoaded, handle]);

  useEffect(() => {
    const el = useRootScrollStore.getState().getRootEl();
    requestAnimationFrame(() => el?.scrollTo({ top: 0 }));
  }, [queries.keyword]);

  const morePostsList = () => {
    if (isLoading || !postsCursor) return;
    if (userKeyword) {
      void fetchUserPosts({ keyword: userKeyword, cursor: postsCursor });
      return;
    }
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
        addUserPosts(baseFeedKey, data.items);
        setUserCursor(baseFeedKey, data.cursor || null);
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
    const top = feedStore.getListScroll(baseFeedKey);
    feedStore.consumeRestoreListScroll();
    if (!el) return;
    scrollToInstant(el, top);
    if (top <= 0) return;
    restoreScrollWithRetry(el, top, {
      maxAttempts: 12,
      tolerance: 2,
    });
  }, [shouldRestoreListScroll, baseFeedKey]);

  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  const emptyMessage = useMemo(() => {
    if (isLoading) return null;
    if (userKeyword && posts?.length === 0) return t.userPosts.sheet.noSearchResults;
    return t.sideBar.feed.noFeed;
  }, [isLoading, userKeyword, posts, t]);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const handleEditProfileOpen = () => {
    setEditProfileOpen(true);
  };

  const [searchOpen, setSearchOpen] = useState(false);
  const handleSearchOpen = () => {
    setSearchOpen(true);
  };

  const handleSearch = (keyword: string) => {
    setQueries((params) => {
      if (keyword) params.set('keyword', keyword);
      else params.delete('keyword');
      return params;
    });
    setText(keyword);
    setSearchOpen(false);
  };

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-2 flex h-full w-full max-w-130 flex-col gap-5">
        <UserPostsHeader
          authorData={authorData}
          onEditProfile={handleEditProfileOpen}
          onSearchOpen={handleSearchOpen}
        />

        {authorData.bio && (
          <p className="line-clamp-4 px-4 pb-2 text-[15px] text-foreground/80">
            {authorData.bio}
          </p>
        )}

        {text && (
          <div className="ml-4 flex items-center gap-1">
            <p className="py-0.5 font-medium wrap-break-word text-foreground/70">
              {interpolate(pageT.search.resultsFor, { query: `"${text}"` })}
            </p>
            <Button variant="ghost" size="icon-sm-fit" onClick={() => handleSearch('')}>
              <XIcon className="size-4 text-muted-foreground" />
            </Button>
          </div>
        )}

        {!userKeyword && (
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
        )}

        <div className="flex h-full w-full flex-col gap-8">
          {posts?.map((post) => (
            <Link key={post.id} to={getPostPath(post)}>
              {post.accessMode === 'PREMIUM' ? (
                <PostPremiumItem
                  post={post}
                  paywallsByKey={paywallsByPostId[post.id] || {}}
                  lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                  onClick={handleClick}
                  onCommentClick={handleCommentOpen}
                  showChannel={true}
                />
              ) : post.type === 'ARTICLE' && post.thumbnailFile ? (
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
          {posts?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
          {observerTarget && postsCursor && (
            <div ref={observerTarget} className="relative bottom-200 h-px w-px" />
          )}
        </div>
      </div>

      <EditProfileDialog
        profileUser={authorData}
        open={editProfileOpen}
        onOpenChange={setEditProfileOpen}
      />

      <SearchDialog
        title={pageT.search.title}
        placeholder={pageT.search.placeholder}
        key={searchOpen ? text : 'closed'}
        open={searchOpen}
        onOpenChange={setSearchOpen}
        initialKeyword={text}
        onSearch={handleSearch}
      />
    </div>
  );
}
