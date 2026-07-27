import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  type LoaderFunctionArgs,
  type MetaFunction,
  useLoaderData,
} from 'react-router';

import { bookmarksPageLoader } from '~/.server/controllers/home/bookmarks.controller';
import { Button } from '~/components/ui/button';
import SearchInput from '~/components/ui/search-input';
import { useDebounce } from '~/hooks/use-debounce';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { mergeMeta } from '~/lib/meta';
import { cn, getPostPath } from '~/lib/utils';
import PostArticleItem from '~/routes/layouts/components/feed/post-article-item';
import PostItem from '~/routes/layouts/components/feed/post-item';
import PostPremiumItem from '~/routes/layouts/components/feed/post-premium-item';
import PostSkeleton from '~/routes/layouts/components/feed/post-skeleton';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore } from '~/stores/use-feed-store';
import { useFullscreenStore } from '~/stores/use-fullscreen-store';
import { useRootScrollStore } from '~/stores/use-root-scroll-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

export const loader = async (args: LoaderFunctionArgs) => {
  return bookmarksPageLoader(args);
};

export const meta: MetaFunction<typeof loader> = ({ loaderData, matches }) => {
  return mergeMeta({ t: loaderData.t, matches });
};

export default function BookmarksPage() {
  const { t, user } = useRootLoaderData();
  const { bookmarkPosts: initialBookmarkPosts } = useLoaderData<typeof loader>();

  const {
    bookmarkFeedsByKeyword,
    replaceBookmarkPosts,
    addBookmarkPosts,
    setBookmarkCursor,
    filesById,
    addFilesById,
    codeHtmlsByPostId,
    addCodeHtmlsByPostId,
    paywallsByPostId,
    addPaywallsByPostId,
    lockedPaywallsByPostId,
    addLockedPaywallsByPostId,
  } = useFeedStore();

  const { refreshFile } = useRefreshSignedFiles();
  const { handleImageClick } = useFullscreenStore();
  const { handleCommentOpen, setLoginOpen } = useSideMenuStore();

  // 검색어 쿼리
  const [queries, setQueries] = useQueries<{ keyword?: string }>();
  const isWaiting = useRef(false);
  const [text, setText] = useState(() =>
    queries.keyword ? decodeURIComponent(queries.keyword) : '',
  );
  useEffect(() => {
    isWaiting.current = true;
  }, [text]);

  // 검색어 디바운스
  const debounced = useDebounce(text, 1000);
  useEffect(() => {
    setQueries((params) => {
      if (debounced) params.set('keyword', debounced);
      else params.delete('keyword');
      return params;
    });
    setTimeout(() => {
      isWaiting.current = false;
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const bookmarkKeyword = queries.keyword ?? '';
  const activeFeed = bookmarkFeedsByKeyword[bookmarkKeyword];
  const bookmarkPosts = activeFeed?.posts ?? null;
  const bookmarkCursor = activeFeed?.cursor ?? null;
  const activeFeedLoaded = activeFeed?.loaded ?? false;
  const activeFeedStale = activeFeed?.stale ?? false;

  // 검색어 변경 시 스크롤 초기화
  useEffect(() => {
    const el = useRootScrollStore.getState().getRootEl();
    requestAnimationFrame(() => el?.scrollTo({ top: 0 }));
  }, [queries.keyword]);

  const [isLoading, setIsLoading] = useState(false);
  const inflightKeysRef = useRef<Set<string>>(new Set());

  // 글로벌 맵 머지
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

  // loader 초기값을 store에 hydrate
  useEffect(() => {
    if (!initialBookmarkPosts || !(initialBookmarkPosts instanceof Promise)) return;
    initialBookmarkPosts
      .then((data) => {
        if (!data.items) return;
        const keyword = queries.keyword ?? '';
        const existing = useFeedStore.getState().bookmarkFeedsByKeyword[keyword];
        if (existing?.loaded && !existing.stale) return;
        replaceBookmarkPosts(keyword, data.items);
        setBookmarkCursor(keyword, data.cursor ?? null);
        mergeGlobalMaps(data);
      })
      .catch((error) => console.error(error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBookmarkPosts, queries.keyword]);

  // 북마크 포스트 패치
  const fetchBookmarkPosts = async ({
    keyword,
    cursor,
  }: {
    keyword: string;
    cursor?: string | null;
  }) => {
    if (!user) return;
    const requestKey = `${keyword}::${cursor ?? 'first'}`;
    if (inflightKeysRef.current.has(requestKey)) return;
    inflightKeysRef.current.add(requestKey);
    setIsLoading(true);
    try {
      const { ok, data } = await postsList({
        onlyBookmarked: true,
        orderBy: 'latest-bookmark',
        limit: 40,
        ...(keyword && { keyword }),
        ...(cursor && { cursor }),
      });
      if (ok === false) {
        console.error(data.error?.message || 'Bookmark post list fetch failed');
        return;
      }
      if (!data.items) return;
      if (cursor) {
        addBookmarkPosts(keyword, data.items);
      } else {
        replaceBookmarkPosts(keyword, data.items);
      }
      setBookmarkCursor(keyword, data.cursor ?? null);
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

  // 활성 캐시가 없거나 stale이면 첫 페이지 재조회
  useEffect(() => {
    if (!user) return;
    if (activeFeedLoaded && !activeFeedStale) return;
    void fetchBookmarkPosts({ keyword: bookmarkKeyword });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bookmarkKeyword, activeFeedLoaded, activeFeedStale]);

  // 무한스크롤
  const moreBookmarkPosts = () => {
    if (!bookmarkCursor) return;
    void fetchBookmarkPosts({
      keyword: bookmarkKeyword,
      cursor: bookmarkCursor,
    });
  };
  const { observerTarget } = useObserver(bookmarkPosts ?? [], moreBookmarkPosts, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 스크롤 체크
  const SCROLL_THRESHOLD = 48;
  const [scrolled, setScrolled] = useState(false);
  const rootEl = useRootScrollStore((s) => s.rootEl);
  useEffect(() => {
    if (!rootEl) return;
    const handleScroll = () => {
      const scrollTop = rootEl.scrollTop;
      setScrolled((prev) => {
        if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
        if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
        return prev;
      });
    };
    handleScroll();
    rootEl.addEventListener('scroll', handleScroll, { passive: true });
    return () => rootEl.removeEventListener('scroll', handleScroll);
  }, [rootEl]);

  const emptyMessage = useMemo(() => {
    if (isLoading) return null;
    if (queries?.keyword && bookmarkPosts?.length === 0)
      return t.bookmark.sheet.noBookmarksInKeyword;
    if (bookmarkPosts?.length === 0) return t.bookmark.sheet.noBookmarks;
    return null;
  }, [isLoading, bookmarkPosts, t, queries.keyword]);

  // 페이지 벗어날 때 스크롤 복원 요청
  useEffect(() => {
    return () => {
      useFeedStore.getState().requestRestoreListScroll();
    };
  }, []);

  return (
    <div className="flex h-full w-full justify-center">
      <div className="@container relative bottom-3 flex h-full w-full max-w-142 flex-col gap-8">
        {user && (
          <div
            className={cn(
              'top-0 z-10 rounded-md bg-background-home px-4 pt-5 transition-shadow duration-75 t:sticky t:px-0 t:pt-3.5',
              {
                'shadow-[0_8px_14px_-6px_var(--border)] dark:shadow-[0_14px_20px_-8px_var(--background)]':
                  scrolled,
              },
            )}
          >
            <SearchInput
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.bookmark.sheet.searchPlaceholder}
            />
          </div>
        )}

        <div className="flex h-full w-full flex-col gap-8">
          {user &&
            bookmarkPosts?.map((post) => (
              <Link key={post.id} to={getPostPath(post)}>
                {post.accessMode === 'PREMIUM' ? (
                  <PostPremiumItem
                    post={post}
                    paywallsByKey={paywallsByPostId[post.id] || {}}
                    lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                    onCommentClick={handleCommentOpen}
                    showChannel={true}
                  />
                ) : post.type === 'ARTICLE' && post.thumbnailFile ? (
                  <PostArticleItem
                    post={post}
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
                    onCommentClick={handleCommentOpen}
                    onImageClick={handleImageClick}
                    onRefreshFile={refreshFile}
                    showChannel={true}
                  />
                )}
              </Link>
            ))}
          {!user && (
            <div className="mt-12 flex flex-col items-center justify-center gap-4">
              <p className="text-sm text-muted-foreground/90">
                {t.bookmark.sheet.needLogin}
              </p>
              <Button
                variant="secondary"
                size="lg"
                className="text-sm"
                onClick={() => setLoginOpen(true)}
              >
                {t.header.login.loginShort}
              </Button>
            </div>
          )}
          {user && (!bookmarkPosts || isLoading) && <PostSkeleton />}
          {user && bookmarkPosts?.length === 0 && !isLoading && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
          {observerTarget && bookmarkCursor && (
            <div ref={observerTarget} className="relative bottom-200 h-px w-px" />
          )}
        </div>
      </div>
    </div>
  );
}
