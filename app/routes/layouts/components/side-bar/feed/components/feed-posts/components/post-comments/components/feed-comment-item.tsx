import { Trash2 } from 'lucide-react';
import { AnimateNumber } from 'motion-plus/react';
import { useEffect, useRef, useState } from 'react';
import { CgProfile } from 'react-icons/cg';
import { IoIosMore } from 'react-icons/io';
import { TbFlag } from 'react-icons/tb';

import type { SafeComment } from '~/common/types/data.types';
import type { AvatarRenderCache } from '~/common/types/render-cache.types';
import { BlurFadeInContent } from '~/components/motion/blur-fade-in';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import { useLanguage } from '~/hooks/use-language';
import { useRenderMentions } from '~/hooks/use-render-mentions';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { getTimeAgo } from '~/lib/date';
import { cn, debounce } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/comment-reactions';
import { useSideBarStore } from '~/stores/use-side-bar-store';
import { useStreamStore } from '~/stores/use-stream-store';

import { REACTION_KINDS } from '../../post-actions/data/reactions';
import FeedCommentReaction from './feed-comment-reaction';

interface Props {
  comment: SafeComment;
  onRemove: () => void;
  onFlag: () => void;
  size?: 'sm' | 'md';
}

export default function FeedCommentItem({
  comment,
  onRemove,
  onFlag,
  size = 'sm',
}: Props) {
  const { t, user } = useRootLoaderData();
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
  const commentContent = useRenderMentions(comment.content);

  // * 댓글 반응
  const [commentReactions, setCommentReactions] = useState<Record<string, number>>(() => {
    const initialReactions: Record<string, number> = {} as Record<string, number>;
    comment.reactions.forEach((reaction) => {
      if (REACTION_KINDS[reaction.kind] === undefined) return;
      initialReactions[reaction.kind] = initialReactions[reaction.kind]
        ? initialReactions[reaction.kind] + 1
        : 1;
    });
    const sortedReactions = Object.fromEntries(
      Object.entries(initialReactions).sort((a, b) => b[1] - a[1]),
    ) as Record<string, number>;
    return sortedReactions;
  });
  const commentReactionsLength = Object.keys(commentReactions).length;
  // * 내 댓글 반응
  const [myCommentReactionKinds, setMyCommentReactionKinds] = useState<Set<string>>(
    () => {
      if (!user) return new Set<string>();
      return new Set(
        comment.reactions.filter((r) => r.userId === user.id).map((r) => r.kind),
      );
    },
  );

  // * 댓글 반응 추가/삭제
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if ('error' in data) console.error(data.error.message);
  });
  const addCommentReaction = debounce(async (reactionKind: string) => {
    if (isLoading || !REACTION_KINDS[reactionKind]) return;
    if (myCommentReactionKinds.has(reactionKind)) return;
    fetcher.submit(
      { reactionKind },
      {
        method: 'post',
        action: `/api/socials/${comment.postId}/comments/${comment.id}/reactions`,
      },
    );
    // 낙관적 UI 업데이트
    setCommentReactions((prev) => {
      const newReactions = { ...prev };
      newReactions[reactionKind] = newReactions[reactionKind]
        ? newReactions[reactionKind] + 1
        : 1;
      return newReactions;
    });
    setMyCommentReactionKinds((prev) => new Set(prev).add(reactionKind));
  }, 200);
  const removeCommentReaction = debounce(async (reactionKind: string) => {
    if (isLoading || !REACTION_KINDS[reactionKind]) return;
    if (!myCommentReactionKinds.has(reactionKind)) return;
    fetcher.submit(
      { reactionKind },
      {
        method: 'delete',
        action: `/api/socials/${comment.postId}/comments/${comment.id}/reactions`,
      },
    );
    // 낙관적 UI 업데이트
    setCommentReactions((prev) => {
      const newReactions = { ...prev };
      if (newReactions[reactionKind] === 1) {
        delete newReactions[reactionKind];
      } else {
        newReactions[reactionKind] = newReactions[reactionKind] - 1;
      }
      return newReactions;
    });
    setMyCommentReactionKinds((prev) => {
      const newSet = new Set(prev);
      newSet.delete(reactionKind);
      return newSet;
    });
  }, 200);
  const sideBarStore = useSideBarStore();
  const handleCommentReaction = (reactionKind: string) => {
    if (!user) return sideBarStore.handleLoginOpenChange(true);
    if (myCommentReactionKinds.has(reactionKind))
      return removeCommentReaction(reactionKind);
    addCommentReaction(reactionKind);
  };

  // * 댓글 반응 스트림 업데이트 반영
  const streamStore = useStreamStore();
  useEffect(() => {
    if (!streamStore.updatedComments || !streamStore.updatedComments[comment.postId]) {
      return;
    }
    const updatedComments = streamStore.updatedComments[comment.postId];
    const updatedComment = updatedComments.find((c) => c.id === comment.id);
    if (!updatedComment) return;
    requestAnimationFrame(() => {
      // 업데이트된 소셜의 리액션으로 상태 갱신, 기존 정렬 순서 유지하고 변경된 값은 후순위
      const updatedReactions: Record<string, number> = {} as Record<string, number>;
      updatedComment.reactions.forEach((reaction) => {
        if (REACTION_KINDS[reaction.kind] === undefined) return;
        updatedReactions[reaction.kind] = updatedReactions[reaction.kind]
          ? updatedReactions[reaction.kind] + 1
          : 1;
      });
      const newReactions: Record<string, number> = {} as Record<string, number>;
      // 기존 리액션 순서대로 값 복사
      Object.keys(commentReactions).forEach((kind) => {
        if (updatedReactions[kind] !== undefined) {
          newReactions[kind] = updatedReactions[kind];
          delete updatedReactions[kind];
        }
      });
      // 남은 리액션들은 후순위로 추가
      Object.keys(updatedReactions).forEach((kind) => {
        newReactions[kind] = updatedReactions[kind];
      });
      setCommentReactions(newReactions);
      // 내 리액션 갱신
      setMyCommentReactionKinds(
        new Set(
          updatedComment.reactions
            .filter((r) => r.userId === user?.id)
            .map((r) => r.kind),
        ),
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamStore.updatedComments]);

  const avatarRenderCache = comment.author?.currentAvatar?.renderCache as
    | AvatarRenderCache
    | undefined;

  return (
    <BlurFadeInContent className="flex h-auto gap-3 t:gap-3.25" key={comment.id}>
      <Avatar
        src={avatarRenderCache?.derivatives?.md?.url || avatarRenderCache?.original?.url}
        fallback={
          avatarRenderCache?.original?.blurhash ? (
            <AvatarBlurhash hash={avatarRenderCache.original.blurhash} />
          ) : (
            <CgProfile className="text-muted-foreground/90" />
          )
        }
        className="mt-1.75 size-8 rounded-xl"
      />
      <div
        className={cn('flex w-full flex-col gap-px', {
          't:gap-0': size === 'md',
        })}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex grow items-center gap-1.5">
            <h4
              className={cn('text-xs font-semibold text-foreground/70', {
                'text-[13px]': size === 'md',
              })}
            >
              {comment.author.displayName}
            </h4>
            {comment.author.handle && (
              <p
                className={cn('text-xs text-muted-foreground/90', {
                  'text-[13px]': size === 'md',
                })}
              >
                @{comment.author.handle}
              </p>
            )}
            <p className={cn('text-xs text-muted-foreground/90')}>
              {getTimeAgo(comment.createdAt, language)}
            </p>
          </div>
          <div className="flex items-center">
            {/* 댓글 반응 추가 */}
            <FeedCommentReaction onCommentReaction={handleCommentReaction} size={size} />
            {/* 추가 메뉴 */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={(props) => (
                  <Button
                    {...props}
                    size={size === 'md' ? 'icon-sm-fit' : 'icon-xs-fit'}
                    variant="ghost"
                    className={cn(
                      'size-6.5 text-muted-foreground/80 hover:bg-primary/4 hover:text-primary/80 t:size-6',
                      {
                        't:size-6.5': size === 'md',
                      },
                    )}
                  >
                    <IoIosMore
                      className={cn('size-4! t:size-3.75!', {
                        't:size-4!': size === 'md',
                      })}
                    />
                  </Button>
                )}
              />
              <DropdownMenuContent>
                {user && user.id === comment.author.id && (
                  <DropdownMenuItem
                    className="gap-0.5 text-destructive hover:text-destructive!"
                    onClick={onRemove}
                  >
                    <Trash2 className="mr-2 size-4 text-destructive" />
                    {t.sideBar.feed.comments.removeComment}
                  </DropdownMenuItem>
                )}
                {(!user || user.id !== comment.author.id) && (
                  <DropdownMenuItem
                    className="gap-0.5 text-warning-foreground hover:text-warning-foreground!"
                    onClick={onFlag}
                  >
                    <TbFlag className="mr-2 size-4 text-warning-foreground" />
                    {t.sideBar.feed.comments.reportComment}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <p
          ref={ref}
          className={cn('text-sm wrap-break-word whitespace-pre-wrap text-foreground', {
            'text-[15px] leading-6': size === 'md',
            'line-clamp-3': clamp,
          })}
        >
          {commentContent}
        </p>
        {(isClamped === null || isClamped) && (
          <div className="mt-0.5 flex w-full justify-start">
            <Button
              variant="link"
              size={size === 'md' ? 'sm' : 'xs'}
              className={cn('h-6 px-0 text-brand', {
                'h-8 text-[14px] leading-6': size === 'md',
              })}
              onClick={(e) => {
                e.stopPropagation();
                setClamp(false);
              }}
            >
              {t.words.readMore}
            </Button>
          </div>
        )}

        {/* 댓글 반응들 */}
        {commentReactionsLength > 0 && (
          <div className="mt-1.5 mb-1 flex shrink grow">
            <div className="flex flex-wrap gap-0.75 rounded-lg">
              {Object.entries(commentReactions).map(([kind, count]) => (
                <Button
                  key={kind}
                  size="xs"
                  variant="ghost"
                  className={cn(
                    'h-7.5 w-fit shrink-0 grow-0 gap-1 rounded-xl bg-accent px-2.5 text-xs hover:bg-brand/12 t:h-7 t:px-2 dark:bg-accent/60 dark:hover:bg-brand/10',
                    {
                      'bg-brand/12 dark:bg-brand/10': myCommentReactionKinds.has(kind),
                    },
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCommentReaction(kind);
                  }}
                >
                  {REACTION_KINDS[kind]}
                  {count > 1 && (
                    <AnimateNumber
                      className="text-xs tracking-tight text-muted-foreground"
                      transition={{
                        layout: { duration: 0 },
                        opacity: { ease: 'linear' },
                        y: { type: 'spring', visualDuration: 0.4, bounce: 0.2 },
                      }}
                      initial={false}
                    >
                      {count}
                    </AnimateNumber>
                  )}
                </Button>
              ))}
            </div>
          </div>
        )}
      </div>
    </BlurFadeInContent>
  );
}
