import { Loader, XIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';

import type { SafeComment, SafePost, SafeReplyComment } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { BlurFadeIn, BlurFadeInPlayableContent } from '~/components/motion/blur-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, debounce, interpolate } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type { RenderFilesById } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import CommentFlagDialog from '../post-modals/comment-flag-dialog';
import CommentRemoveAlert from '../post-modals/comment-remove-alert';
import { findMentionUsers } from './apis/comment-mention-api';
import { commentsList, createComment } from './apis/comments-api';
// import FeedCommentFlagDialog from './components/feed-comment-flag-dialog';
import CommentItem from './components/comment-item';
import CommentMentionsInput from './components/comment-mentions-input';
// import FeedCommentRemoveAlert from './components/feed-comment-remove-alert';
import CommentSkeleton from './components/comment-skeleton';

const COMMENTS_PAGE_SIZE = 40;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post?: SafePost;
  filesById?: RenderFilesById;
  refreshPost?: () => void;
  onImageClick: (url: string) => void;
}

export default function PostCommentDialog({
  open,
  onOpenChange,
  post,
  filesById,
  // refreshPost,
  onImageClick,
}: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();

  // * 댓글 목록
  const [comments, setComments] = useState<SafeComment[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);

  // * 댓글 무한 스크롤
  const { observerTarget } = useObserver(
    comments ?? [],
    () => {
      if (isLoading || cursor === null) return;
      setIsLoading(true);
      commentsList({
        postId: post?.id,
        orderBy: 'desc',
        limit: COMMENTS_PAGE_SIZE,
        cursor,
      })
        .then(({ ok, data }) => {
          if (ok === false) {
            return console.error(data.error?.message || 'Comments list fetch failed');
          }
          if (!data.items) return;
          setComments((prev) => (prev ? [...prev, ...data.items] : data.items));
          setCursor(data.cursor || null);
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsLoading(false);
        });
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 댓글 폼
  const formRef = useRef<HTMLFormElement>(null);
  const [content, setContent] = useState('');
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const mentionsRef = useRef<HTMLDivElement>(null);
  const [replyTo, setReplyTo] = useState<SafeComment | null>(null); // 답글 대상 댓글 (대댓글 작성 시)

  // 답글 작성 핸들러
  const handleReplyTo = (comment: SafeComment) => {
    setReplyTo(comment);
    focus();
  };

  // * 멘션 유저 검색
  const searchUsers = useMemo(() => {
    let abort: AbortController | null = null;
    const run = async (query: string, callback: (items: any[]) => void) => {
      if (!query || query.length < 1) {
        callback([]);
        return;
      }
      abort?.abort();
      abort = new AbortController();
      try {
        const response = await findMentionUsers(query, { signal: abort.signal });
        if (response.ok === false) {
          console.error(response.data?.error?.message || 'Failed to fetch mention users');
          callback([]);
          return;
        }
        callback(
          response.data.items.map((u) => ({
            id: u.handle,
            display: u.displayName,
            avatar: u.currentAvatar,
          })),
        );
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error(err);
          callback([]);
        }
      }
    };
    return debounce(run, 250);
  }, []);

  // MentionsInput 내부 textarea 높이 자동 조절
  const adjustHeight = () => {
    const root = mentionsRef.current;
    if (!root) return;
    const textarea = root.querySelector('textarea') as HTMLTextAreaElement | null;
    const highlighter = root.querySelector(
      '[class*="highlighter"]',
    ) as HTMLDivElement | null;
    if (!textarea) return;
    const minHeight = 36;
    const maxHeight = 120;
    textarea.style.height = `${minHeight}px`;
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    const isScrollable = textarea.scrollHeight > maxHeight;
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = isScrollable ? 'auto' : 'hidden';
    if (highlighter) {
      highlighter.style.height = `${nextHeight}px`;
      highlighter.style.overflow = 'hidden';
    }
    root.style.height = `${nextHeight}px`;
    root.style.overflow = 'hidden';
  };

  const handleChange = (val: string) => {
    setContent(val);
    setIsEmpty(val.trim() === '');
    requestAnimationFrame(adjustHeight);
  };

  const isDesktop = useDesktopQuery();
  const focus = () => {
    if (!user) return;
    requestAnimationFrame(() => {
      const textarea = mentionsRef.current?.querySelector(
        'textarea',
      ) as HTMLTextAreaElement | null;
      if (!textarea) return focus();
      requestAnimationFrame(() => textarea.focus());
    });
  };

  // * 다이얼로그 오픈 시 초기화
  useEffect(() => {
    if (open && isDesktop) {
      focus();
      if (post && post.commentCount > 0) {
        setComments(null);
        setCursor(null);
        setIsLoading(true);
        commentsList({ postId: post.id, orderBy: 'asc', limit: 40, cursor })
          .then(({ ok, data }) => {
            if (ok === false) {
              return console.error(data.error?.message || 'Comments list fetch failed');
            }
            if (!data.items) return;
            setComments(data.items);
            setCursor(data.cursor || null);
          })
          .catch((error) => console.error(error))
          .finally(() => {
            setIsLoading(false);
          });
      } else {
        setComments([]);
        setCursor(null);
      }
      // 입력 초기화도 같이
      setContent('');
      setIsEmpty(true);
      requestAnimationFrame(adjustHeight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 폼 제출 핸들러
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    createComment({
      postId: post!.id,
      content: trimmed,
      ...(replyTo && { parentCommentId: replyTo.id }),
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Comment creation failed');
        }
        // 제출 후 초기화
        setContent('');
        setReplyTo(null);
        setIsEmpty(true);
        requestAnimationFrame(adjustHeight);
        if (!isDesktop) {
          const textarea = mentionsRef.current?.querySelector(
            'textarea',
          ) as HTMLTextAreaElement | null;
          textarea?.blur();
          setIsFocused(false);
        }
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsSubmitting(false);
      });
  };

  // * 키보드 이벤트 핸들러 (내부 textarea에 걸림)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    } else if (e.key === 'Escape') {
      (e.currentTarget as HTMLTextAreaElement).blur();
      setIsFocused(false);
    }
  };

  // * form 클릭 시 포커스
  const handleClick = () => {
    const textarea = mentionsRef.current?.querySelector(
      'textarea',
    ) as HTMLTextAreaElement | null;
    textarea?.focus();
  };

  useClickAway<HTMLFormElement>(formRef, () => {
    if (isFocused) {
      const textarea = mentionsRef.current?.querySelector(
        'textarea',
      ) as HTMLTextAreaElement | null;
      textarea?.blur();
      setIsFocused(false);
    }
  });

  // * 스트림 업데이트 반영
  // const streamStore = useStreamStore();
  // useEffect(() => {
  //   if (!social?.id) return;
  //   if (!streamStore.addedComments || !streamStore.addedComments[social?.id]) return;
  //   requestAnimationFrame(() => {
  //     const newComments = streamStore.addedComments[social.id].filter(
  //       (c) => c.author.id !== user?.id,
  //     );
  //     setComments((prev) => {
  //       if (prev) {
  //         const noDupMap = new Map<string, SafeComment>();
  //         prev.forEach((c) => noDupMap.set(c.id, c));
  //         newComments.forEach((c) => noDupMap.set(c.id, c as unknown as SafeComment));
  //         const noDupComments = Array.from(noDupMap.values());
  //         return noDupComments.sort(
  //           (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  //         );
  //       }
  //       return newComments as unknown as SafeComment[];
  //     });
  //   });
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [streamStore.addedComments]);

  // useEffect(() => {
  //   if (!social?.id) return;
  //   if (!streamStore.removedComments || !streamStore.removedComments[social?.id]) return;
  //   requestAnimationFrame(() => {
  //     const removedIds = streamStore.removedComments[social.id];
  //     setComments((prev) => {
  //       if (prev) {
  //         return prev.filter((c) => !removedIds.includes(c.id));
  //       }
  //       return prev;
  //     });
  //   });
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [streamStore.removedComments]);

  const sideBarStore = useSideBarStore();

  // * 댓글 삭제 알림
  const [removeComment, setRemoveComment] = useState<
    SafeComment | SafeReplyComment | null
  >(null);
  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
  const handleOpenRemoveAlert = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setRemoveComment(comment);
    setIsRemoveAlertOpen(true);
  };

  // * 댓글 신고 다이얼로그
  const [flagComment, setFlagComment] = useState<SafeComment | SafeReplyComment | null>(
    null,
  );
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false);
  const handleOpenFlagDialog = (comment: SafeComment | SafeReplyComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setFlagComment(comment);
    setIsFlagDialogOpen(true);
  };

  // 403 TTL 만료시 서명 재요청 함수
  // const { paymentPaywallContent } = useX402Payment();
  // const handleSignPaywallContents = (key: string) => {
  //   paymentPaywallContent({ socialId: bts(social._id), key }).then((data) => {
  //     addPaywallContentsByKey?.({
  //       [key]: data,
  //     });
  //     addAllowedPaywallKey?.(key);
  //   });
  // };

  const avatarRenderCache = post?.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;
  const userRenderCache = user?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="max-w-140! gap-0 bg-background px-1"
      >
        {post && (
          <div className="flex max-h-[calc(100vh-15rem)] min-h-60 flex-col gap-6 overflow-y-auto px-3 pb-8">
            {/* 본문 */}
            <div className="flex flex-col gap-4 px-2">
              <div className="flex items-center gap-2.5">
                <Avatar
                  src={
                    avatarRenderCache?.derivatives?.md?.url ||
                    avatarRenderCache?.original?.url
                  }
                  fallback={
                    avatarRenderCache?.original?.blurhash ? (
                      <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
                    ) : (
                      <CgProfile className="text-muted-foreground/90" />
                    )
                  }
                  className="size-9 rounded-xl"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-1.5">
                    <h4 className="text-sm font-semibold text-foreground/90">
                      {post.author?.displayName}
                    </h4>
                    {post.author?.handle && (
                      <p className="text-xs text-muted-foreground">
                        @{post.author.handle}
                      </p>
                    )}
                  </div>
                  <p
                    className={cn(
                      'text-muted-foreground',
                      'text-[12px] leading-3 text-muted-foreground',
                    )}
                  >
                    {getTimeAgo(post.publishedAt, language)}
                  </p>
                </div>
              </div>
              <div
                className={cn(
                  'flex shrink grow flex-col justify-center overflow-hidden pl-1',
                  'h-auto gap-2',
                )}
              >
                <div className="flex min-w-0 gap-1 overflow-hidden text-left d:items-center d:gap-1.5">
                  <PostDocumentRenderer
                    key={post.id}
                    document={post.document.structure}
                    filesById={filesById}
                    imageMaxHeight={420}
                    onImageFullscreen={onImageClick}
                    clampEnabled
                    clampTextLines={5}
                    clampBlockLineWeights={{
                      image: 3,
                      paywall: 3,
                      video: 4,
                      embed: 3,
                    }}
                    clampTableMaxHeight={200}
                  />
                </div>
              </div>
            </div>

            {/* 기존 댓글 */}
            <BlurFadeIn>
              {(post.commentCount > 0 || comments?.length > 0) && (
                <BlurFadeInPlayableContent replayKey={comments === null ? 0 : 1}>
                  <div className="flex flex-col gap-4.5 rounded-2xl bg-accent/40 px-4 py-5 dark:bg-accent/40">
                    {comments === null &&
                      Array.from({ length: Math.min(post.commentCount - 1, 9) }).map(
                        (_, i) => <CommentSkeleton key={i} />,
                      )}
                    {comments?.map((comment) => (
                      <CommentItem
                        key={comment.id}
                        comment={comment}
                        onRemove={handleOpenRemoveAlert}
                        onFlag={handleOpenFlagDialog}
                        onReply={handleReplyTo}
                        onReplyRemove={handleOpenRemoveAlert}
                        onReplyFlag={handleOpenFlagDialog}
                      />
                    ))}
                    {isLoading && <CommentSkeleton />}
                  </div>
                </BlurFadeInPlayableContent>
              )}
              {observerTarget && cursor !== null && !isLoading && (
                <div ref={observerTarget} />
              )}
            </BlurFadeIn>
          </div>
        )}

        {/* 코멘트 작성 */}
        <form
          ref={formRef}
          role="presentation"
          onSubmit={handleSubmit}
          className={cn(
            'relative mx-3 h-auto w-[calc(100%-2rem)] rounded-md border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
            'flex flex-col gap-2',
            { 'border-ring ring-3 ring-ring/40': isFocused },
            'shadow-[0_-2px_3px_var(--border)]',
          )}
          onClick={handleClick}
        >
          {/* 답글(대댓글) 작성 중일 때 */}
          {replyTo && (
            <div className="relative bottom-0.5 mb-px border-b pb-1.75">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="flex max-w-60 min-w-0 items-center gap-2 overflow-hidden">
                  <Avatar
                    src={
                      replyTo.author.currentAvatar?.renderCache?.derivatives?.sm?.url ||
                      replyTo.author.currentAvatar?.renderCache?.original?.url
                    }
                    fallback={
                      replyTo.author.currentAvatar?.renderCache?.original?.blurhash ? (
                        <AvatarBlurhash
                          hash={
                            replyTo.author.currentAvatar.renderCache.original.blurhash
                          }
                        />
                      ) : (
                        <CgProfile className="text-muted-foreground/90" />
                      )
                    }
                    className="size-5 rounded-md"
                  />
                  <p className="truncate text-sm text-foreground/80">
                    {interpolate(t.words.replyTo, { name: replyTo.author.displayName })}
                  </p>
                </div>
                <Button
                  size="icon-xs-fit"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setReplyTo(null);
                  }}
                >
                  <XIcon className="size-3.5 text-foreground/70" />
                </Button>
              </div>
            </div>
          )}

          {/* 내용 입력/제출 */}
          <div className="relative flex items-start gap-3">
            <div className="flex h-full items-end">
              <Avatar
                src={
                  userRenderCache?.derivatives?.md?.url || userRenderCache?.original?.url
                }
                fallback={
                  userRenderCache?.original?.blurhash ? (
                    <AvatarBlurhash hash={userRenderCache.original.blurhash} />
                  ) : (
                    <CgProfile className="text-muted-foreground/90" />
                  )
                }
                className="size-9 rounded-xl"
              />
            </div>

            {/* 서버로 제출될 값 */}
            <input type="hidden" name="content" value={content} />
            {/* 댓글 입력 (멘션 포함) */}
            <CommentMentionsInput
              className="w-full outline-none"
              ref={mentionsRef}
              value={content}
              disabled={!user || isSubmitting}
              placeholder={
                user
                  ? replyTo
                    ? t.words.replyPlaceholder
                    : t.words.commentPlaceholder
                  : t.words.commentNeedsLogin
              }
              onChange={(e) => handleChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onCompositionStart={() => setIsComposing(true)}
              onCompositionEnd={() => setIsComposing(false)}
              data={searchUsers}
              allowSuggestionsAboveCursor={true}
            />

            {/* 제출 버튼 */}
            <div className="flex h-full items-end">
              <Tooltip>
                <TooltipTrigger
                  render={(props) => (
                    <Button
                      {...props}
                      type="submit"
                      disabled={isEmpty || isSubmitting || !user}
                      className="ml-3 px-3 tracking-tight"
                    >
                      {isSubmitting ? (
                        <Loader className="size-3.5 animate-spin" />
                      ) : (
                        <FaArrowUpLong className="size-3.5" />
                      )}
                    </Button>
                  )}
                />
                <TooltipContent>{t.words.comment}</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </form>

        {/* 삭제/신고 알림 */}
        {post && removeComment && (
          <CommentRemoveAlert
            open={isRemoveAlertOpen}
            onOpenChange={setIsRemoveAlertOpen}
            comment={removeComment}
          />
        )}
        {post && flagComment && (
          <CommentFlagDialog
            open={isFlagDialogOpen}
            onOpenChange={setIsFlagDialogOpen}
            comment={flagComment}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
