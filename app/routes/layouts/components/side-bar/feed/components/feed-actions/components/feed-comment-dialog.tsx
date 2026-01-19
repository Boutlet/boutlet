import { Loader } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { FaArrowUpLong } from 'react-icons/fa6';

import { COMMENTS_PAGE_SIZE } from '~/common/config';
import type { ClientUser } from '~/common/types';
import BlockView from '~/components/block-view/block-view';
import {
  findSecondMediaIndex,
  flattenBlocksForFeedClamp,
} from '~/components/block-view/utils/blocks-clamp';
import { BlurFadeIn } from '~/components/motion/blur-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import MentionsInput from '~/components/ui/mentions-input';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useClickAway } from '~/hooks/use-click-away';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientComment, ClientSocial } from '~/hooks/use-feed/types/feed';
import { useLanguage } from '~/hooks/use-language';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useObserver from '~/hooks/use-observer';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { useX402Payment } from '~/hooks/use-web3/use-x402-payment';
import { getTimeAgo } from '~/lib/date';
import type {
  PaywallBlock,
  PaywallContentsByKey,
  PaywallPreviewsByKey,
  SocialBlock,
} from '~/lib/social-note/types/social-block';
import { bts, cn, debounce, fetchJson, formatQuery } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/comment';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useStreamStore } from '~/stores/use-stream-store';

import FeedCommentFlagDialog from './feed-comment-flag-dialog';
import FeedCommentItem from './feed-comment-item';
import FeedCommentRemoveAlert from './feed-comment-remove-alert';
import FeedCommentSkeleton from './feed-comment-skeleton';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  social?: ClientSocial;
  refreshSocial: () => void;
  onImageClick: (url: string) => void;
  paywallContentsByKey?: PaywallContentsByKey;
  paywallPreviewsByKey?: PaywallPreviewsByKey;
  addPaywallContentsByKey?: (value: PaywallContentsByKey) => void;
  hasPaywallAccess?: (key: string) => boolean;
  addAllowedPaywallKey?: (key: string) => void;
}

export default function FeedCommentDialog({
  open,
  onOpenChange,
  social,
  refreshSocial,
  onImageClick,
  paywallContentsByKey,
  paywallPreviewsByKey,
  addPaywallContentsByKey,
  hasPaywallAccess,
  addAllowedPaywallKey,
}: Props) {
  const { t, user } = useRootLoaderData();
  const [language] = useLanguage();

  // 본문 클램프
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
  const renderBlocks = useMemo(() => {
    return flattenBlocksForFeedClamp({
      blocks: (social?.structure.blocks as any as SocialBlock[]) || [],
      paywallContentsByKey,
      hasPaywallAccess,
    });
  }, [social?.structure.blocks, paywallContentsByKey, hasPaywallAccess]);
  const secondMediaIndex = useMemo(() => {
    return findSecondMediaIndex(renderBlocks);
  }, [renderBlocks]);
  const clampedBlocks = useMemo(() => {
    if (!clamp) return renderBlocks;
    if (secondMediaIndex >= 0) {
      // "두 번째 이미지/페이월(locked) 블록부터 보이지 않음"
      return renderBlocks.slice(0, secondMediaIndex);
    }
    return renderBlocks;
  }, [clamp, renderBlocks, secondMediaIndex]);
  const visibleBlocks = clamp ? clampedBlocks : renderBlocks;
  const hasHiddenBlocks = clamp && visibleBlocks.length < renderBlocks.length;
  // 5줄 초과 clamp + hiddenBlocks 둘 중 하나라도 있으면 readMore 노출
  const showReadMore = clamp && (isClamped === null || isClamped || hasHiddenBlocks);

  // * 댓글 목록
  const [comments, setComments] = useState<ClientComment[] | null>(null);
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
                return [...prev, ...data.items] as unknown as ClientComment[];
              }
              return data.items as unknown as ClientComment[];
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
  const [content, setContent] = useState('');
  const [isComposing, setIsComposing] = useState(false); // IME 조합 상태
  const [isFocused, setIsFocused] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const mentionsRef = useRef<HTMLDivElement>(null);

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
        const data = await fetchJson<{ items: ClientUser[] }>(
          `/api/users?${formatQuery({ handle: query, limit: 10 })}`,
          {
            signal: abort.signal,
          },
        );
        if (!data || (data as any).message) {
          console.error((data as any).message);
          callback([]);
          return;
        }
        callback(
          data.items.map((u) => ({
            id: u.handle,
            display: u.name,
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

  // MentionsInput 내부 textarea 높이 자동 조절 (기존 로직 재사용)
  const adjustHeight = () => {
    const root = mentionsRef.current;
    const textarea = root?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!textarea) return;
    textarea.style.height = '36px';
    const scrollHeight = textarea.scrollHeight;
    const maxHeight = 120;
    if (scrollHeight > maxHeight) {
      root.style.height = `${maxHeight + 4}px`; // padding 보정
      textarea.style.height = `${maxHeight}px`;
      textarea.style.overflowY = 'auto';
    } else {
      root.style.height = 'auto';
      textarea.style.height = `${scrollHeight}px`;
      textarea.style.overflowY = 'hidden';
    }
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
      setClamp(true);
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
      if (social && social.commentCount > 0) {
        setComments(null);
        setOffset(0);
        setIsLoadingComments(true);
        fetchComments(0)
          .then((data) => {
            if (Array.isArray(data.items) && data.items.length > 0) {
              setComments(data.items as unknown as ClientComment[]);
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
      // 입력 초기화도 같이
      setContent('');
      setIsEmpty(true);
      requestAnimationFrame(adjustHeight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // * 폼 제출 핸들러
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    refreshSocial();
    if (data?.message) {
      console.error(data.message);
    }
    if (data?.items?.length > 0) {
      setComments((prev) => {
        if (prev) {
          return [...prev, ...(data.items as unknown as ClientComment[])];
        }
        return data.items as unknown as ClientComment[];
      });
    }
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    const formData = new FormData(e.currentTarget);
    // content는 hidden input으로 들어가고, 여기서 한번 더 안전하게 보정
    formData.set('content', trimmed);
    fetcher.submit(formData, {
      method: 'POST',
      action: `/api/socials/${social?.id}/comments`,
    });
    // 제출 후 초기화
    setContent('');
    setIsEmpty(true);
    requestAnimationFrame(adjustHeight);
    if (!isDesktop) {
      const textarea = mentionsRef.current?.querySelector(
        'textarea',
      ) as HTMLTextAreaElement | null;
      textarea?.blur();
      setIsFocused(false);
    }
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
  const streamStore = useStreamStore();
  useEffect(() => {
    if (!social?.id) return;
    if (!streamStore.addedComments || !streamStore.addedComments[social?.id]) return;
    requestAnimationFrame(() => {
      const newComments = streamStore.addedComments[social.id].filter(
        (c) => c.author.id !== user?.id,
      );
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
    if (!social?.id) return;
    if (!streamStore.removedComments || !streamStore.removedComments[social?.id]) return;
    requestAnimationFrame(() => {
      const removedIds = streamStore.removedComments[social.id];
      setComments((prev) => {
        if (prev) {
          return prev.filter((c) => !removedIds.includes(c.id));
        }
        return prev;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.removedComments]);

  const sideBarStore = useSideBarStore();

  // * 댓글 삭제 알림
  const [removeComment, setRemoveComment] = useState<ClientComment | null>(null);
  const [isRemoveAlertOpen, setIsRemoveAlertOpen] = useState(false);
  const handleOpenRemoveAlert = (comment: ClientComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setRemoveComment(comment);
    setIsRemoveAlertOpen(true);
  };

  // * 댓글 신고 다이얼로그
  const [flagComment, setFlagComment] = useState<ClientComment | null>(null);
  const [isFlagDialogOpen, setIsFlagDialogOpen] = useState(false);
  const handleOpenFlagDialog = (comment: ClientComment) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    setFlagComment(comment);
    setIsFlagDialogOpen(true);
  };

  const { paymentPaywallContent } = useX402Payment();
  const handlePaywallPayment = (args: {
    key: string;
    config: PaywallBlock['config'];
  }) => {
    paymentPaywallContent({ socialId: bts(social._id), key: args.key }).then((data) => {
      addPaywallContentsByKey?.({
        [args.key]: data,
      });
      addAllowedPaywallKey?.(args.key);
    });
  };

  // 403 TTL 만료시 서명 재요청 함수
  const handleSignPaywallContents = (key: string) => {
    paymentPaywallContent({ socialId: bts(social._id), key }).then((data) => {
      addPaywallContentsByKey?.({
        [key]: data,
      });
      addAllowedPaywallKey?.(key);
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="max-w-140! gap-0 px-1"
      >
        {social && (
          <div className="flex max-h-[calc(100vh-15rem)] min-h-60 flex-col gap-6 overflow-y-auto px-3 pb-8">
            {/* 본문 */}
            <div className="flex flex-col gap-4 px-2">
              <div className="flex items-center gap-2.5">
                <Avatar
                  src={social.author?.currentAvatar?.largeUrl}
                  fallback={
                    social.author?.currentAvatar?.blurhash ? (
                      <AvatarBlurhash hash={social.author.currentAvatar.blurhash} />
                    ) : (
                      <CgProfile className="text-muted-foreground/90" />
                    )
                  }
                  className="size-9"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-1.5">
                    <h4 className="text-sm font-semibold text-foreground/90">
                      {social.author?.name}
                    </h4>
                    {social.author?.handle && (
                      <p className="text-xs text-muted-foreground">
                        @{social.author.handle}
                      </p>
                    )}
                  </div>
                  <p
                    className={cn(
                      'text-muted-foreground',
                      'text-[12px] leading-3 text-muted-foreground @xl:text-[13px] @xl:leading-3.25 @2xl:text-[14px] @2xl:leading-3.5',
                    )}
                  >
                    {getTimeAgo(social.publishedAt, language)}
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
                  <div
                    ref={ref}
                    className={cn(
                      'min-h-10 flex-1 space-y-3 truncate pt-0.5 leading-normal font-normal whitespace-normal text-foreground/80',
                      { 'line-clamp-3': clamp },
                    )}
                  >
                    {visibleBlocks.map((b, idx) => (
                      <div key={idx} className="text-[14px] text-foreground/80">
                        <BlockView
                          key={idx}
                          block={b as SocialBlock}
                          onFullscreen={onImageClick}
                          imageMaxH={320}
                          paywallContentsByKey={paywallContentsByKey}
                          paywallPreviewsByKey={paywallPreviewsByKey}
                          hasPaywallAccess={hasPaywallAccess}
                          onPaywallPayment={handlePaywallPayment}
                          onSignPaywallContents={handleSignPaywallContents}
                          showPaidMark={false}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                {showReadMore && (
                  <div className="flex w-full justify-start">
                    <Button
                      variant="link"
                      size="xs"
                      className="px-0 text-brand"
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
            </div>

            {/* 기존 댓글 */}
            <BlurFadeIn>
              {(social.commentCount > 0 || comments?.length > 0) && (
                <div className="space-y-5.25 rounded-2xl bg-muted/20 px-4 py-5 dark:bg-muted/40">
                  {comments === null &&
                    Array.from({ length: Math.min(social.commentCount - 1, 9) }).map(
                      (_, i) => <FeedCommentSkeleton key={i} />,
                    )}
                  {comments?.map((comment) => (
                    <FeedCommentItem
                      key={comment.id}
                      comment={comment}
                      onRemove={() => handleOpenRemoveAlert(comment)}
                      onFlag={() => handleOpenFlagDialog(comment)}
                    />
                  ))}
                  {isLoadingComments && <FeedCommentSkeleton />}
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
            'relative mx-3 h-auto w-[calc(100%-2rem)] rounded-md border bg-background p-3 shadow-xs transition-[color,box-shadow,outline] duration-100 outline-none',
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

          {/* 서버로 제출될 값 */}
          <input type="hidden" name="content" value={content} />
          {/* 댓글 입력 (멘션 포함) */}
          <MentionsInput
            className="w-full outline-none"
            ref={mentionsRef}
            value={content}
            disabled={!user || isLoading}
            placeholder={user ? t.words.commentPlaceholder : t.words.commentNeedsLogin}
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

        {social && removeComment && (
          <FeedCommentRemoveAlert
            open={isRemoveAlertOpen}
            onOpenChange={setIsRemoveAlertOpen}
            socialId={social.id!}
            comment={removeComment!}
          />
        )}
        {social && flagComment && (
          <FeedCommentFlagDialog
            open={isFlagDialogOpen}
            onOpenChange={setIsFlagDialogOpen}
            socialId={social.id!}
            comment={flagComment!}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
