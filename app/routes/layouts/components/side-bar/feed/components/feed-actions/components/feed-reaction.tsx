import { useEffect, useState } from 'react';
import { MdOutlineAddReaction } from 'react-icons/md';

import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import useEasyFetcher from '~/hooks/use-easy-fetcher';
import type { ClientSocial } from '~/hooks/use-feed/types/feed';
import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import { cn, debounce, toComma } from '~/lib/utils';
import type { action } from '~/routes/apis/socials/reactions';

import { REACTION_KINDS } from '../data/reactions';

interface Props {
  social: ClientSocial;
  refreshSocial: () => void;
}

export default function FeedReaction({ social, refreshSocial }: Props) {
  const { user } = useRootLoaderData();

  // * 반응
  const [reactions, setReactions] = useState<Record<string, number>>(() => {
    const initialReactions: Record<string, number> = {} as Record<string, number>;
    social.reactions.forEach((reaction) => {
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
  const reactionsLength = Object.keys(reactions).length;
  const [myReactionKinds, setMyReactionKinds] = useState<Set<string>>(() => {
    if (!user) return new Set<string>();
    return new Set(
      social.reactions.filter((r) => r.user.id === user.id).map((r) => r.kind),
    );
  });

  // * 반응 추가/삭제
  const { fetcher, isLoading } = useEasyFetcher<typeof action>((data) => {
    if (data.items) {
      refreshSocial();
    }
  });
  const addReaction = debounce(async (reactionKind: string) => {
    if (isLoading || !REACTION_KINDS[reactionKind]) return;
    if (myReactionKinds.has(reactionKind)) return;
    fetcher.submit(
      { reactionKind },
      { method: 'post', action: `/api/socials/${social.id}/reactions` },
    );
    // 낙관적 UI 업데이트
    setReactions((prev) => {
      const newReactions = { ...prev };
      newReactions[reactionKind] = newReactions[reactionKind]
        ? newReactions[reactionKind] + 1
        : 1;
      const sortedReactions = Object.fromEntries(
        Object.entries(newReactions).sort((a, b) => b[1] - a[1]),
      ) as Record<string, number>;
      return sortedReactions;
    });
    setMyReactionKinds((prev) => new Set(prev).add(reactionKind));
  }, 200);
  const removeReaction = debounce(async (reactionKind: string) => {
    if (isLoading || !REACTION_KINDS[reactionKind]) return;
    if (!myReactionKinds.has(reactionKind)) return;
    fetcher.submit(
      { reactionKind },
      { method: 'delete', action: `/api/socials/${social.id}/reactions` },
    );
    // 낙관적 UI 업데이트
    setReactions((prev) => {
      const newReactions = { ...prev };
      if (newReactions[reactionKind] === 1) {
        delete newReactions[reactionKind];
      } else {
        newReactions[reactionKind] = newReactions[reactionKind] - 1;
      }
      const sortedReactions = Object.fromEntries(
        Object.entries(newReactions).sort((a, b) => b[1] - a[1]),
      ) as Record<string, number>;
      return sortedReactions;
    });
    setMyReactionKinds((prev) => {
      const newSet = new Set(prev);
      newSet.delete(reactionKind);
      return newSet;
    });
  }, 200);
  const handleReaction = (reactionKind: string) => {
    if (!user) return;
    if (myReactionKinds.has(reactionKind)) return removeReaction(reactionKind);
    addReaction(reactionKind);
  };

  useEffect(() => {
    // console.log('social', social);
  }, [social]);

  return (
    <div className="flex shrink grow-8">
      <div className="flex flex-wrap gap-1 rounded-lg px-1">
        {Object.entries(reactions).map(([kind, count]) => (
          <Button
            key={kind}
            size="sm"
            variant="ghost"
            className={cn(
              'w-fit shrink-0 grow-0 gap-1.25 rounded-xl bg-accent/80 px-2.5 text-sm hover:bg-brand/12 dark:bg-accent/40 dark:hover:bg-brand/10',
              {
                'bg-brand/12 dark:bg-brand/10': myReactionKinds.has(kind),
              },
            )}
            onClick={(e) => {
              e.stopPropagation();
              handleReaction(kind);
            }}
          >
            {REACTION_KINDS[kind]}
            {count > 1 && (
              <span className="text-xs tracking-tight text-muted-foreground">
                {toComma(count)}
              </span>
            )}
          </Button>
        ))}
        <ReactionEmoji
          onReaction={handleReaction}
          size={reactionsLength > 0 ? 'sm' : 'sm'}
          className={reactionsLength > 0 ? 'h-8' : 'h-8'}
          iconClassName={reactionsLength > 0 ? 'size-4.5' : 'size-4.5'}
        />
      </div>
    </div>
  );
}

function ReactionEmoji({
  onReaction,
  size = 'sm',
  className,
  iconClassName,
}: {
  onReaction: (reactionKind: string) => void;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  iconClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        closeDelay={0}
        render={(props) => (
          <Button
            {...props}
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
            <MdOutlineAddReaction className={cn(iconClassName)} />
          </Button>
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

function EmojiReactionButton({
  emoji,
  reactionKind,
  onClick,
}: {
  emoji: string;
  reactionKind: string;
  onClick: (reactionKind: string) => void;
}) {
  const isDesktop = useDesktopQuery();

  return (
    <Button
      variant="ghost"
      size={isDesktop ? 'icon-fit' : 'icon-lg-fit'}
      className={isDesktop ? 'text-lg' : 'text-xl'}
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
