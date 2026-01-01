import { Loader } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';

import { COMMENTS_PAGE_SIZE } from '~/common/config';
import type { ClientComment } from '~/common/types';
import { BlurFadeIn, BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { Skeleton } from '~/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, fetchJson, formatQuery } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/comments';
import { useStreamStore } from '~/stores/use-stream-store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  social?: ClientSocial;
  refreshSocial: () => void;
}

export default function FeedCommentMobileDrawer({
  open,
  onOpenChange,
  social,
  refreshSocial,
}: Props) {
  const { t, user } = useRootLoaderData();

  // * 댓글 목록
  const [comments, setComments] = useState<ClientComment[] | null>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [offset, setOffset] = useState<number | null>(0);
  const fetchComments = async (ofs: number) => {
    try {
      const query = formatQuery({
        limit: COMMENTS_PAGE_SIZE,
        offset: ofs,
      });
      const data = await fetchJson<{ items: ClientComment[]; offset: number | null }>(
        `/api/socials/${social.id}/comments?${query}`,
      );
      if ((data as any)?.message) {
        throw new Error((data as any).message);
      }
      return data;
    } catch (error) {
      console.error('Failed to fetch comments:', error);
    }
  };

  // * 댓글 무한 스크롤
  const { observerTarget } = useObserver(
    comments ?? [],
    () => {
      if (isLoadingComments || offset === null) return;
      setIsLoadingComments(true);
      fetchComments(offset)
        .then((data) => {
          if (Array.isArray(data.items) && data.items.length > 0) {
            setComments((prev) => {
              if (prev) {
                return [...prev, ...data.items];
              }
              return data.items;
            });
          }
          setOffset(data.offset ?? null);
        })
        .finally(() => {
          setIsLoadingComments(false);
        });
    },
    {
      threshold: 1,
      rootMargin: '50px',
    },
  );

  // * 댓글 폼
  const formRef = useRef<HTMLFormElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !textAreaRef.current?.value.trim());

  // * textarea 높이 자동 조절
  const adjustHeight = () => {
    const textarea = textAreaRef.current;
    if (textarea) {
      textAreaRef.current.style.height = '36px';
      const scrollHeight = textAreaRef.current.scrollHeight;
      const maxHeight = 120;
      if (scrollHeight > maxHeight) {
        textAreaRef.current.style.height = `${maxHeight}px`;
        textAreaRef.current.style.overflowY = '36px';
      } else {
        textAreaRef.current.style.height = `${scrollHeight}px`;
        textAreaRef.current.style.overflowY = 'hidden';
      }
    }
  };

  // * 오픈 블러 및 높이 조절
  const isDesktop = useDesktopQuery();
  const blur = () => {
    requestAnimationFrame(() => {
      const el = textAreaRef.current;
      if (!el) return blur();
      requestAnimationFrame(() => {
        textAreaRef.current?.blur();
        setIsFocused(false);
      });
    });
  };

  useEffect(() => {
    if (open && !isDesktop) {
      blur();
      if (social && social.commentCount > 0) {
        setComments(null);
        setOffset(0);
        setIsLoadingComments(true);
        fetchComments(0)
          .then((data) => {
            if (Array.isArray(data.items) && data.items.length > 0) {
              setComments(data.items);
            } else {
              setComments([]);
            }
            setOffset(data.offset ?? null);
          })
          .finally(() => {
            setIsLoadingComments(false);
          });
      } else {
        setComments([]);
        setOffset(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 텍스트 변경 시 높이 조절과 빈 값 체크
  const handleInput = () => {
    if (textAreaRef.current) {
      setIsEmpty(textAreaRef.current.value.trim() === '');
    }
    adjustHeight();
  };

  // * 폼 제출 핸들러
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    refreshSocial();
    if (data?.message) {
      console.error(data.message);
    }
    if (data?.items?.length > 0) {
      setComments((prev) => {
        if (prev) {
          const noDupMap = new Map<string, ClientComment>();
          prev.forEach((c) => noDupMap.set(c.id, c));
          data.items.forEach((c) => noDupMap.set(c.id, c as unknown as ClientComment));
          const noDupComments = Array.from(noDupMap.values());
          return noDupComments
            .concat(data.items as unknown as ClientComment[])
            .sort(
              (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
            );
        }
        return data.items as unknown as ClientComment[];
      });
    }
  });
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user || !textAreaRef.current) return;
    const formData = new FormData(e.currentTarget);
    const content = (formData.get('content') as string).trim();
    if (!content) return;
    // 제출 처리
    fetcher.submit(formData, {
      method: 'POST',
      action: `/api/socials/${social?.id}/comments`,
    });
    // 제출 후 초기화
    textAreaRef.current.value = '';
    setIsEmpty(true);
    adjustHeight();
    // 모바일의 경우 블러 처리
    if (!isDesktop) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * 키보드 이벤트 핸들러
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // IME 조합 중이면 이벤트 무시
    if (isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    } else if (e.key === 'Escape') {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  };

  // * form 클릭 시 포커스와 블러
  const handleClick = () => {
    textAreaRef.current?.focus();
  };
  useClickAway<HTMLFormElement>(formRef, () => {
    if (isFocused) {
      textAreaRef.current?.blur();
      setIsFocused(false);
    }
  });

  // * 스트림 업데이트 반영
  const streamStore = useStreamStore();
  useEffect(() => {
    if (!social?.id) return;
    if (!streamStore.addedComments || !streamStore.addedComments[social?.id]) return;
    requestAnimationFrame(() => {
      const newComments = streamStore.addedComments[social.id];
      setComments((prev) => {
        if (prev) {
          const noDupMap = new Map<string, ClientComment>();
          prev.forEach((c) => noDupMap.set(c.id, c));
          newComments.forEach((c) => noDupMap.set(c.id, c as unknown as ClientComment));
          const noDupComments = Array.from(noDupMap.values());
          return noDupComments.sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          );
        }
        return newComments as unknown as ClientComment[];
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.addedComments]);

  useEffect(() => {
    // console.log('comments', comments);
  }, [comments]);

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      direction={isDesktop ? 'right' : 'bottom'}
    >
      <DrawerContent className="max-h-[80dvh]! min-h-100">
        {social && (
          <div className="flex grow flex-col gap-6 overflow-y-auto pb-5">
            {social.commentCount === 0 && comments.length === 0 && (
              <p className="mx-auto py-8 text-muted-foreground">{t.words.noComments}</p>
            )}
            {/* 기존 댓글 */}
            <BlurFadeIn>
              {(social.commentCount > 0 || comments?.length > 0) && (
                <div className="space-y-4 rounded-2xl px-4 py-5">
                  {comments === null &&
                    Array.from({ length: Math.min(social.commentCount - 1, 9) }).map(
                      (_, i) => <CommentSkeleton key={i} />,
                    )}
                  {comments?.map((comment) => (
                    <CommentItem key={comment.id} comment={comment} />
                  ))}
                  {isLoadingComments && <CommentSkeleton />}
                </div>
              )}
              {observerTarget && offset !== null && !isLoadingComments && (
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
            'relative h-auto w-full rounded-md border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
            'flex items-start gap-3',
            { 'border-ring ring-3 ring-ring/40': isFocused },
            'shadow-[0_-2px_3px_var(--border)]',
          )}
          onClick={handleClick}
        >
          <div className="flex h-full items-end">
            <Avatar
              src={user?.currentAvatar?.largeUrl}
              fallback={
                user?.currentAvatar?.blurhash ? (
                  <AvatarBlurhash hash={user.currentAvatar.blurhash} />
                ) : (
                  <CgProfile className="text-muted-foreground/90" />
                )
              }
              className="size-9"
            />
          </div>
          <textarea
            name="content"
            ref={textAreaRef}
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={() => setIsComposing(false)}
            onFocus={() => setIsFocused(true)}
            placeholder={user ? t.words.commentPlaceholder : t.words.commentNeedsLogin}
            className={cn(
              'h-9 w-full resize-none text-base outline-none placeholder:text-muted-foreground md:text-sm',
              { hidden: isLoading },
            )}
            disabled={!user}
          />
          {isLoading && <div className="grow" />}
          <div className="flex h-full items-end">
            <Tooltip>
              <TooltipTrigger
                render={(props) => (
                  <Button
                    {...props}
                    type="submit"
                    disabled={isEmpty || isLoading || !user}
                    className="ml-3 px-3 tracking-tight"
                  >
                    {isLoading ? (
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
        </form>
      </DrawerContent>
    </Drawer>
  );
}

interface CommentItemProps {
  comment: ClientComment;
}

function CommentItem({ comment }: CommentItemProps) {
  const { t } = useRootLoaderData();
  const [language] = useLanguage();
  const ref = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState<boolean | null>(null);
  const [clamp, setClamp] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setIsClamped(el.scrollHeight > el.clientHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <BlurFadeInContent className="flex h-auto gap-3" key={comment.id}>
      <Avatar
        src={comment.author?.currentAvatar?.largeUrl}
        fallback={
          comment.author?.currentAvatar?.blurhash ? (
            <AvatarBlurhash hash={comment.author.currentAvatar.blurhash} />
          ) : (
            <CgProfile className="text-muted-foreground/90" />
          )
        }
        className="mt-1 size-8"
      />
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5">
          <h4 className="text-xs font-semibold text-foreground/70">
            {comment.author.name}
          </h4>
          {comment.author.handle && (
            <p className="text-xs text-muted-foreground/90">@{comment.author.handle}</p>
          )}
          <p className={cn('text-xs text-muted-foreground/90')}>
            {getTimeAgo(comment.createdAt, language)}
          </p>
        </div>
        <p
          ref={ref}
          className={cn('text-sm wrap-break-word whitespace-pre-wrap text-foreground', {
            'line-clamp-2': clamp,
          })}
        >
          {comment.content}
        </p>
        {(isClamped === null || isClamped) && (
          <div className="flex w-full justify-start">
            <Button
              variant="link"
              size="xs"
              className="h-4 px-0 text-brand"
              onClick={(e) => {
                e.stopPropagation();
                setClamp(false);
              }}
            >
              {t.words.readMore}
            </Button>
          </div>
        )}
      </div>
    </BlurFadeInContent>
  );
}

interface CommentSkeletonProps {
  className?: string;
}

function CommentSkeleton({ className }: CommentSkeletonProps) {
  return (
    <div className={cn('flex items-center gap-3 pb-0.5', className)}>
      <Skeleton className="mt-1 size-8 rounded-full" />
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-3 w-20 rounded-md" />
          <Skeleton className="h-3 w-12 rounded-md" />
        </div>
        <Skeleton className="h-4 w-64 rounded-md" />
      </div>
    </div>
  );
}
