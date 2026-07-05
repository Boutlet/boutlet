import { Loader, XIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';

import type { SafeComment, SafePost } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import DefaultProfileAvatar from '~/components/elements/users/default-profile-avatar';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useToast } from '~/hooks/use-toast';
import { cn, debounce, interpolate } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useSideMenuStore } from '~/stores/use-side-menu-store';

import { findMentionUsers } from '../post-comments/apis/comment-mention-api';
import {
  createComment,
  updateComment as updateCommentApi,
} from '../post-comments/apis/comments-api';
import CommentMentionsInput from '../post-comments/components/comment-mentions-input';
import { useCommentsStore } from '../post-comments/stores/use-comments-store';

interface Props {
  post: SafePost;
  focusKey?: number; // 외부에서 포커싱을 제어하기 위한 키
  editTo?: SafeComment | null;
  setEditTo?: (comment: SafeComment | null) => void;
  replyTo?: SafeComment | null;
  setReplyTo?: (comment: SafeComment | null) => void;
  onFocusChange?: (focused: boolean) => void; // 포커스 상태 변경 콜백
  onEdited?: (comment: SafeComment) => void;
  onReplied?: (comment: SafeComment) => void;
  className?: string;
}

export default function PostWriteComment({
  post,
  focusKey,
  editTo,
  setEditTo,
  replyTo,
  setReplyTo,
  onFocusChange,
  onEdited,
  onReplied,
  className,
}: Props) {
  const { t, user } = useRootLoaderData();
  const { setLoginOpen } = useSideBarStore();
  const { setLoginOpen: setLoginOpenMenu } = useSideMenuStore();

  // * 댓글 폼
  const formRef = useRef<HTMLFormElement>(null);
  const [content, setContent] = useState('');
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const mentionsRef = useRef<HTMLDivElement>(null);

  // 수정 취소 핸들러
  const handleCancelEdit = () => {
    setEditTo?.(null);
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

  // 포커스 제어
  const prevFocusKey = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (focusKey && focusKey !== prevFocusKey.current) {
      prevFocusKey.current = focusKey;
      focus();
    } else if (editTo) {
      setContent(editTo.content);
      setIsEmpty(editTo.content.trim() === '');
      focus();
    } else if (replyTo) {
      focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, editTo, replyTo]);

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
          setEditTo?.(null);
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
          onEdited?.(data);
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
        setReplyTo?.(null);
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
          onReplied?.(data);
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

  useEffect(() => {
    if (onFocusChange) {
      onFocusChange(isFocused);
    }
  }, [isFocused, onFocusChange]);

  const userRenderCache = user?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  const submitDisabled =
    isEmpty || isSubmitting || !user || (editTo && editTo.content === content.trim());

  return (
    <form
      ref={formRef}
      role="presentation"
      onSubmit={handleSubmit}
      className={cn(
        'relative h-auto w-full rounded-md border border-border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none dark:border-ring/60',
        'flex flex-col gap-2',
        { 'border-ring ring-3 ring-ring/40': isFocused },
        'shadow-[0_-3px_5px_var(--border)] dark:shadow-[0_-12px_16px_6px_var(--background)]',
        className,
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
                      hash={replyTo.author.currentAvatar.renderCache.original.blurhash}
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
                setReplyTo?.(null);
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
            src={userRenderCache?.derivatives?.md?.url || userRenderCache?.original?.url}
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
  );
}
