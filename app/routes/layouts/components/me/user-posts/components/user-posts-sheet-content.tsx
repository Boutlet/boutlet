import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';

import type { AuthorPreview, SafePost } from '~/common/types/data.types';
import ImageFullscreen from '~/components/dialogs/image-fullscreen';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import SearchInput from '~/components/ui/search-input';
import { SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet';
import { Skeleton } from '~/components/ui/skeleton';
import { useDebounce } from '~/hooks/use-debounce';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useQueries from '~/hooks/use-queries';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { postsList } from '~/lib/api/posts/posts-list.api';
import {
  type UserPinnedPostsBundle,
  userPostsData,
} from '~/lib/api/users/user-posts-data.api';
import { cn, interpolate, toComma } from '~/lib/utils';
import { useRefreshSignedFiles } from '~/routes/layouts/components/post/renderer/hooks/use-refresh-signed-files';
import UserPinnedPosts from '~/routes/pages/users/components/user-pinned-posts';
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
  const [pinnedPosts, setPinnedPosts] = useState<UserPinnedPostsBundle | null>(null);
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
    const requestHandle = handle;
    let cancelled = false;
    setAuthorLoading(true);
    setAuthorError(false);
    setAuthorData(null);
    setPinnedPosts(null);
    void userPostsData({ handle: requestHandle })
      .then(({ ok, data }) => {
        if (cancelled || handleRef.current !== requestHandle) return;
        if (ok === false) {
          setAuthorError(true);
          return;
        }
        setAuthorData(data.authorData);
        setPinnedPosts(data.pinnedPosts);
        mergeGlobalMaps(data.pinnedPosts);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        <div className="space-y-2.5">
          <div className="flex w-full items-end gap-3 px-2 t:px-0">
            <Avatar
              src={
                authorData?.currentAvatar?.renderCache?.derivatives?.md?.url ||
                authorData?.currentAvatar?.renderCache?.original?.url
              }
              fallback={
                authorData?.currentAvatar?.renderCache?.original?.blurhash ? (
                  <AvatarBlurhash
                    hash={authorData.currentAvatar.renderCache.original.blurhash}
                  />
                ) : authorData?.handle ? (
                  <DefaultProfileAvatar handle={authorData.handle} />
                ) : (
                  <CgProfile className="text-muted-foreground/90" />
                )
              }
              className="size-12 rounded-xl"
            />
            <div>
              {authorData?.displayName ? (
                <SheetTitle>
                  {authorData?.displayName}
                  <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                    @{authorData.handle}
                  </span>
                </SheetTitle>
              ) : (
                <Skeleton className="mt-1 h-4 w-26" />
              )}
              {authorData ? (
                <SheetDescription>
                  {authorData
                    ? interpolate(t.userPosts.sheet.description, {
                        count: toComma(authorData.postCount || 0),
                      })
                    : t.userPosts.sheet.descriptionFallback}
                </SheetDescription>
              ) : (
                <Skeleton className="mt-2 h-4 w-20" />
              )}
            </div>
          </div>
          {authorData?.bio && (
            <p className="line-clamp-4 text-sm text-muted-foreground">
              {authorData?.bio}
            </p>
          )}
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
            placeholder={t.userPosts.sheet.searchPlaceholder}
            disabled={authorLoading || authorError || !authorData}
          />
        </div>

        <div className="flex flex-col gap-3 pb-1">
          {authorReady && pinnedPosts?.items?.length ? (
            <UserPinnedPosts
              authorData={authorData}
              pinnedPosts={pinnedPosts}
              onImageClick={handleImageClick}
              onRefreshFile={refreshFile}
              onPostClick={handleClick}
              className={cn('mt-1.5', {
                'px-4 pb-2': pinnedPosts.items.length === 1,
              })}
              itemClassName={cn('max-h-[140px] w-[240px] bg-background!', {
                'max-h-[240px] w-[260px] t:w-[460px]': pinnedPosts.items.length === 1,
              })}
            />
          ) : null}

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
              className="rounded-lg t:rounded-xl"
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
