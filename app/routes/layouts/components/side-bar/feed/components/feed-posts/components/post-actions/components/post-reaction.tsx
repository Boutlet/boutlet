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

export default function PostReaction({ post, size = 'sm' }: Props) {
  const { user } = useRootLoaderData();

  // * 반응
  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    const initialReactions: Record<string, number> = {} as Record<string, number>;
    (post.reactions as PostReactionOnlyKind[]).forEach((reaction) => {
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
  const [myReactionKinds, setMyReactionKinds] = useState<Set<string>>(() => {
    if (!user) return new Set<string>();
    return new Set(
      (post.reactions as PostReactionOnlyKind[])
        .filter((r) => r.userId === user.id)
        .map((r) => r.kind),
    );
  });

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

  // * 스트림 업데이트 반영
  // const streamStore = useStreamStore();
  // useEffect(() => {
  //   if (!streamStore.updatedSocials || !streamStore.updatedSocials[social.id]) return;
  //   requestAnimationFrame(() => {
  //     const updatedSocial = streamStore.updatedSocials[social.id];
  //     // 업데이트된 소셜의 리액션으로 상태 갱신, 기존 정렬 순서 유지하고 변경된 값은 후순위
  //     const updatedReactions: Record<string, number> = {} as Record<string, number>;
  //     updatedSocial.reactions.forEach((reaction) => {
  //       if (REACTION_KINDS[reaction.kind] === undefined) return;
  //       updatedReactions[reaction.kind] = updatedReactions[reaction.kind]
  //         ? updatedReactions[reaction.kind] + 1
  //         : 1;
  //     });
  //     const newReactions: Record<string, number> = {} as Record<string, number>;
  //     // 기존 리액션 순서대로 값 복사
  //     Object.keys(reactions).forEach((kind) => {
  //       if (updatedReactions[kind] !== undefined) {
  //         newReactions[kind] = updatedReactions[kind];
  //         delete updatedReactions[kind];
  //       }
  //     });
  //     // 남은 리액션들은 후순위로 추가
  //     Object.keys(updatedReactions).forEach((kind) => {
  //       newReactions[kind] = updatedReactions[kind];
  //     });
  //     setReactions(newReactions);
  //     // 내 리액션 갱신
  //     setMyReactionKinds(
  //       new Set(
  //         updatedSocial.reactions
  //           .filter((r) => r.user.id === user?.id)
  //           .map((r) => r.kind),
  //       ),
  //     );
  //   });
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [streamStore.updatedSocials]);

  return (
    <div className="flex shrink grow-8">
      <div className="flex flex-wrap gap-1 rounded-lg px-1">
        {Object.entries(reactions).map(([kind, count]) => {
          const isMine = myReactionKinds.has(kind);
          return (
            <ReactionButton
              key={kind}
              kind={kind}
              emoji={REACTION_KINDS[kind]}
              count={count}
              isMine={isMine}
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
  size,
  onClick,
  className,
}: {
  kind: string;
  emoji: string;
  count: number;
  isMine: boolean;
  size: 'sm' | 'md';
  onClick: () => void;
  className?: string;
}) {
  const controls = useAnimation();
  const isFirstRender = useRef(true);

  useEffect(() => {
    // 초기 렌더링 시에 애니메이션 패스
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (isMine) {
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
  }, [isMine, controls]);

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
        onClick(reactionKind);
      }}
    >
      {emoji}
    </Button>
  );
}
