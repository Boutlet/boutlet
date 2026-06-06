import type { ReactionKind } from '@prisma/client';
import { motion, useAnimation } from 'motion/react';
import { AnimateNumber } from 'motion-plus/react';
import { useEffect, useRef, useState } from 'react';

import type { PostReactionOnlyKind, SafePost } from '~/common/types/data.types';
import Reaction from '~/components/svg/reaction.svg?react';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce } from '~/lib/utils';
import { useSideBarStore } from '~/stores/use-side-bar-store';

import { createPostReaction, deletePostReaction } from '../apis/post-reaction-api';
import { REACTION_KINDS } from '../data/reactions';

interface Props {
  post: SafePost;
  size?: 'sm' | 'md';
}

const toReactionCountMap = (source: PostReactionOnlyKind[]) => {
  const counts: Record<string, number> = {};
  source.forEach((reaction) => {
    if (REACTION_KINDS[reaction.kind] === undefined) return;
    counts[reaction.kind] = counts[reaction.kind] ? counts[reaction.kind] + 1 : 1;
  });
  return counts;
};

const toInitialReactionCountMap = (source: PostReactionOnlyKind[]) =>
  Object.fromEntries(
    Object.entries(toReactionCountMap(source)).sort((a, b) => b[1] - a[1]),
  ) as Record<string, number>;

const mergeReactionCountsKeepOrder = (
  prev: Record<string, number>,
  next: Record<string, number>,
) => {
  const merged: Record<string, number> = {};
  for (const key of Object.keys(prev)) {
    if (next[key] === undefined) continue;
    merged[key] = next[key];
  }
  for (const [key, value] of Object.entries(next)) {
    if (merged[key] !== undefined) continue;
    merged[key] = value;
  }
  return merged;
};

export default function PostReaction({ post, size = 'sm' }: Props) {
  const { user } = useRootLoaderData();

  // * 반응
  const [reactions, setReactions] = useState<Record<string, number>>(() =>
    toInitialReactionCountMap(post.reactions as PostReactionOnlyKind[]),
  );
  const [myReactionKinds, setMyReactionKinds] = useState<Set<string>>(() => {
    if (!user) return new Set<string>();
    return new Set(
      (post.reactions as PostReactionOnlyKind[])
        .filter((r) => r.userId === user.id)
        .map((r) => r.kind),
    );
  });
  const prevReactionKindsRef = useRef<Set<string>>(new Set());
  const [isHydrated, setIsHydrated] = useState(false);
  const [animateMountKinds, setAnimateMountKinds] = useState<Set<string>>(new Set());

  // 다른 사용자의 반응 kind 변화는 즉시 반영, 내 반응 여부는 낙관적 상태 유지
  useEffect(() => {
    const next = toReactionCountMap(post.reactions as PostReactionOnlyKind[]);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReactions((prev) => mergeReactionCountsKeepOrder(prev, next));
  }, [post.reactions]);

  // 초기 마운트 이후에 새로 생긴 kind를 식별하기 위한 이전 키 스냅샷
  useEffect(() => {
    const currentKinds = Object.keys(reactions);
    const prevKinds = prevReactionKindsRef.current;
    if (!isHydrated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsHydrated(true);
      setAnimateMountKinds(new Set());
    } else {
      const createdKinds = currentKinds.filter((kind) => !prevKinds.has(kind));
      setAnimateMountKinds(new Set(createdKinds));
    }
    prevReactionKindsRef.current = new Set(currentKinds);
  }, [reactions, isHydrated]);

  // * 반응 추가/삭제
  const [isFetching, setIsFetching] = useState(false);
  // 반응 추가
  const addReaction = debounce((reactionKind: string) => {
    if (isFetching || !REACTION_KINDS[reactionKind]) return;
    if (myReactionKinds.has(reactionKind)) return; // 이미 반응이 있을 경우 중복 추가 방지
    setIsFetching(true);
    createPostReaction({ postId: post.id, kind: reactionKind as ReactionKind })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Reaction creation failed');
        }
        // 낙관적 UI 업데이트
        setReactions((prev) => {
          const newReactions = { ...prev };
          newReactions[reactionKind] = newReactions[reactionKind]
            ? newReactions[reactionKind] + 1
            : 1;
          return newReactions;
        });
        setMyReactionKinds((prev) => new Set(prev).add(reactionKind));
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsFetching(false);
      });
  }, 200);
  // 반응 삭제
  const removeReaction = debounce((reactionKind: string) => {
    if (isFetching || !REACTION_KINDS[reactionKind]) return;
    if (!myReactionKinds.has(reactionKind)) return; // 이미 반응이 없는 상태면 무시
    setIsFetching(true);
    deletePostReaction({ postId: post.id, kind: reactionKind as ReactionKind })
      .then(({ ok, data }) => {
        if (ok === false) {
          return console.error(data.error?.message || 'Reaction deletion failed');
        }
        // 낙관적 UI 업데이트
        setReactions((prev) => {
          const newReactions = { ...prev };
          if (newReactions[reactionKind] === 1) {
            delete newReactions[reactionKind];
          } else {
            newReactions[reactionKind] = newReactions[reactionKind] - 1;
          }
          return newReactions;
        });
        setMyReactionKinds((prev) => {
          const newSet = new Set(prev);
          newSet.delete(reactionKind);
          return newSet;
        });
      })
      .catch((error) => console.error(error))
      .finally(() => {
        setIsFetching(false);
      });
  }, 200);
  // 반응 핸들러
  const sideBarStore = useSideBarStore();
  const handleReaction = (reactionKind: string) => {
    if (!user) return sideBarStore.setLoginOpen(true);
    if (myReactionKinds.has(reactionKind)) return removeReaction(reactionKind);
    addReaction(reactionKind);
  };

  return (
    <div className="flex shrink grow-8">
      <div className="flex flex-wrap gap-1 rounded-lg px-1">
        {Object.entries(reactions).map(([kind, count]) => {
          const isMine = myReactionKinds.has(kind);
          const animateOnMount = isHydrated && animateMountKinds.has(kind);
          return (
            <ReactionButton
              key={kind}
              kind={kind}
              emoji={REACTION_KINDS[kind]}
              count={count}
              isMine={isMine}
              animateOnMount={animateOnMount}
              size={size}
              onClick={() => handleReaction(kind)}
            />
          );
        })}
        <ReactionEmoji
          onReaction={handleReaction}
          myReactionKinds={myReactionKinds}
          size={size}
          iconClassName={size === 'sm' ? 'size-4.5' : 'size-5.25'}
        />
      </div>
    </div>
  );
}

// * 리액션 버튼
export function ReactionButton({
  kind,
  emoji,
  count,
  isMine,
  animateOnMount = false,
  size,
  onClick,
  className,
}: {
  kind: string;
  emoji: string;
  count: number;
  isMine: boolean;
  animateOnMount?: boolean;
  size: 'sm' | 'md';
  onClick: () => void;
  className?: string;
}) {
  const controls = useAnimation();
  const isFirstRender = useRef(true);
  const prevCountRef = useRef(count);
  const prevIsMineRef = useRef(isMine);

  useEffect(() => {
    // 초기 렌더링 시에는 보통 스킵하되, 새 kind로 mount된 경우엔 재생
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (animateOnMount) {
        controls.start({
          scale: [0.68, 1.28, 1],
          opacity: [0.7, 1, 1],
          transition: {
            type: 'spring',
            stiffness: 340,
            damping: 14,
            duration: 0.4,
          },
        });
      }
      prevCountRef.current = count;
      prevIsMineRef.current = isMine;
      return;
    }
    const countChanged = prevCountRef.current !== count;
    const mineBecameTrue = isMine && !prevIsMineRef.current;
    if (countChanged || mineBecameTrue || animateOnMount) {
      controls.start({
        scale: [0.68, 1.28, 1], // 작았다가 -> 커졌다가 -> 원래 크기로
        opacity: [0.7, 1, 1],
        transition: {
          type: 'spring',
          stiffness: 340, // 스프링 정도
          damping: 14, // 반동 제어
          duration: 0.4,
        },
      });
    }
    prevCountRef.current = count;
    prevIsMineRef.current = isMine;
  }, [count, isMine, animateOnMount, controls]);

  return (
    <Button
      key={kind}
      size={size}
      variant="ghost"
      className={cn(
        'w-fit shrink-0 grow-0 gap-1.25 rounded-xl bg-accent/80 px-2.5 text-sm hover:bg-brand/12 dark:bg-accent/40 dark:hover:bg-brand/10',
        {
          'bg-brand/12 dark:bg-brand/10': isMine,
          'px-2.75 text-base': size === 'md',
        },
        className,
      )}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onClick();
      }}
    >
      <motion.span className="inline-block origin-center" animate={controls}>
        {emoji}
      </motion.span>
      {count > 1 && (
        <AnimateNumber
          className={cn('text-xs tracking-tight text-muted-foreground', {
            'text-sm': size === 'md',
          })}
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
  );
}

// * 리액션 선택 드롭다운
export function ReactionEmoji({
  onReaction,
  myReactionKinds,
  size = 'sm',
  className,
  iconClassName,
}: {
  onReaction: (reactionKind: string) => void;
  myReactionKinds?: Set<string>;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  iconClassName?: string;
}) {
  const { t } = useRootLoaderData();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        closeDelay={0}
        render={(props) => (
          <Tooltip>
            <TooltipTrigger
              render={(tooltipProps) => (
                <Button
                  {...props}
                  {...tooltipProps}
                  size={size}
                  variant="ghost"
                  className={cn(
                    'shrink-0 grow-0 gap-1.5 rounded-xl px-2 text-muted-foreground hover:bg-primary/5 hover:text-primary',
                    className,
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                >
                  <Reaction
                    className={cn(
                      'size-4.25!',
                      { 'size-5!': size === 'md' },
                      iconClassName,
                    )}
                  />
                </Button>
              )}
            />
            <TooltipContent side="bottom">
              {t.sideBar.feed.reactions.addReaction}
            </TooltipContent>
          </Tooltip>
        )}
      />
      <DropdownMenuContent
        side="bottom"
        sideOffset={6}
        align="center"
        className="w-51 min-w-51 p-2.5 t:w-46 t:min-w-46"
      >
        <div className="flex flex-wrap">
          {Object.entries(REACTION_KINDS).map(([kind, emoji], i) => (
            <EmojiReactionButton
              key={i}
              emoji={emoji}
              reactionKind={kind}
              selected={myReactionKinds ? myReactionKinds.has(kind) : false}
              onClick={(reactionKind) => {
                close();
                onReaction(reactionKind);
              }}
            />
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// * 리액션 선택 버튼
export function EmojiReactionButton({
  emoji,
  reactionKind,
  selected,
  onClick,
}: {
  emoji: string;
  reactionKind: string;
  selected?: boolean;
  onClick: (reactionKind: string) => void;
}) {
  const isDesktop = useDesktopQuery();

  return (
    <Button
      variant="ghost"
      size={isDesktop ? 'icon-fit' : 'icon-lg-fit'}
      className={cn('text-lg', {
        'text-xl hover:bg-secondary dark:hover:bg-accent/90': isDesktop,
        'bg-accent/90 dark:bg-accent/50': selected,
      })}
      aria-description={reactionKind}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onClick(reactionKind);
      }}
    >
      {emoji}
    </Button>
  );
}
