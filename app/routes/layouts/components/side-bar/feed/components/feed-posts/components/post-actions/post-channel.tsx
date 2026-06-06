import type { ChannelPreview, SafePost } from '~/common/types/data.types';
import { Avatar, AvatarBlurhash } from '~/components/ui/avatar';
import { Button } from '~/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { useLanguage } from '~/hooks/use-language';
import { cn } from '~/lib/utils';
import { useFeedStore } from '~/stores/use-feed-store';
import { SideBarTab, useSideBarStore } from '~/stores/use-side-bar-store';

interface Props {
  post: SafePost;
  side?: 'left' | 'right' | 'bottom' | 'top';
  size?: 'sm' | 'md';
  variant?: 'default' | 'header';
  className?: string;
  onClick?: (channel: ChannelPreview) => void;
}

export default function PostChannel({
  post,
  side = 'left',
  size = 'sm',
  variant = 'default',
  onClick,
  className,
}: Props) {
  const [language] = useLanguage();
  const { tab, handleTabChange, bookmarkOpen, setBookmarkOpen } = useSideBarStore();
  const { addFeedChannel, setFeedTab } = useFeedStore();
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (
      !useFeedStore.getState().feedChannels.some((c) => c.slug === post?.channel.slug)
    ) {
      addFeedChannel(post.channel, true, true);
    } else if (post?.channel.slug !== useFeedStore.getState().feedTab) {
      setFeedTab(post?.channel.slug, true);
    }
    if (tab !== SideBarTab.FEED) {
      handleTabChange(SideBarTab.FEED, true);
    }
    if (bookmarkOpen) {
      setBookmarkOpen(false);
    }
    if (onClick) {
      onClick(post.channel);
    }
  };

  if (!post.channel) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={(props) => (
          <Button
            {...props}
            size={size === 'sm' ? 'icon-sm' : 'icon'}
            variant="ghost"
            className={cn(
              {
                'rounded-xl text-muted-foreground hover:bg-primary/5 hover:text-primary [&_span]:opacity-85 hover:[&_span]:opacity-100':
                  variant === 'default',
                'text-foreground/40': variant === 'header',
              },
              className,
            )}
            onClick={handleClick}
          >
            <Avatar
              src={
                (post.channel.currentAvatar?.renderCache as any)?.derivatives?.sm?.url ||
                (post.channel.currentAvatar?.renderCache as any)?.original?.url
              }
              fallback={
                (post.channel.currentAvatar?.renderCache as any)?.original?.blurhash ? (
                  <AvatarBlurhash
                    hash={
                      (post.channel.currentAvatar.renderCache as any).original.blurhash
                    }
                  />
                ) : (
                  post.channel.name.substring(0, 2)
                )
              }
              className="size-5.5 rounded-md text-[10px] tracking-tight"
            />
          </Button>
        )}
      />
      <TooltipContent side={side}>
        {post.channel.i18n?.name?.[language] || post.channel.name}
      </TooltipContent>
    </Tooltip>
  );
}
