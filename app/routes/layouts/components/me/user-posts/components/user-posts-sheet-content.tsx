import { startTransition, useEffect, useMemo, useRef, useState } from 'react';

import type { AuthorPreview, SafePost } from '~/common/types/data.types';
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
import { userPostsData } from '~/lib/api/users/user-posts-data.api';
import { cn, interpolate, toComma } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import { useFeedStore, userPostsSheetFeedKey } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

import FeedPostItem from '../../../side-bar/feed/components/feed-posts/components/feed-post-item';
import FeedPostSkeleton from '../../../side-bar/feed/components/feed-posts/components/feed-post-skeleton';
import PostCommentsDialog from '../../../side-bar/feed/components/feed-posts/components/post-comments/post-comments-dialog';
import PostCommentsDrawer from '../../../side-bar/feed/components/feed-posts/components/post-comments/post-comments-drawer';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handle: string;
  className?: string;
}

export default function UserPostsSheetContent({
  open,
  onOpenChange,
  handle,
  className,
}: Props) {
  const { t } = useRootLoaderData();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [, setQueries] = useQueries<{ post?: string }>();
  const isDesktop = useDesktopQuery();

  const {
    setPost,
    addPaywallsByKey,
    addLockedPaywallsByKey,
    userFeeds,
    setUserFeed,
    addUserPosts,
    setUserCursor,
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

  const [authorData, setAuthorData] = useState<AuthorPreview | null>(null);
  const [authorLoading, setAuthorLoading] = useState(false);
  const [authorError, setAuthorError] = useState(false);
  const [text, setText] = useState('');
  const [keyword, setKeyword] = useState('');
  const debounced = useDebounce(text, 300);
  const [isLoading, setIsLoading] = useState(false);
  const inflightKeysRef = useRef<Set<string>>(new Set());
  const [commentDialogOpen, setCommentDialogOpen] = useState(false);
  const [commentPost, setCommentPost] = useState<SafePost | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenSrc, setFullscreenSrc] = useState<string | null>(null);
  const [fullscreenFileId, setFullscreenFileId] = useState<string | null>(null);
  const handleRef = useRef(handle);
  handleRef.current = handle;

  const feedKey = userPostsSheetFeedKey(handle, keyword);
  const activeFeed = userFeeds[feedKey];
  const activePosts = activeFeed?.posts ?? null;
  const activeCursor = activeFeed?.cursor ?? null;
  const activeFeedLoaded = activeFeed?.loaded ?? false;
  const authorReady = authorData?.handle === handle;
  const isFeedCacheValid =
    activeFeedLoaded &&
    (!activePosts?.length || activePosts[0]?.author?.handle === handle);
  const displayPosts = authorReady ? activePosts : null;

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

  const fetchUserPosts = async ({ cursor }: { cursor?: string | null }) => {
    if (!authorData || authorData.handle !== handle) return;
    const requestHandle = handle;
    const authorId = authorData.id;
    const currentFeedKey = userPostsSheetFeedKey(requestHandle, keyword);
    const requestKey = `${currentFeedKey}::${cursor ?? 'first'}`;
    if (inflightKeysRef.current.has(requestKey)) return;
    inflightKeysRef.current.add(requestKey);
    setIsLoading(true);
    try {
      const { ok, data } = await postsList({
        authorId,
        orderBy: 'desc',
        limit: 40,
        ...(keyword && { keyword }),
        ...(cursor && { cursor }),
      });
      if (handleRef.current !== requestHandle) return;
      if (ok === false) {
        console.error(data.error?.message || 'User post list fetch failed');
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

  const { handleTabChange } = useSideBarStore();
  const handleClick = (post: SafePost) => {
    onOpenChange(false);
    setQueries((params) => {
      params.delete('news');
      params.set('post', post.id);
      return params;
    });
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

  const moreUserPosts = () => {
    if (!activeCursor || isLoading) return;
    void fetchUserPosts({ cursor: activeCursor });
  };

  const { observerTarget } = useObserver(displayPosts ?? [], moreUserPosts, {
    threshold: 1,
    rootMargin: '50px',
  });

  useEffect(() => {
    if (!open || !handle) return;
    let cancelled = false;
    setAuthorLoading(true);
    setAuthorError(false);
    setAuthorData(null);
    void userPostsData({ handle })
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok === false) {
          setAuthorError(true);
          return;
        }
        setAuthorData(data.authorData);
      })
      .catch((error) => {
        if (!cancelled) {
          console.error(error);
          setAuthorError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthorLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, handle]);

  useEffect(() => {
    if (!open) return;
    if (keyword !== debounced) {
      setKeyword(debounced);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: 0 });
      });
    }
  }, [debounced, keyword, open]);

  useEffect(() => {
    if (!open || !authorReady) return;
    if (isFeedCacheValid) return;
    void fetchUserPosts({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, authorReady, feedKey, isFeedCacheValid]);

  useEffect(() => {
    if (!open) {
      startTransition(() => {
        setText('');
        setKeyword('');
      });
    }
  }, [open]);

  const emptyMessage = authorError
    ? t.userPosts.sheet.userNotFound
    : keyword
      ? t.userPosts.sheet.noSearchResults
      : t.userPosts.sheet.noPosts;

  const showSkeleton = authorLoading || !authorReady || !displayPosts || isLoading;

  return (
    <SheetContent
      className={cn(
        'flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col justify-between gap-5 bg-input p-6 t:max-w-140!',
        className,
      )}
    >
      <div>
        <SheetTitle>{authorData?.displayName ?? t.userPosts.sheet.title}</SheetTitle>
        <SheetDescription className="hidden t:block">
          {authorData
            ? interpolate(t.userPosts.sheet.description, {
                handle: authorData.handle,
                count: toComma(authorData.postCount || 0),
              })
            : t.userPosts.sheet.descriptionFallback}
        </SheetDescription>
      </div>
      <div className="flex gap-2">
        <SearchInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.userPosts.sheet.searchPlaceholder}
          disabled={authorLoading || authorError || !authorData}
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
          {displayPosts?.map((post) => (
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
          {showSkeleton && <FeedPostSkeleton />}
          {!authorError && displayPosts?.length === 0 && !isLoading && authorReady && (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
          {authorError && !authorLoading && (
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
