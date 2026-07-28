import { Loader, XIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';
import { Link } from 'react-router';

import type { SafeComment, SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import DisplayNameWithIcon from '~/components/elements/users/displayname-with-icon';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { getTimeAgo } from '~/lib/date';
import { cn, debounce, getPostPath, interpolate } from '~/lib/utils';
import PostDocumentRenderer from '~/routes/layouts/components/post/renderer/post-document-renderer';
import type {
  PostDocumentI18nByBlockId,
  RenderCodeHtmlsById,
  RenderFilesById,
  RenderLockedPaywallsByKey,
  RenderPaywallsByKey,
} from '~/routes/layouts/components/post/renderer/types/post-renderer.types';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import { findMentionUsers } from './apis/comment-mention-api';
import { createComment, updateComment as updateCommentApi } from './apis/comments-api';
import CommentMentionsInput from './components/comment-mentions-input';
import PostComments from './post-comments';
import { useCommentsStore } from './stores/use-comments-store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post?: SafePost;
  filesById?: RenderFilesById;
  codeHtmlsById?: RenderCodeHtmlsById;
  paywallsByKey?: RenderPaywallsByKey;
  lockedPaywallsByKey?: RenderLockedPaywallsByKey;
  onImageClick: ({ url, fileId }: { url: string; fileId: string }) => void;
  onRefreshFile?: (fileId: string) => Promise<void> | void;
  noInitialize?: boolean;
  initialEditTo?: SafeComment;
  initialReplyTo?: SafeComment;
  userPostsType?: 'link' | 'sheet' | 'none';
}

export default function PostCommentsDialog({
  open,
  onOpenChange,
  post,
  filesById,
  codeHtmlsById,
  paywallsByKey,
  lockedPaywallsByKey,
  onImageClick,
  onRefreshFile,
  noInitialize = false,
  initialReplyTo,
  initialEditTo,
  userPostsType = 'none',
}: Props) {
  const { t, user } = useRootLoaderData();
  const { setLoginOpen } = useSideBarStore();
  const { setLoginOpen: setLoginOpenMenu } = useSideMenuStore();
  const [language] = useLanguage();

  // * 댓글 폼
  const formRef = useRef<HTMLFormElement>(null);
  const [content, setContent] = useState('');
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const mentionsRef = useRef<HTMLDivElement>(null);
  const [replyTo, setReplyTo] = useState<SafeComment | null>(initialReplyTo || null); // 답글 대상 댓글 (대댓글 작성 시)
  const [editTo, setEditTo] = useState<SafeComment | null>(initialEditTo || null); // 수정 대상 댓글

  // 답글 작성 핸들러
  const handleReplyTo = (comment: SafeComment) => {
    setEditTo(null);
    setReplyTo(comment);
    handleChange('');
    focus();
  };

  // 수정 작성 핸들러
  const handleEditTo = (comment: SafeComment) => {
    setReplyTo(null);
    setEditTo(comment);
    handleChange(comment.content);
    focus();
  };

  // 수정 취소 핸들러
  const handleCancelEdit = () => {
    setEditTo(null);
    setContent('');
    setIsEmpty(true);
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
    root.style.overflow = 'visible';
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
      setContent('');
      setIsEmpty(true);
      requestAnimationFrame(adjustHeight);
    }
    if (initialReplyTo) {
      handleReplyTo(initialReplyTo);
    } else if (initialEditTo) {
      handleEditTo(initialEditTo);
    } else {
      setReplyTo(null);
      setEditTo(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialEditTo, initialReplyTo]);

  // * 폼 제출 핸들러
  const { findPostById, updatePostsEverywhere } = useFeedStore();
  const { addComments, updateComment, setAddedReply, setEditedReply } =
    useCommentsStore();
  const toast = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    setIsSubmitting(true);
    // 수정인 경우
    if (editTo) {
      updateCommentApi({
        postId: editTo.postId,
        commentId: editTo.id,
        content: trimmed,
      })
        .then(({ ok, data }) => {
          if (ok === false) {
            console.error(data.error?.message || 'Comment update failed');
            toast.add({
              title: data.error?.message || 'Comment update failed',
              type: 'error',
            });
            return;
          }
          if (!data) return;
          setContent('');
          setIsEmpty(true);
          setEditTo(null);
          requestAnimationFrame(adjustHeight);
          // 낙관적 업데이트
          if (!editTo.parentCommentId) {
            // 일반 댓글 수정인 경우
            updateComment(editTo.id, {
              ...editTo,
              content: data.content,
              mentionCount: data.mentionCount,
              editedAt: data.editedAt,
              updatedAt: data.updatedAt,
            });
          } else {
            // 대댓글(답글) 수정인 경우
            setEditedReply(data);
          }
          toast.add({
            title: !editTo.parentCommentId
              ? t.sideBar.feed.comments.editedComment
              : t.sideBar.feed.comments.editedReply,
            type: 'success',
          });
        })
        .catch((error) => console.error(error))
        .finally(() => {
          setIsSubmitting(false);
        });
      return;
    }
    // 신규 작성인 경우
    createComment({
      postId: post!.id,
      content: trimmed,
      ...(replyTo && { parentCommentId: replyTo.id }),
    })
      .then(({ ok, data }) => {
        if (ok === false) {
          let type = 'error';
          let errorMessage = data.error?.message || 'Comment creation failed';
          console.error(errorMessage);
          if (errorMessage.includes('You do not have permission')) {
            type = 'warning';
            errorMessage = t.sideBar.feed.comments.haveNoPermission;
          }
          toast.add({
            type,
            title: errorMessage,
          });
          return;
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
        // 낙관적 업데이트
        if (!data) return;
        if (!replyTo) {
          // 일반 댓글 작성인 경우
          addComments([data]);
        } else {
          // 대댓글(답글) 작성인 경우
          updateComment(replyTo.id, {
            ...replyTo,
            replyCount: replyTo.replyCount + 1,
          });
          setAddedReply(data);
        }
        const post = findPostById(data.postId);
        if (post) {
          updatePostsEverywhere([
            {
              ...post,
              // commentCount: post.commentCount + 1,
            },
          ]);
        }
        toast.add({
          title: !replyTo
            ? t.sideBar.feed.comments.createdComment
            : t.sideBar.feed.comments.createdReply,
          type: 'success',
        });
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsSubmitting(false);
      });
  };

  // * 키보드 이벤트 핸들러 (내부 textarea에 걸림)
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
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
    if (!user) {
      setLoginOpen(true);
      setLoginOpenMenu(true);
      return;
    }
    const textarea = mentionsRef.current?.querySelector(
      'textarea',
    ) as HTMLTextAreaElement | null;
    textarea?.focus();
  };

  const isMentionsSuggestionClick = (event: MouseEvent) =>
    event.target instanceof Element &&
    Boolean(event.target.closest('[data-mention-suggestions-root="true"]'));

  useClickAway<HTMLFormElement>(
    formRef,
    () => {
      if (isFocused) {
        const textarea = mentionsRef.current?.querySelector(
          'textarea',
        ) as HTMLTextAreaElement | null;
        textarea?.blur();
        setIsFocused(false);
      }
    },
    { ignoreEvent: isMentionsSuggestionClick },
  );

  const userRenderCache = user?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;
  const avatarRenderCache = post?.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  const submitDisabled =
    isEmpty || isSubmitting || !user || (editTo && editTo.content === content.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="max-w-140! gap-0 bg-background px-1"
      >
        <div className="flex max-h-[calc(100vh-15rem)] min-h-60 flex-col gap-6 overflow-y-auto px-3">
          {/* 포스트 본문 */}
          {post?.accessMode === 'PREMIUM' && !post?.document?.structure && (
            <div className="flex flex-col gap-4 px-4">
              {post.title && (
                <h1 className="line-clamp-2 shrink-0 text-xl font-semibold tracking-tight">
                  {post.title}
                </h1>
              )}
              {post.previewText && (
                <div className="min-h-0 flex-1">
                  <p
                    className={cn(
                      'line-clamp-3 max-h-20 overflow-hidden mask-[linear-gradient(to_bottom,black_55%,transparent_100%)] text-sm leading-5 text-foreground/70 [-webkit-mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]',
                    )}
                  >
                    {post.previewText}
                  </p>
                </div>
              )}
              <div className="flex flex-col items-center gap-2 py-4">
                <p className="text-sm text-primary/80">
                  {t.sideBar.feed.paywall.premiumContentDescription1}
                </p>
                <Link to={getPostPath(post)} onClick={() => onOpenChange(false)}>
                  <Button variant="outline" size="sm">
                    {t.sideBar.feed.paywall.payToUnlock}
                  </Button>
                </Link>
              </div>
            </div>
          )}
          {post && post?.document?.structure && (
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
                    ) : user ? (
                      <DefaultProfileAvatar handle={user.handle} />
                    ) : (
                      <CgProfile className="text-muted-foreground/90" />
                    )
                  }
                  className="size-9 rounded-xl"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-1.5">
                    <DisplayNameWithIcon
                      displayName={post.author.displayName}
                      kind={post.author.kind}
                      containerClassName="shrink-0"
                      className="text-sm"
                      iconClassName="size-2.5"
                    />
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
                    i18nByBlockId={
                      post.document.i18nByBlockId as PostDocumentI18nByBlockId | null
                    }
                    postLang={post.lang}
                    filesById={filesById}
                    codeHtmlsById={codeHtmlsById}
                    paywallsByKey={paywallsByKey}
                    lockedPaywallsByKey={lockedPaywallsByKey}
                    imageMaxHeight={420}
                    onImageFullscreen={onImageClick}
                    onRefreshFile={onRefreshFile}
                    clampEnabled
                    clampTextLines={5}
                    clampBlockLineWeights={{
                      image: 3,
                      paywall: 3,
                      video: 3,
                      embed: 3,
                    }}
                    clampTableMaxHeight={200}
                    clampCodeMaxHeight={240}
                    userPostsType={userPostsType}
                    headingSize="feed"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 댓글 */}
          {post && (
            <div className="mb-6">
              <PostComments
                post={post}
                onEdit={handleEditTo}
                onReply={handleReplyTo}
                size="sm"
                noInitialize={noInitialize}
                showNoComments={false}
                userPostsType={userPostsType}
              />
            </div>
          )}
        </div>

        {/* 코멘트 작성 */}
        <form
          ref={formRef}
          role="presentation"
          onSubmit={handleSubmit}
          className={cn(
            'relative mx-3 h-auto w-[calc(100%-2rem)] rounded-md border border-border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none dark:border-ring/60',
            'flex flex-col gap-2',
            { 'border-ring ring-3 ring-ring/40': isFocused },
            'shadow-[0_-2px_3px_var(--border)] dark:shadow-[0_-12px_16px_6px_var(--background)]',
          )}
          onClick={handleClick}
        >
          {/* 수정 중일 때 */}
          {editTo && (
            <div className="relative bottom-0.5 mb-px border-b pb-1.75">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <p>
                  {editTo.parentCommentId
                    ? t.sideBar.feed.comments.editingReply
                    : t.sideBar.feed.comments.editingComment}
                </p>
                <Button
                  size="icon-xs-fit"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancelEdit();
                  }}
                >
                  <XIcon className="size-3.5 text-foreground/70" />
                </Button>
              </div>
            </div>
          )}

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
                        <DefaultProfileAvatar handle={replyTo.author.handle} />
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
                  ) : user ? (
                    <DefaultProfileAvatar handle={user.handle} />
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
              requiresLogin={!user}
              loginPromptLabel={t.words.commentNeedsLogin}
              placeholder={
                user
                  ? replyTo
                    ? t.words.replyPlaceholder
                    : t.words.commentPlaceholder
                  : undefined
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
                      disabled={submitDisabled}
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
      </DialogContent>
    </Dialog>
  );
}
