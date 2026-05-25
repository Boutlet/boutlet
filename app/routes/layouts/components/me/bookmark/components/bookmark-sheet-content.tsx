import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import type { SafePost } from '~/common/types/data.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import { ScrollArea } from '~/components/ui/scroll-area';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { useDebounce } from '~/hooks/use-debounce';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import { cn } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore } from '~/stores/use-feed-store';

import FeedPostItem from '../../../side-bar/feed/components/feed-posts/components/feed-post-item';
import FeedPostSkeleton from '../../../side-bar/feed/components/feed-posts/components/feed-post-skeleton';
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
  const [, setQueries] = useQueries<{ post?: string }>();
  const isDesktop = useDesktopQuery();

  const {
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
        orderBy: 'desc',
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

  const handleClick = (post: SafePost) => {
    flushSync(() => {
      onOpenChange(false);
      setQueries((params) => {
        params.delete('news');
        params.set('post', post.id);
        return params;
      });
    });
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

  // 검색어 변경 시 활성 쿼리 전환 및 필요 시 첫 페이지 요청
  useEffect(() => {
    if (!open) return;

    setBookmarkKeyword(debounced);
    const cachedFeed = useFeedStore.getState().bookmarkFeedsByKeyword[debounced];
    if (!cachedFeed?.loaded) {
      void fetchBookmarkPosts({ keyword: debounced });
    }

    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: 0 });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, open]);

  // 시트를 닫으면 검색어만 초기화하고 빈 키워드 캐시는 유지
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        const currentKeyword = useFeedStore.getState().bookmarkKeyword;
        const cachedFeed = useFeedStore.getState().bookmarkFeedsByKeyword[currentKeyword];
        if (!cachedFeed?.loaded) {
          void fetchBookmarkPosts({ keyword: currentKeyword });
        }
      });
    } else {
      startTransition(() => {
        setText('');
        setBookmarkKeyword('');
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const emptyMessage = t.sideBar.feed.noFeed;

  return (
    <SheetContent
      className={cn(
        'flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 p-6 t:max-w-140!',
        className,
      )}
    >
      <div>
        <SheetTitle>{t.bookmark.sheet.title}</SheetTitle>
        <SheetDescription className="hidden t:block">
          {t.bookmark.sheet.description}
        </SheetDescription>
      </div>
      <div className="flex gap-2">
        <SearchInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.bookmark.sheet.searchPlaceholder}
        />
      </div>

      <ScrollArea
        ref={scrollRef}
        className={cn(
          'relative h-[calc(100dvh-400px)] w-full shrink grow t:h-[calc(100vh-500px)]',
          'before:pointer-events-none before:absolute before:inset-0 before:z-[-1] before:rounded-xl before:content-[""]',
        )}
      >
        <div className="flex flex-col gap-3 pb-1">
          {activePosts?.map((post) => (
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
            />
          ))}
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
      </ScrollArea>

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
