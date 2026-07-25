import { startTransition, useEffect, useMemo, useRef, useState } from 'react';

import type { SafePost } from '~/common/types/data.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { useDebounce } from '~/hooks/use-debounce';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { cn } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import FeedArticleItem from '../../../side-bar/feed/components/feed-posts/components/feed-article-item';
import FeedPostItem from '../../../side-bar/feed/components/feed-posts/components/feed-post-item';
import FeedPostSkeleton from '../../../side-bar/feed/components/feed-posts/components/feed-post-skeleton';
import FeedPremiumItem from '../../../side-bar/feed/components/feed-posts/components/feed-premium-item';
import PostCommentsDialog from '../../../side-bar/feed/components/feed-posts/components/post-comments/post-comments-dialog';
import PostCommentsDrawer from '../../../side-bar/feed/components/feed-posts/components/post-comments/post-comments-drawer';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
}

export default function BookmarkSheetContent({ open, onOpenChange, className }: Props) {
  const { t, user } = useRootLoaderData();
  const scrollRef = useRef<HTMLDivElement>(null);
  const isDesktop = useDesktopQuery();

  const {
    setPost,
    addPaywallsByKey,
    addLockedPaywallsByKey,
    bookmarkKeyword,
    setBookmarkKeyword,
    bookmarkFeedsByKeyword,
    replaceBookmarkPosts,
    addBookmarkPosts,
    setBookmarkCursor,
    findPostById,
    filesById,
    addFilesById,
    codeHtmlsByPostId,
    addCodeHtmlsByPostId,
    paywallsByPostId,
    addPaywallsByPostId,
    lockedPaywallsByPostId,
    addLockedPaywallsByPostId,
  } = useFeedStore();

  const [text, setText] = useState(bookmarkKeyword);
  const debounced = useDebounce(text, 300);
  const [isLoading, setIsLoading] = useState(false);
  const inflightKeysRef = useRef<Set<string>>(new Set());
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [commentPost, setCommentPost] = useState<SafePost | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const [fullscreenFileId, setFullscreenFileId] = useState<string | null>(null);
  const activeFeed = bookmarkFeedsByKeyword[bookmarkKeyword];
  const activePosts = activeFeed?.posts ?? null;
  const activeCursor = activeFeed?.cursor ?? null;
  const activeFeedLoaded = activeFeed?.loaded ?? false;
  const activeFeedStale = activeFeed?.stale ?? false;
  const selectedFeedPost = useMemo(
    () => (commentPost ? (findPostById(commentPost.id) ?? commentPost) : null),
    [commentPost, findPostById],
  );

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

  const { handleTabChange } = useSideBarStore();
  const handleClick = (post: SafePost) => {
    onOpenChange(false);
    setPost(post);
    addPaywallsByKey(paywallsByPostId[post.id] || {});
    addLockedPaywallsByKey(lockedPaywallsByPostId[post.id] || {});
    handleTabChange(SideBarTab.FEED, true);
  };

  const handleCommentOpen = (post: SafePost) => {
    setCommentPost(post);
    setCommentDialogOpen(true);
  };

  const handleImageClick = ({ url, fileId }: { url: string; fileId: string }) => {
    setFullscreenSrc(url);
    setFullscreenFileId(fileId);
    setFullscreen(true);
  };
  const { fetchRefreshedFiles, refreshFile } = useRefreshSignedFiles();
  const handleRefreshFullscreenUrl = async () => {
    if (!fullscreenFileId) return;
    const response = await fetchRefreshedFiles([fullscreenFileId]);
    if (response.ok === false) return;
    if (response.data.filesById) {
      const refreshed = response.data.filesById[fullscreenFileId];
      const nextUrl =
        refreshed?.renderCache?.original?.url || refreshed?.publicUrl || fullscreenSrc;
      if (nextUrl) {
        setFullscreenSrc(nextUrl);
      }
    }
  };

  const moreBookmarkPosts = () => {
    if (!activeCursor) return;
    void fetchBookmarkPosts({
      keyword: bookmarkKeyword,
      cursor: activeCursor,
    });
  };
  const { observerTarget } = useObserver(activePosts ?? [], moreBookmarkPosts, {
    threshold: 1,
    rootMargin: '50px',
  });

  // 검색어 변경 시 활성 쿼리 전환
  useEffect(() => {
    if (!open) return;

    if (bookmarkKeyword !== debounced) {
      setBookmarkKeyword(debounced);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: 0 });
      });
    }
  }, [bookmarkKeyword, debounced, open, setBookmarkKeyword]);

  // 활성 캐시가 없거나 stale이면 첫 페이지 재조회
  useEffect(() => {
    if (!open || !user) return;
    if (activeFeedLoaded && !activeFeedStale) return;
    void fetchBookmarkPosts({ keyword: bookmarkKeyword });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user, bookmarkKeyword, activeFeedLoaded, activeFeedStale]);

  // 시트를 닫으면 검색어만 초기화하고 빈 키워드 캐시는 유지
  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setText('');
        setBookmarkKeyword('');
      });
    }
  }, [open, setBookmarkKeyword]);

  const emptyMessage = t.bookmark.sheet.noBookmarks;

  // 스크롤 체크
  const SCROLL_THRESHOLD = 48;
  const [scrolled, setScrolled] = useState(false);
  const handleScroll = () => {
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    setScrolled((prev) => {
      if (scrollTop > SCROLL_THRESHOLD && !prev) return true;
      if (scrollTop <= SCROLL_THRESHOLD && prev) return false;
      return prev;
    });
  };

  return (
    <SheetContent className="max-h-[calc(100dvh-32px)] w-[calc(100vw-1rem)] -translate-x-2 bg-input pt-6 pb-3 t:max-w-140! t:pb-6">
      <div
        className={cn(
          'scroll-stable flex h-full flex-col justify-start gap-5 overflow-y-auto bg-input px-3 t:px-6',
          className,
        )}
        ref={scrollRef}
        onScroll={handleScroll}
      >
        <div className="px-2 t:px-0">
          <SheetTitle>{t.bookmark.sheet.title}</SheetTitle>
          <SheetDescription>{t.bookmark.sheet.description}</SheetDescription>
        </div>
        <div
          className={cn(
            'sticky top-0 z-10 rounded-md bg-input pt-3.5 transition-shadow duration-75',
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
        <div className="flex flex-col gap-3 pb-1">
          {activePosts?.map((post) =>
            post.accessMode === 'PREMIUM' ? (
              <FeedPremiumItem
                key={post.id}
                post={post}
                paywallsByKey={paywallsByPostId[post.id] || {}}
                lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                onClick={handleClick}
                onCommentClick={handleCommentOpen}
                className="rounded-lg t:rounded-xl"
              />
            ) : post.type === 'ARTICLE' && post.thumbnailFile ? (
              <FeedArticleItem
                key={post.id}
                post={post}
                onClick={handleClick}
                onCommentClick={handleCommentOpen}
                className="rounded-lg t:rounded-xl"
              />
            ) : (
              <FeedPostItem
                key={post.id}
                post={post}
                filesById={filesById}
                codeHtmlsById={codeHtmlsByPostId[post.id] || {}}
                paywallsByKey={paywallsByPostId[post.id] || {}}
                lockedPaywallsByKey={lockedPaywallsByPostId[post.id] || {}}
                onClick={handleClick}
                onCommentClick={handleCommentOpen}
                onImageClick={handleImageClick}
                onRefreshFile={refreshFile}
                showChannel
                className="rounded-lg t:rounded-xl"
              />
            ),
          )}
          {(!activePosts || isLoading) && <FeedPostSkeleton />}
          {activePosts?.length === 0 && !isLoading && (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
          {observerTarget && activeCursor && (
            <div ref={observerTarget} className="h-px w-px" />
          )}
        </div>
      </div>

      {isDesktop ? (
        <PostCommentsDialog
          open={commentDialogOpen}
          onOpenChange={setCommentDialogOpen}
          post={selectedFeedPost || undefined}
          filesById={filesById}
          codeHtmlsById={codeHtmlsByPostId[selectedFeedPost?.id || ''] || {}}
          paywallsByKey={paywallsByPostId[selectedFeedPost?.id || ''] || {}}
          lockedPaywallsByKey={lockedPaywallsByPostId[selectedFeedPost?.id || ''] || {}}
          onImageClick={handleImageClick}
          onRefreshFile={refreshFile}
        />
      ) : (
        <PostCommentsDrawer
          open={commentDialogOpen}
          onOpenChange={setCommentDialogOpen}
          post={selectedFeedPost || undefined}
        />
      )}

      <ImageFullscreen
        open={fullscreen}
        onOpenChange={setFullscreen}
        src={fullscreenSrc || ''}
        refreshUrl={handleRefreshFullscreenUrl}
      />
    </SheetContent>
  );
}
